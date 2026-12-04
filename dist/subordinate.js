// Optional second mortgage or DPA grant belongs to one scenario and travels with copies.
(() => {
 const dialog=document.createElement('dialog');dialog.id='subordinateDialog';dialog.setAttribute('aria-labelledby','subordinateTitle');
 dialog.innerHTML=`<form id="subordinateForm"><h2 id="subordinateTitle">Subordinate financing / DPA</h2><p>Enter the funds available at closing for this scenario.</p><label>Assistance type<select id="subordinateType"><option value="mortgage">Second mortgage / DPA loan</option><option value="grant">DPA grant</option></select></label><label>Program / lender name (optional)<input id="subordinateName" maxlength="100"></label><label>Amount ($)<input id="subordinateAmount" type="number" min="0.01" max="100000000" step=".01" required></label><div id="subordinateLoanFields"><label>Repayment<select id="subordinateRepayment"><option value="amortizing">Monthly principal &amp; interest payments</option><option value="deferred">Deferred — no monthly payment</option></select></label><div id="subordinatePaymentFields" class="subordinate-grid"><label>Interest rate (%)<input id="subordinateRate" type="number" min="0" max="100" step="any" value="0" required></label><label>Repayment term (months)<input id="subordinateMonths" type="number" min="1" max="600" step="1" value="120" required></label></div></div><p id="subordinateHelp" class="hint"></p><label>Repayment / forgiveness conditions or notes (optional)<textarea id="subordinateNotes" maxlength="500" rows="3"></textarea></label><p id="subordinatePayment" role="status"></p><p id="subordinateError" role="alert"></p><div class="actions"><button type="submit" class="primary">Apply to scenario</button><button type="button" id="subordinateCancel">Cancel</button><button type="button" id="subordinateRemove">Remove assistance</button></div></form>`;
 document.body.appendChild(dialog);
 let target=null;
 function read(){return {type:$('subordinateType').value,name:$('subordinateName').value.trim(),amount:Number($('subordinateAmount').value),repayment:$('subordinateRepayment').value,rate:Number($('subordinateRate').value),termMonths:Number($('subordinateMonths').value),notes:$('subordinateNotes').value.trim()};}
 function update(){
  const grant=$('subordinateType').value==='grant',deferred=$('subordinateRepayment').value==='deferred';
  $('subordinateLoanFields').hidden=grant;$('subordinatePaymentFields').hidden=grant||deferred;
  $('subordinateRate').disabled=grant||deferred;$('subordinateMonths').disabled=grant||deferred;
  $('subordinateHelp').textContent=grant?'A grant reduces cash to close and adds no monthly payment. If repayment may be required, describe the conditions below.':deferred?'No monthly payment is added. This remains a loan: record repayment or forgiveness conditions below. Future payoff and accrued interest are not calculated.':'Fixed-rate, fully amortizing second mortgage. Its payment is added to the monthly housing total. The first mortgage amount and APR stay separate.';
  const a=read();$('subordinatePayment').textContent=loanModel.validSubordinate(a)?'Monthly payment: '+precise(loanModel.subordinateSummary(a).monthly):'';
 }
 function open(){
  if(!capturePendingScenarioInputs())return;
  target=state.scenarios[active];const a=target.subordinate||{type:'mortgage',name:'',amount:'',repayment:'amortizing',rate:0,termMonths:120,notes:''};
  $('subordinateType').value=a.type;$('subordinateName').value=a.name;$('subordinateAmount').value=a.amount;$('subordinateRepayment').value=a.repayment||'amortizing';$('subordinateRate').value=a.rate??0;$('subordinateMonths').value=a.termMonths??120;$('subordinateNotes').value=a.notes;
  $('subordinateRemove').hidden=!target.subordinate;$('subordinateError').textContent='';update();dialog.showModal();$('subordinateAmount').focus();
 }
 $('subordinateForm').oninput=update;$('subordinateForm').onchange=update;
 $('subordinateCancel').onclick=()=>dialog.close();
 $('subordinateRemove').onclick=()=>{if(!target)return;delete target.subordinate;state.sample=false;dialog.close();refresh();$('subordinateButton')?.focus({preventScroll:true});};
 $('subordinateForm').onsubmit=e=>{
  e.preventDefault();const a=read();
  if(!target||!state.scenarios.includes(target)||!loanModel.validSubordinate(a)){$('subordinateError').textContent='Enter a positive amount and valid repayment terms.';return;}
  // Omit inactive rate/term inputs from grants and deferred loans.
  if(a.type==='grant'){delete a.repayment;delete a.rate;delete a.termMonths;}else if(a.repayment==='deferred'){delete a.rate;delete a.termMonths;}
  target.subordinate=a;state.sample=false;dialog.close();refresh();$('subordinateButton')?.focus({preventScroll:true});
 };
 const original=renderEditor;
 renderEditor=function(){
  original();const compact=$('guideLoan');if(!compact)return;
  const a=state.scenarios[active].subordinate,section=document.createElement('div');section.className='subordinate-control';
  const actions=document.createElement('div');actions.id='loanOptionActions';actions.className='loan-option-actions';section.appendChild(actions);
  const button=document.createElement('button');button.id='subordinateButton';button.type='button';button.textContent=a?'Edit subordinate financing / DPA':'+ Add subordinate financing / DPA';button.onclick=open;actions.appendChild(button);
  if(a){const p=document.createElement('p'),r=loanModel.subordinateSummary(a);p.className='hint';p.textContent=(a.name?a.name+' · ':'')+(a.type==='grant'?'DPA grant':a.repayment==='deferred'?'Deferred second mortgage':'Second mortgage')+' · '+precise(a.amount)+' · '+precise(r.monthly)+' / month';section.appendChild(p);}
  compact.appendChild(section);
 };
 renderEditor();
})();
