/* Extend the existing editor/results without changing payment or cash-to-close math. */
(() => {
 const originalEditor=renderEditor,originalResults=renderResults;
 const text=a=>a.apr===null?'Review APR inputs':a.apr.toFixed(3)+'%';
 function panel(){
  const s=state.scenarios[active],r=loanModel.calculate(s,state.years),a=loanApr.calculate(s,r);
  document.getElementById('aprReview')?.remove();
  const el=document.createElement('details');el.id='aprReview';el.className='apr-review';
  el.innerHTML=`<summary>APR assumptions &amp; fee review</summary><p>Fixed-rate, fully amortizing illustration. APR uses the total note amount less prepaid finance charges, then solves the full-term payment stream including the entered monthly MI/annual fee for its entered duration. Financed finance charges are deducted too; they are not counted twice. FHA/USDA defaults currently use level MI estimates, not the lender’s declining premium schedule. Confirm against the lender’s Loan Estimate before quoting a final APR.</p><div class="fields"><label>Whole months to first payment<input data-apr="aprFirstMonths" type="number" min="0" max="12" step="1" value="${esc(s.aprFirstMonths??1)}"></label><label>Additional days to first payment (0–29)<input data-apr="aprFirstDays" type="number" min="0" max="29" step="1" value="${esc(s.aprFirstDays??0)}"></label><label>Credits specifically covering APR charges ($)<input data-apr="aprFinanceCredit" type="number" min="0" step=".01" value="${esc(s.aprFinanceCredit??0)}"></label></div><p>Default timing is one month to the first payment. For an odd first period, enter whole months measured backward from the first due date plus remaining days (divided by 30). Prepaid interest remains a finance charge; its amount does not determine payment timing.</p><p>General lender/seller credits are not automatically deducted from APR charges. Enter only the verified portion that removes the borrower’s obligation for included finance charges. Do not also exclude the same fee. Seller/lender-paid fee rows are excluded; mark a fee Borrower if the borrower remains legally obligated.</p><div class="tablewrap"><table><thead><tr><th>Fee</th><th>Amount</th><th>APR treatment</th></tr></thead><tbody>${a.rows.map((f,i)=>`<tr><td ${f.code==='temporary_buydown'?'id="aprBuydownName"':''}>${esc(f.name)}${f.payer!=='Borrower'?' — '+esc(f.payer)+' paid':''}</td><td ${f.code==='temporary_buydown'?'id="aprBuydownAmount"':''}>${precise(f.total)}</td><td>${f.code==='temporary_buydown'?'Calculated from buydown payer':`<select data-apr-fee="${i-1}" aria-label="APR treatment for ${esc(f.name)}"><option value="auto" ${!f.aprTreatment?'selected':''}>Default: ${loanApr.treatment({...f,aprTreatment:undefined})}</option><option value="include" ${f.aprTreatment==='include'?'selected':''}>Include as finance charge</option><option value="exclude" ${f.aprTreatment==='exclude'?'selected':''}>Exclude from finance charge</option></select>`}</td></tr>`).join('')}</tbody></table></div><p>Title, appraisal, credit report, survey/notary and qualifying closing charges default to excluded only when bona fide and reasonable. Initial flood determination is excluded; ongoing flood monitoring is included. Property-insurance exclusions assume the required choice/disclosures. Government recording/security-interest charges require the applicable exclusion conditions. Review custom, bundled, or unusual fees rather than relying on their names.</p><p><a href="https://www.consumerfinance.gov/rules-policy/regulations/1026/4/" target="_blank" rel="noopener">CFPB finance-charge rules</a> · <a href="https://www.consumerfinance.gov/rules-policy/regulations/1026/j/" target="_blank" rel="noopener">APR calculation method</a></p><div id="aprAudit" role="status"></div>`;
  document.getElementById('pointsSummary').after(el);
 }
 function results(){
  const all=state.scenarios.map(s=>loanApr.calculate(s,loanModel.calculate(s,state.years)));
  document.querySelectorAll('#cards .card .terms').forEach((el,i)=>{
   el.querySelector('.apr-result')?.remove();
   const badge=document.createElement('strong');badge.className='apr-result';badge.textContent='Estimated APR: '+text(all[i]);el.appendChild(badge);
  });
  const rate=document.getElementById('field_rate');
  if(rate){let output=document.getElementById('aprRate');if(!output){output=document.createElement('div');output.id='aprRate';rate.parentElement.after(output);}output.textContent='Estimated APR: '+text(all[active]);}
  const audit=document.getElementById('aprAudit'),a=all[active];
  const bd=a.rows.find(f=>f.code==='temporary_buydown');
  if(bd&&document.getElementById('aprBuydownAmount')){document.getElementById('aprBuydownAmount').textContent=precise(bd.total);document.getElementById('aprBuydownName').textContent=bd.name+' — '+bd.payer+' paid';}
  if(audit)audit.textContent=a.error||`Prepaid finance charges: ${precise(a.charges)} · Allocated credits: ${precise(a.offset)} · Amount financed for APR: ${precise(a.amount)} · Estimated APR: ${text(a)}`;
  const body=document.querySelector('#comparison tbody');
  if(body){body.querySelectorAll('.apr-row').forEach(el=>el.remove());body.insertAdjacentHTML('afterbegin',`<tr class="apr-row emphasis"><td>Note rate</td>${state.scenarios.map(s=>`<td>${s.rate.toFixed(3)}%</td>`).join('')}</tr><tr class="apr-row"><td>Estimated APR</td>${all.map(a=>`<td>${text(a)}</td>`).join('')}</tr>`);}
  let note=document.getElementById('aprDisclosure');if(!note){note=document.createElement('p');note.id='aprDisclosure';note.className='hint';document.getElementById('comparison').after(note);}
  note.textContent='Estimated APR uses entered finance charges, payment timing, and level monthly mortgage insurance/annual-fee assumptions. Actual lender APR may differ, especially for FHA/USDA declining premiums. Not a lender disclosure; verify the final APR with your lender.';
 }
 renderEditor=function(){originalEditor();panel();};
 renderResults=function(){originalResults();results();};
 const originalChange=document.getElementById('form').onchange;
 document.getElementById('form').onchange=function(e){
  const t=e.target,s=state.scenarios[active];
  if(t.dataset.apr){if(!t.checkValidity()||t.value===''){t.reportValidity();return;}s[t.dataset.apr]=Number(t.value);state.sample=false;renderResults();return;}
  if(t.dataset.aprFee!==undefined){const i=Number(t.dataset.aprFee),value=t.value==='auto'?undefined:t.value;if(i<0)s.aprPointsTreatment=value;else s.fees[i].aprTreatment=value;state.sample=false;renderResults();return;}
  originalChange.call(this,e);panel();results();
 };
 renderEditor();renderResults();
})();
