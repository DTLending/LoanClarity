// Scenario-level temporary payment subsidies; never alter the note rate.
(() => {
 const options={'1-0':'1-0 — 1% reduction in year 1','1-1':'1-1 — 1% reduction in years 1 and 2','2-1':'2-1 — 2% in year 1, 1% in year 2','3-2-1':'3-2-1 — 3%, 2%, then 1% in years 1–3'};
 const originalEditor=renderEditor,originalResults=renderResults,originalCapture=capturePendingScenarioInputs;
 function estimate(s){const r=loanModel.calculate(s,state.years);return r.buydown;}
 function table(s,r,editor=false){
  const b=s.buydown,d=r.buydown;
  if(!b)return '<p>No temporary buydown.</p>';
  if(d.error)return editor?'<p class="warning">'+esc(d.error)+'</p>':'<p>Payment schedule unavailable.</p>';
  const extra=r.total-r.pi;
  const mi= r.monthlyMi??s.mi;
  const housing=(pi,start)=>pi+extra-(start>s.miMonths?mi:0);
  const last=d.periods.length;
  return '<p><strong>'+esc(b.plan)+' buydown</strong> · '+esc(b.payer)+' pays '+precise(b.cost)+'</p><div class="tablewrap"><table><thead><tr><th>Period</th><th>Payment basis*</th><th>Borrower P&amp;I / month</th><th>Housing total / month</th></tr></thead><tbody>'+d.periods.map(p=>'<tr><td>Year '+p.year+'</td><td>'+p.rate.toFixed(3)+'%</td><td>'+precise(p.pi)+'</td><td>'+precise(housing(p.pi,p.start))+'</td></tr>').join('')+'<tr class="emphasis"><td>Year '+(last+1)+' onward</td><td>'+s.rate.toFixed(3)+'% note rate</td><td>'+precise(r.pi)+'</td><td>'+precise(housing(r.pi,last*12+1))+'</td></tr></tbody></table></div><p class="hint">*Payment basis is used to calculate the temporary payment subsidy; it does not change the note rate. Housing totals use current taxes, insurance, HOA and second-mortgage estimates; MI follows the entered duration and may change within a year.</p>'+(editor&&Math.abs(b.cost-d.estimatedCost)>.01?'<p class="warning">Entered cost '+precise(b.cost)+' differs from the estimated subsidy '+precise(d.estimatedCost)+'. Confirm the lender’s quote fully funds this payment schedule.</p>':'');
 }
 function updatePreview(){
  const s=state.scenarios[active],r=loanModel.calculate(s,state.years);
  if($('buydownPreview'))$('buydownPreview').innerHTML=s.buydown?table(s,r,true):'';
 }
 function changed(){state.sample=false;renderResults();}
 renderEditor=function(){
  originalEditor();
  const s=state.scenarios[active],b=s.buydown;
  const section=document.createElement('section');section.id='buydownControls';section.className='buydown-controls';
  section.innerHTML='<label class="buydown-toggle"><input type="checkbox" id="buydownEnabled" '+(b?'checked':'')+'> Include temporary buydown</label><div id="buydownFields" '+(!b?'hidden':'')+'><div class="buydown-fields"><label>Buydown option<select id="buydownPlan">'+Object.entries(options).map(([key,label])=>'<option value="'+key+'" '+(b?.plan===key?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label>Buydown cost ($)<input id="buydownCost" type="number" min="0" max="100000000" step=".01" required value="'+(b?.cost??0)+'"></label><label>Paid by<select id="buydownPayer">'+['Lender','Seller','Borrower'].map(p=>'<option '+(b?.payer===p?'selected':'')+'>'+p+'</option>').join('')+'</select></label></div><button type="button" id="buydownEstimate">Use estimated subsidy cost</button><p class="hint">Enter the lender’s quoted cost or use the estimate. This cost is listed automatically in itemized costs. Do not enter it again as a fee or lender/seller credit. Borrower-paid cost increases cash to close; seller/lender-paid cost is paid separately.</p><p class="hint">Plan and payer availability depend on the loan program and lender. Confirm eligibility and seller contribution limits. The full note-rate payment remains the qualifying-payment basis.</p><div id="buydownPreview" aria-live="polite"></div></div>';
  $('pointsSummary').before(section);
  $('buydownCost').disabled=!b;
  // Do not let these nested controls reach the generic fee editor handler.
  section.onchange=e=>e.stopPropagation();
  $('buydownEnabled').onchange=e=>{
   e.stopPropagation();if(e.target.checked){s.buydown={plan:'1-0',payer:'Seller',cost:0};s.buydown.cost=estimate(s).estimatedCost;}else delete s.buydown;
   state.sample=false;renderEditor();renderResults();$('buydownEnabled').focus({preventScroll:true});
  };
  $('buydownPlan').onchange=e=>{e.stopPropagation();s.buydown.plan=e.target.value;changed();};
  $('buydownPayer').onchange=e=>{e.stopPropagation();s.buydown.payer=e.target.value;changed();};
  $('buydownCost').oninput=e=>{e.stopPropagation();if(e.target.value!==''&&e.target.checkValidity()){s.buydown.cost=Number(e.target.value);changed();}};
  $('buydownEstimate').onclick=()=>{s.buydown.cost=estimate(s).estimatedCost;$('buydownCost').value=s.buydown.cost;changed();};
  updatePreview();
 };
 capturePendingScenarioInputs=function(){
  if(!originalCapture())return false;
  const input=$('buydownCost'),s=state.scenarios[active];
  if(s.buydown&&input){if(input.value===''||!input.checkValidity()){input.reportValidity();input.focus();return false;}s.buydown.cost=Number(input.value);}
  if(s.buydown&&estimate(s).error){window.alert(estimate(s).error);return false;}
  return true;
 };
 renderResults=function(){
  originalResults();updatePreview();
  if(!state.scenarios.some(s=>s.buydown))return;
  const all=state.scenarios.map(s=>loanModel.calculate(s,state.years));
  $('comparison').insertAdjacentHTML('beforeend','<section class="buydown-comparison"><h3>Temporary buydown payment schedule</h3><p class="hint">The monthly housing payments above show the full note-rate payment. Temporary borrower payments are shown below.</p><div class="buydown-schedules">'+state.scenarios.map((s,i)=>'<article><h4>'+esc(s.name)+'</h4>'+table(s,all[i])+'</article>').join('')+'</div></section>');
 };
 renderEditor();renderResults();
})();
