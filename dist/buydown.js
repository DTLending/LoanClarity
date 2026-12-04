// Scenario-level temporary payment subsidies; never alter the note rate.
(() => {
 const options={'1-0':'1-0 — 1% reduction in year 1','1-1':'1-1 — 1% reduction in years 1 and 2','2-1':'2-1 — 2% in year 1, 1% in year 2','3-2-1':'3-2-1 — 3%, 2%, then 1% in years 1–3'};
 const originalEditor=renderEditor,originalResults=renderResults,originalCapture=capturePendingScenarioInputs;
 function estimate(s){const r=loanModel.calculate(s,state.years);return r.buydown;}
 function table(s,r,editor=false){
  const b=s.buydown,d=r.buydown;
  if(!b)return '';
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
  section.hidden=!b;
  const toggle=document.createElement('label');toggle.className='buydown-toggle';toggle.innerHTML='<input type="checkbox" id="buydownEnabled" '+(b?'checked':'')+'> Include temporary buydown';
  $('loanOptionActions').appendChild(toggle);
  section.innerHTML='<div id="buydownFields" '+(!b?'hidden':'')+'><div class="buydown-fields"><label>Buydown option<select id="buydownPlan">'+Object.entries(options).map(([key,label])=>'<option value="'+key+'" '+(b?.plan===key?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label>Buydown cost ($)<input id="buydownCost" type="number" min="0" max="100000000" step=".01" required value="'+(b?.cost??0)+'"></label><label>Paid by<select id="buydownPayer">'+['Lender','Seller','Borrower'].map(p=>'<option '+(b?.payer===p?'selected':'')+'>'+p+'</option>').join('')+'</select></label></div><button type="button" id="buydownEstimate">Use estimated subsidy cost</button><p class="hint">Enter the lender’s quoted cost or use the estimate. This cost is listed automatically in itemized costs. Do not enter it again as a fee or lender/seller credit. Borrower-paid cost increases cash to close; seller/lender-paid cost is paid separately.</p><p class="hint">Plan and payer availability depend on the loan program and lender. Confirm eligibility and seller contribution limits. The full note-rate payment remains the qualifying-payment basis.</p><div id="buydownPreview" aria-live="polite"></div></div>';
  $('guideHousing').before(section);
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
 function totalsTable(months,title,custom=false){
  const totals=state.scenarios.map(s=>loanModel.paymentTotals(s,months));
  const rows=[['Total principal & interest payments','pi'],['Total housing payments','housing']];
  if(custom)rows.push(['Total loan cost','loanCost']);
  else rows.push(['Borrower-paid buydown cost','borrowerBuydown'],['Housing payments + borrower-paid buydown cost','withBuydown']);
  return '<section class="payment-comparison"><h3>'+title+'</h3>'+(custom?'<div class="comparison-horizon"><label for="paymentComparisonYears">Compare over <input id="paymentComparisonYears" type="number" min="1" max="40" step="1" value="'+state.years+'"> years</label></div>':'')+'<table><thead><tr><th scope="col">Over the first '+months+' months</th>'+state.scenarios.map(s=>'<th scope="col">'+esc(s.name)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([label,key])=>'<tr><th scope="row">'+label+'</th>'+totals.map(t=>'<td>'+(t?precise(t[key]):'Unavailable')+'</td>').join('')+'</tr>').join('')+'</tbody></table><p class="hint">Housing payments include principal, interest, property taxes, insurance, mortgage insurance, HOA and scheduled second-mortgage payments. Estimates assume unchanged property expenses.'+(custom?' Total loan cost includes first-mortgage interest, mortgage insurance and loan fees, less credits and temporary buydown subsidies; it excludes principal and ongoing property expenses.':' The combined row adds only borrower-paid buydown cost, not other closing costs.')+'</p></section>';
 }
 renderResults=function(){
  originalResults();updatePreview();
  let html=totalsTable(state.years*12,'Total payments & loan cost over '+state.years+' years',true);
  const horizons=[...new Set(state.scenarios.filter(s=>s.buydown).map(s=>loanModel.buydownPlans[s.buydown.plan].length*12))].sort((a,b)=>a-b);
  for(const months of horizons)html+=totalsTable(months,'Temporary buydown comparison — first '+months+' months');
  if(horizons.length){
   const all=state.scenarios.map(s=>loanModel.calculate(s,state.years));
   html+='<section class="buydown-comparison"><h3>Temporary buydown payment schedule</h3><p class="hint">The monthly housing payments above show the full note-rate payment. Temporary borrower payments are shown below.</p><div class="buydown-schedules">'+state.scenarios.map((s,i)=>s.buydown?'<article><h4>'+esc(s.name)+'</h4>'+table(s,all[i])+'</article>':'').join('')+'</div></section>';
  }
  $('comparison').insertAdjacentHTML('beforeend',html);
  $('paymentComparisonYears').onchange=e=>{
   const input=e.target,value=Number(input.value);
   if(!input.checkValidity()||!Number.isInteger(value)||value<1||value>40){input.value=state.years;return;}
   state.years=value;$('years').value=value;renderResults();$('paymentComparisonYears').focus({preventScroll:true});
  };
 };
 renderEditor();renderResults();
})();
