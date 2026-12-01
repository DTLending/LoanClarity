let setupNames=[''],comparisonStarted=false;
function renderSetupNames(){
 $('setupNames').innerHTML=setupNames.map((name,i)=>`<div class="setup-name"><label>Scenario name<input data-setup-name="${i}" required maxlength="100" placeholder="e.g., 30-year fixed, no points" value="${esc(name)}"></label>${setupNames.length>1?`<button type="button" data-setup-remove="${i}" aria-label="Remove scenario ${i+1}">Remove</button>`:''}</div>`).join('');
 $('setupAdd').disabled=setupNames.length>=4;
 $('setupAdd').textContent=setupNames.length>=4?'4 scenarios maximum':'+ Add scenario ('+setupNames.length+' of 4)';
}
function openComparisonSetup(){
 setupNames=[''];$('setupTransaction').value='';$('setupClient').value='';$('setupError').textContent='';$('setupTaxMode').value='percent';$('setupTax').value='1.1';$('setupTax').max='100';$('setupTaxLabel').textContent='Annual real estate tax rate (%)';$('setupInsurance').value='1800';$('setupHoa').value='0';
 $('setupTemplate').innerHTML='<option value="">Choose a template…</option>'+allTemplates().map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
 $('setupCancel').hidden=!comparisonStarted;$('setupReplace').hidden=!comparisonStarted;
 renderSetupNames();$('comparisonSetup').showModal();
}
$('setupTaxMode').onchange=()=>{const dollars=$('setupTaxMode').value==='dollars',input=$('setupTax');input.value=dollars?'4400':'1.1';input.max=dollars?'100000000':'100';$('setupTaxLabel').textContent=dollars?'Real estate taxes / year ($)':'Annual real estate tax rate (%)';};
function finishComparisonSetup(){comparisonStarted=true;$('comparisonSetup').close();$('editor').hidden=false;$('editToggle').textContent='Client view';$('editor').scrollIntoView({block:'start'});if(typeof renderGuide==='function')renderGuide();}
$('newComparison').onclick=openComparisonSetup;
$('setupNames').oninput=e=>{if(e.target.dataset.setupName!==undefined)setupNames[Number(e.target.dataset.setupName)]=e.target.value;};
$('setupNames').onclick=e=>{if(e.target.dataset.setupRemove!==undefined){setupNames.splice(Number(e.target.dataset.setupRemove),1);renderSetupNames();}};
$('setupAdd').onclick=()=>{
 if(setupNames.length>=4)return;
 setupNames.push('');renderSetupNames();
 const input=$('setupNames').querySelector('input[data-setup-name="'+(setupNames.length-1)+'"]');
 input.focus({preventScroll:true});
 // Scroll the dialog after its new row has been laid out, not the page behind it.
 requestAnimationFrame(()=>{
  const dialog=$('comparisonSetup');
  if(dialog.open)dialog.scrollTop=dialog.scrollHeight;
 });
};
$('setupCancel').onclick=()=>$('comparisonSetup').close();
$('comparisonSetup').addEventListener('cancel',e=>{if(!comparisonStarted)e.preventDefault();});
$('setupOpen').onclick=()=>$('file').click();
$('setupNew').onclick=()=>{
 $('setupTransaction').scrollIntoView({block:'nearest'});
 $('setupTransaction').focus({preventScroll:true});
};
$('setupForm').onsubmit=e=>{
 e.preventDefault();const template=allTemplates().find(t=>t.id===$('setupTemplate').value),names=setupNames.map(n=>n.trim());
 if(!['purchase','refinance'].includes($('setupTransaction').value)){$('setupError').textContent='Choose Purchase or Refinance first.';return;}
 if(!template||names.some(n=>!n)||names.length<1||names.length>4){$('setupError').textContent='Choose a template and name every scenario.';return;}
 if(new Set(names.map(n=>n.toLowerCase())).size!==names.length){$('setupError').textContent='Use a different name for each scenario so they are easy to identify.';return;}
 const fees=normalizeTemplatePoints(structuredClone(template.fees)),points=fees.filter(isDiscountPoints);
 if(!validTemplateFees(fees)||points.length>1||points.some(f=>f.amount>10)){$('setupError').textContent='This template needs correction. Use a template with at most one discount-points entry from 0 to 10%.';return;}
 const shared={taxMode:$('setupTaxMode').value,taxPercent:$('setupTaxMode').value==='percent'?Number($('setupTax').value):1.1,tax:$('setupTaxMode').value==='dollars'?Number($('setupTax').value):0,insurance:Number($('setupInsurance').value),hoa:Number($('setupHoa').value)};
 const scenarios=names.map(name=>({...structuredClone(defaults[0]),...shared,propertyOverrides:{},name,transaction:$('setupTransaction').value,refiLoan:0,payoffs:0,points:points.length?points[0].amount:0,fees:configureTitleFees(fees.filter(f=>!isDiscountPoints(f)),$('setupTransaction').value)}));
 state={...state,propertyExpenses:shared,transaction:$('setupTransaction').value,property:$('setupTransaction').value==='refinance'?'Estimated Home Value':'Purchase Price',client:$('setupClient').value.trim(),date:new Date().toLocaleDateString('en-CA'),notes:'',baseline:0,sample:false,scenarios};active=0;templateSelection=template.id;templateUndo=null;templateMessage='Applied “'+template.name+'” to all '+names.length+' scenarios. Review the loan inputs and fee amounts for each option.';
 populate();finishComparisonSetup();
};
openComparisonSetup();

function refreshSetupTemplates(){
 if(!$('comparisonSetup').open)return;
 const selected=$('setupTemplate').value,list=allTemplates();
 $('setupTemplate').innerHTML='<option value="">Choose a template…</option>'+list.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
 $('setupTemplate').value=list.some(t=>t.id===templateSelection)?templateSelection:list.some(t=>t.id===selected)?selected:'';
}
$('setupManageTemplates').onclick=()=>openTemplateEditor($('setupTemplate').value);
