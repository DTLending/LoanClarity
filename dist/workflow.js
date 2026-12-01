function buildScenarioOption(mode,name,source,template){
 if(mode==='copy')return {...structuredClone(source),name};
 const next={...structuredClone(defaults[0]),...structuredClone(state.propertyExpenses),propertyOverrides:{},name,price:source.price,transaction:state.transaction||'purchase',refiLoan:0,payoffs:0};
 if(mode==='costs'){
  next.points=source.points||0;
  next.fees=structuredClone(source.fees.filter(f=>f.category!=='Upfront mortgage insurance'&&!['fha_ufmip_auto','va_funding_auto','usda_guarantee_auto'].includes(f.code)));
 }else{
  const fees=normalizeTemplatePoints(structuredClone(template.fees)),points=fees.filter(isDiscountPoints);
  if(!validTemplateFees(fees)||points.length>1||points.some(f=>f.amount>10))throw Error('Choose a valid closing-cost template.');
  next.points=points.length?points[0].amount:0;
  next.fees=configureTitleFees(fees.filter(f=>!isDiscountPoints(f)),next.transaction);
 }
 return next;
}
(() => {
 const editor=$('editor'),nav=document.querySelector('.floating-navigation');
 const top=document.createElement('div');top.className='menu-group';nav.prepend(top);
 for(const id of ['newComparison','load'])top.appendChild($(id));
 const shared=document.createElement('button');shared.type='button';shared.textContent='Property & shared expenses';top.appendChild(shared);
 shared.onclick=()=>{if(!editor.hidden&&!capturePendingScenarioInputs())return;editor.hidden=false;$('propertyExpenses').hidden=false;$('propertyExpenses').scrollIntoView({block:'start'});};
 const scenarios=nav.querySelector('.floating-scenarios');scenarios.after($('add'));
 const bottom=document.createElement('div');bottom.className='menu-group';nav.appendChild(bottom);
 for(const id of ['save','print','manageTemplates'])bottom.appendChild($(id));
 $('manageTemplates').textContent='Manage templates';$('editToggle').hidden=true;
 const summary=document.createElement('section');summary.id='liveSummary';summary.setAttribute('aria-label','Active scenario summary');editor.prepend(summary);
 const dialog=document.createElement('dialog');dialog.id='addScenarioDialog';dialog.setAttribute('aria-labelledby','addScenarioTitle');
 dialog.innerHTML='<form id="addScenarioForm"><h2 id="addScenarioTitle">Add scenario</h2><p id="addScenarioSource"></p><label>Scenario name<input id="addScenarioName" required maxlength="100"></label><label>Start from<select id="addScenarioMode"><option value="copy">Copy current option</option><option value="costs">Copy closing costs only</option><option value="defaults">Start with defaults</option></select></label><p id="addScenarioHelp"></p><label id="addTemplateLabel" hidden>Closing-cost template<select id="addScenarioTemplate"></select></label><p id="addScenarioError" role="alert"></p><div class="actions"><button class="primary" type="submit">Create scenario</button><button type="button" id="cancelAddScenario">Cancel</button></div></form>';
 document.body.appendChild(dialog);
 const describe=()=>{const mode=$('addScenarioMode').value;$('addTemplateLabel').hidden=mode!=='defaults';$('addScenarioHelp').textContent=mode==='copy'?'Copies all inputs and fees. Change only what differs.':mode==='costs'?'Keeps closing costs, prepaids, escrows and points. Loan terms reset to defaults; property value and shared expenses are retained.':'Uses default loan terms and the selected template. Property value and shared expenses are retained.';};
 $('addScenarioMode').onchange=describe;
 $('add').onclick=()=>{
  if(state.scenarios.length>=4||(!editor.hidden&&!capturePendingScenarioInputs()))return;
  let i=state.scenarios.length+1;while(state.scenarios.some(s=>s.name==='Option '+i))i++;
  $('addScenarioName').value='Option '+i;$('addScenarioMode').value='copy';$('addScenarioError').textContent='';
  $('addScenarioSource').textContent='Current option: '+state.scenarios[active].name;
  $('addScenarioTemplate').innerHTML=allTemplates().map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('');
  if(allTemplates().some(t=>t.id===templateSelection))$('addScenarioTemplate').value=templateSelection;
  describe();dialog.showModal();$('addScenarioName').select();
 };
 $('cancelAddScenario').onclick=()=>dialog.close();
 $('addScenarioForm').onsubmit=e=>{
  e.preventDefault();const name=$('addScenarioName').value.trim(),mode=$('addScenarioMode').value;
  if(state.scenarios.length>=4){$('addScenarioError').textContent='Four scenarios maximum.';return;}
  if(!name||state.scenarios.some(s=>s.name.toLowerCase()===name.toLowerCase())){$('addScenarioError').textContent='Enter a unique scenario name.';return;}
  try{
   ensurePropertyExpenses();
   const template=allTemplates().find(t=>t.id===$('addScenarioTemplate').value);
   if(mode==='defaults'&&!template)throw Error('Choose a closing-cost template.');
   const next=buildScenarioOption(mode,name,state.scenarios[active],template);
   state.scenarios.push(next);active=state.scenarios.length-1;state.sample=false;templateUndo=null;templateMessage='';templateSelection=mode==='defaults'?template.id:'';
   guidePosition=0;editor.hidden=false;dialog.close();refresh();$('guideNav').scrollIntoView({block:'start'});$('field_rate').focus({preventScroll:true});
  }catch(error){$('addScenarioError').textContent=error.message;}
 };
 function layout(){
  $('form').querySelector('.copy-controls')?.remove();$('duplicate')?.remove();
  const grid=$('form').querySelector('.fields');if(!grid)return;
  const compact=document.createElement('div');compact.className='loan-inputs';
  const heading=document.createElement('h3');heading.id='guideTerms';heading.textContent='Loan type & terms';compact.appendChild(heading);
  const stop=$('guideHousing');let child=grid.firstElementChild;
  while(child&&child!==stop){const next=child.nextElementSibling;if(child.classList.contains('field-heading'))child.remove();else compact.appendChild(child);child=next;}
  const nameField=compact.querySelector('[data-field="name"]').closest('label').parentElement;
  const typeField=compact.querySelector('[data-field="program"]').closest('label').parentElement;
  nameField.after(typeField);
  grid.before(compact);
  // Preserve the original section anchor used by scenario navigation.
  compact.id='guideLoan';
 }
 function live(){
  const s=state.scenarios[active],r=loanModel.calculate(s,state.years),a=loanApr.calculate(s,r),base=loanModel.calculate(state.scenarios[state.baseline],state.years);
  const cash=r.refinance&&r.cash<0?'Cash back':'Cash to close';
  summary.innerHTML='<div class="live-heading"><strong>'+esc(s.name)+'</strong><span>Live estimate</span></div><div class="live-metrics">'+[['Loan amount',precise(r.loan)],['Monthly payment',precise(r.total)],[cash,precise(Math.abs(r.cash))],['Estimated APR',a.apr===null?'Review inputs':a.apr.toFixed(3)+'%']].map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div><p>'+(active===state.baseline?'Baseline option · Monthly payment includes taxes, insurance, MI, HOA and any second-mortgage payment.':esc(state.scenarios[state.baseline].name)+': '+precise(Math.abs(r.total-base.total))+' '+(r.total<base.total?'less':'more')+' / month · '+precise(Math.abs(r.cash-base.cash))+' '+(r.cash<base.cash?'lower':'higher')+' net cash required.')+'</p>';
 }
 const oldEditor=renderEditor,oldResults=renderResults;
 renderEditor=function(){oldEditor();layout();};
 renderResults=function(){oldResults();live();};
 refresh();
})();
