
function feeEntryCells(f,i,s){
 const units=['days','insurance_year','insurance_months','tax_months','escrow_insurance','escrow_tax'].includes(f.mode);
 const name='<td><input aria-label="Fee name" data-fee="'+i+'" data-key="name" value="'+esc(f.name)+'"></td>';
 if(f.mode==='mn_title')return name+'<td><strong id="feeCalculated'+i+'">'+precise(loanModel.calculate(s,state.years).fees[i+1].total)+'</strong><small>Automatic · MN rates. Select dollars to override. Above $1 million: enter a quote.</small></td>';
 if(units){
  const days=f.mode==='days',label=days?'Days':'Months';
  return name+'<td><label>'+label+'<input id="feeUnits'+i+'" aria-label="'+esc(f.name)+' '+label.toLowerCase()+'" data-fee-units="'+i+'" type="number" min="0" max="'+(days?365:60)+'" step="1" required value="'+f.amount+'"></label><small>Calculated amount: <strong id="feeCalculated'+i+'">'+precise(loanModel.calculate(s,state.years).fees[i+1].total)+'</strong></small></td>';
 }
 return name+'<td><input aria-label="Fee amount" data-fee="'+i+'" data-key="amount" type="number" min="0" step=".01" value="'+f.amount+'" '+(f.code&&!(f.code==='usda_guarantee_auto'&&s.usdaAuto===false)&&!(f.code==='va_funding_auto'&&s.vaAuto===false)&&!(f.code==='fha_ufmip_auto'&&s.fhaAuto===false)?'readonly':'')+'>'+(f.category==='Prepaid interest'?'<button type="button" data-interest-days="'+i+'">Enter days</button>':f.category==='Prepaids'&&/^(real estate taxes|property taxes)$/i.test(f.name)?'<button type="button" data-tax-months="'+i+'">Enter months</button>':'')+'</td>';
}
function captureFeeUnits(t){
 const f=state.scenarios[active].fees[Number(t.dataset.feeUnits)];
 if(f.mode==='insurance_year')f.mode='insurance_months';
 f.amount=Number(t.value);state.sample=false;
}
const $=id=>document.getElementById(id),esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),money=x=>!Number.isFinite(x)?'Quote needed':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(x),precise=x=>!Number.isFinite(x)?'Quote needed':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(x);
const colors=['#267d83','#375f94','#9a753e','#795f88'];
function fee(name,amount,category='Loan / third-party'){return {name,amount,category,mode:'dollars',payer:'Borrower',timing:'At closing'};}
function escrowRows(){return [{...fee('Homeowners Ins',2,'Escrows'),mode:'escrow_insurance',leSection:'G'},{...fee('Real Estate Taxes',3,'Escrows'),mode:'escrow_tax',leSection:'G'}];}
function addEscrowRows(s){const old=s.fees.filter(f=>f.category==='Escrows'&&!['escrow_insurance','escrow_tax'].includes(f.mode));if(old.length&&!window.confirm('Replace the existing escrow fee rows with separate insurance and tax month calculations? Enter the required months after replacing.'))return;s.fees=s.fees.filter(f=>!old.includes(f));for(const f of escrowRows())if(!s.fees.some(x=>x.mode===f.mode))s.fees.push(f);state.sample=false;refresh();}
function prepaidRows(){return [{...fee('Homeowners Ins',12,'Prepaids'),mode:'insurance_year',leSection:'F'},{...fee('Real Estate Taxes',3,'Prepaids'),mode:'tax_months',leSection:'F'}];}
function addPrepaidRows(s){for(const item of prepaidRows()){const found=s.fees.find(f=>f.mode===item.mode||(item.mode==='insurance_year'&&f.mode==='insurance_months')||(f.category==='Prepaids'&&(item.mode==='insurance_year'?/^(insurance premium|homeowners? ins(urance)?|hazard insurance premium)$/i:/^(real estate taxes|property taxes)$/i).test(f.name)));if(!found)s.fees.push(item);}}
function setTaxMonths(index){const f=state.scenarios[active].fees[index];if(f.mode!=='tax_months')f.amount=3;f.mode='tax_months';f.category='Prepaids';f.leSection='F';state.sample=false;refresh();$('feeUnits'+index).focus();}

function mnFees(){return [{...fee('MN Mortgage Registration Tax (estimate)',2.3,'Government fees'),code:'mn_mrt',mode:'loan_per_thousand'},{...fee('Conservation Fee (estimate)',5,'Government fees'),code:'mn_conservation'}];}
const defaults=[400000].map((price,i)=>({name:money(price)+' purchase',program:'Conventional',price,down:20,rate:7,points:0,term:30,tax:price*.011,taxMode:'percent',taxPercent:1.1,insurance:1800,flood:0,mi:0,miMode:'factor',miFactor:0,miMonths:360,hoa:0,credit:0,sellerCredit:0,earnest:0,fees:[fee('Appraisal',575),fee('Credit report',99),...titleFeeDefaults('purchase'),fee('Recording fees (estimate)',500,'Government fees'),...mnFees(),fee('Realtor admin fee',0,'Realtor fees'),fee('Borrower-paid Realtor commission',0,'Realtor fees'),{...fee('Prepaid interest',5,'Prepaid interest'),mode:'days'},...prepaidRows(),...escrowRows()]}));
let state={years:5,client:'Sample borrower',property:'Purchase Price',advisor:'',date:new Date().toLocaleDateString('en-CA'),notes:'',baseline:0,sample:true,scenarios:structuredClone(defaults)},active=0;
const fields=[['name','Option name','text'],['price','Purchase price ($)'],['down','Down payment (%)',100],['program','Loan type','text'],['rate','Note rate (%)',30],['points','Discount points (%)',10],['term','Loan term (years)',40],['tax','Property taxes / year ($)'],['insurance','Homeowners insurance / year ($)'],['flood','Flood insurance / year ($)'],['mi','Mortgage insurance / month ($)'],['miMonths','MI duration (months)',480],['hoa','HOA dues / month ($)'],['credit','Lender Closing Cost Credit ($)'],['sellerCredit','Seller Closing Cost Credit ($)'],['earnest','EM Deposit ($)']];
function options(vals,current){return vals.map(v=>`<option ${v===current?'selected':''}>${esc(v)}</option>`).join('');}
function syncPrograms(s){
 if(s.program!=='USDA'){
  if(s.usdaPreviousMi){s.mi=s.usdaPreviousMi.mi;s.miMonths=s.usdaPreviousMi.miMonths;delete s.usdaPreviousMi;}
  s.fees=s.fees.filter(f=>f.code!=='usda_guarantee_auto');
 }
 if(s.program!=='VA'){
  if(s.vaPreviousMi){s.mi=s.vaPreviousMi.mi;s.miMonths=s.vaPreviousMi.miMonths;delete s.vaPreviousMi;}
  s.fees=s.fees.filter(f=>f.code!=='va_funding_auto');
 }
 syncFha(s);
 syncUsda(s);
 if(['Conventional','Conv'].includes(s.program)){const r=loanModel.calculate(s,state.years);if(r.pmiNotRequired){s.mi=0;s.miFactor=0;}else if(s.miMode==='factor')s.mi=r.monthlyMi;}
 if(s.program!=='VA')return;
 s.vaPreviousMi??={mi:s.mi,miMonths:s.miMonths};s.mi=0;s.miMonths=0;
 if(s.vaAuto===false)return;
 const d=loanModel.vaDefaults(s);
 let f=s.fees.find(f=>f.code==='va_funding_auto');
 if(!f&&s.fees.some(f=>/VA.*funding|funding.*fee/i.test(f.name)))return;
 if(!f){f={...fee('VA funding fee',0,'Loan / third-party'),code:'va_funding_auto',leSection:'B',timing:'Financed'};s.fees.push(f);}
 f.amount=d.amount;f.name=`VA funding fee (${d.rate.toFixed(2)}%)`;
}

function syncUsda(s){
 if(s.program!=='USDA'||s.usdaAuto===false)return;
 s.usdaPreviousMi??={mi:s.mi,miMonths:s.miMonths};
 let f=s.fees.find(f=>f.code==='usda_guarantee_auto');
 const quoted=s.fees.some(f=>/USDA.*guarantee|guarantee.*fee/i.test(f.name));
 if(!f&&!quoted){f={...fee('USDA upfront guarantee fee (1.00%)',0,'Loan / third-party'),code:'usda_guarantee_auto',leSection:'B',timing:'Financed'};s.fees.push(f);}
 const d=loanModel.usdaDefaults(s);
 if(f){f.amount=d.upfront;f.mode='dollars';}
 s.mi=Math.round(loanModel.calculate(s,0).loan*.0035/12*100)/100;s.miMonths=d.months;
}
function usdaPanel(s){
 if(s.program!=='USDA')return '';
 return `<div class="field-heading"><h3>USDA Guaranteed loan fees</h3><label>USDA fee calculation<select data-usda-mode><option value="auto" ${s.usdaAuto!==false?'selected':''}>Automatic standard USDA defaults</option><option value="manual" ${s.usdaAuto===false?'selected':''}>Manual / lender quote</option></select></label><p class="hint">FY2027: 1.00% upfront guarantee fee; 0.35% annual fee for purchase and refinance. The upfront fee defaults to financed; select At closing on its fee row to pay cash. Fully financed fee uses loan before guarantee fee ÷ 0.99. Existing quoted guarantee fees are preserved. Monthly annual-fee estimate = total loan × 0.35% ÷ 12, held level for cost comparisons; actual annual fees use average scheduled unpaid balances and decline over time. Annual fee lasts until payoff/maturity, not until 80% LTV. Standard program requires a 30-year fixed term; verify eligibility and any financed closing costs. Does not apply to USDA Direct loans. Manual mode permits lender-quoted amounts and partial financing.</p></div>`;
}
function usdaLoanSummary(s){
 if(s.program!=='USDA')return '';
 const r=loanModel.calculate(s,state.years),fees=r.fees.filter(f=>f.code==='usda_guarantee_auto'||/USDA.*guarantee|guarantee.*fee/i.test(f.name));
 return `<strong>USDA loan amounts</strong><div>Base loan amount: ${precise(r.base)}</div><div>Upfront guarantee fee: ${precise(fees.reduce((a,f)=>a+f.total,0))}</div><div>Total loan with financed fees: <strong>${precise(r.loan)}</strong></div><div>Principal &amp; interest: <strong>${precise(r.pi)} / month</strong> — calculated on ${precise(r.loan)}.</div><div>Monthly annual-fee estimate: ${precise(s.mi)} · ${s.miMonths} months</div>${s.term!==30?'<p class="warning">Standard USDA Guaranteed loans require a 30-year fixed term. Review the entered term.</p>':''}`;
}

function vaPanel(s){
 if(s.program!=='VA')return '';
 const select=(key,label,values,current)=>`<label>${label}<select data-va="${key}">${values.map(([v,l])=>`<option value="${v}" ${v===current?'selected':''}>${l}</option>`).join('')}</select></label>`;
 return `<div class="field-heading"><h3>VA funding fee</h3>${select('vaExempt','Funding-fee exemption',[['no','Not exempt (default—verify)'],['yes','Exempt — verified']],s.vaExempt?'yes':'no')}${select('vaUse','VA benefit use',[['first','First use (default—verify)'],['subsequent','Subsequent use']],s.vaUse||'first')}${s.transaction==='refinance'?select('vaRefiType','VA refinance type',[['cashout','Cash-out / non-IRRRL (default)'],['irrrl','IRRRL']],s.vaRefiType||'cashout'):''}${select('vaAuto','Funding-fee calculation',[['auto','Automatic standard VA fee'],['manual','Manual / special program']],s.vaAuto===false?'manual':'auto')}<p class="hint" id="vaSummary">${vaSummary(s)}</p></div>`;
}
function vaSummary(s){const d=loanModel.vaDefaults(s);return `${d.rate.toFixed(2)}% × ${precise(d.feeBase)} before funding fee = ${precise(d.amount)} standard fee. ${s.vaAuto===false?'Manual fee rows are in use. ':''}Monthly mortgage insurance is $0. Fee defaults to financed; choose At closing on its fee row to pay cash. Verify exemption and prior use with the COE/lender; exemption is not determined here. Existing quoted funding-fee rows are preserved—review rather than enter twice. NADL, assumptions and manufactured-home-only loans require manual fees. For IRRRLs, verify the VA worksheet and eligibility separately. Purchase closing costs other than the funding fee cannot be financed.`;}
function vaLoanSummary(s){
 if(s.program!=='VA')return '';
 const r=loanModel.calculate(s,state.years),fees=r.fees.filter(f=>f.code==='va_funding_auto'||/VA.*funding|funding.*fee/i.test(f.name));
 return `<strong>VA loan amounts</strong><div>Base loan amount: ${precise(r.base)}</div><div>VA funding fee: ${precise(fees.reduce((a,f)=>a+f.total,0))}</div><div>Total loan including financed funding fee and other financed fees: <strong>${precise(r.loan)}</strong></div><div>Principal &amp; interest: <strong>${precise(r.pi)} / month</strong> — calculated on ${precise(r.loan)}.</div>`;
}
function syncFha(s){
 if(s.program!=='FHA'){
  if(s.fhaPreviousMi){s.mi=s.fhaPreviousMi.mi;s.miMonths=s.fhaPreviousMi.miMonths;delete s.fhaPreviousMi;}
  s.fees=s.fees.filter(f=>f.code!=='fha_ufmip_auto');return;
 }
 if(s.fhaAuto===false)return;
 const d=loanModel.fhaDefaults(s);if(!d)return;
 s.fhaPreviousMi??={mi:s.mi,miMonths:s.miMonths};
 s.mi=d.monthly;s.miMonths=d.months;
 let upfront=s.fees.find(f=>f.code==='fha_ufmip_auto');
 // Preserve a quoted upfront premium from a saved comparison/template.
 if(!upfront&&s.fees.some(f=>f.category==='Upfront mortgage insurance'||/ufmip|upfront.*mip/i.test(f.name)))return;
 if(!upfront){upfront={...fee('FHA upfront MIP (1.75%)',0,'Upfront mortgage insurance'),code:'fha_ufmip_auto',leSection:'B',timing:'Financed'};s.fees.push(upfront);}
 upfront.amount=d.upfront;
}
function fhaPanel(s){
 if(s.program!=='FHA')return '';
 const d=loanModel.fhaDefaults(s);
 return `<div class="field-heading"><label>FHA mortgage insurance<select data-fha-mode><option value="auto" ${s.fhaAuto!==false?'selected':''}>Automatic standard FHA defaults</option><option value="manual" ${s.fhaAuto===false?'selected':''}>Manual / special program</option></select></label><p class="hint" id="fhaSummary">${fhaSummary(s,d)}</p></div>`;
}
function fhaLoanSummary(s){
 if(s.program!=='FHA')return '';
 const r=loanModel.calculate(s,state.years),uf=r.fees.filter(f=>f.code==='fha_ufmip_auto'||f.category==='Upfront mortgage insurance');
 const mip=uf.reduce((a,f)=>a+f.total,0),financedMip=uf.filter(f=>f.timing==='Financed'&&f.payer==='Borrower').reduce((a,f)=>a+f.total,0);
 return `<strong>FHA loan amounts</strong><div>Base loan amount: ${precise(r.base)}</div><div>Upfront MIP: ${precise(mip)} (${precise(financedMip)} financed)</div><div>Total loan amount including financed MIP and other financed fees: <strong>${precise(r.loan)}</strong></div><div>Principal &amp; interest: <strong>${precise(r.pi)} / month</strong> — calculated on ${precise(r.loan)}.</div>`;
}
function fhaSummary(s,d){return d?`${s.fhaAuto===false?'Manual values — reference defaults: ':''}${d.ltv.toFixed(2)}% base LTV · ${d.rate.toFixed(2)}% annual MIP · ${d.months} months. Monthly illustration: base loan × annual rate ÷ 12; held level for cost comparisons (actual MIP declines with scheduled balance). Upfront MIP: ${precise(d.upfront)}, financed by default; change its timing to At closing to pay cash. Existing quoted upfront-MIP rows are retained. Special/older streamline refinances, refunds, Sections 247/248 and HECM require manual review. Selecting FHA does not determine loan eligibility.`:'Enter a positive property value and valid base loan amount to calculate FHA defaults.';}
function loanTypeInput(s){
 const types=[['Conventional','Conv'],['FHA','FHA'],['VA','VA'],['USDA','USDA'],['Non-QM','Non-QM']];
 const current=s.program==='Conv'?'Conventional':s.program;
 const legacy=types.some(([value])=>value===current)?'':`<option value="${esc(current)}" selected>${esc(current)} (saved label)</option>`;
 return `<div><label>Loan type<select data-field="program">${legacy}${types.map(([value,label])=>`<option value="${value}" ${value===current?'selected':''}>${label}</option>`).join('')}</select></label></div>`;
}
function taxInput(s){const percent=s.taxMode==='percent';return `<div class="tax-input"><label>Real estate taxes<select data-tax-mode aria-label="Real estate tax input method"><option value="dollars" ${!percent?'selected':''}>Annual dollar amount</option><option value="percent" ${percent?'selected':''}>Percentage of property value</option></select></label><label>${percent?'Annual tax rate (%)':'Annual taxes ($)'}<input data-field="${percent?'taxPercent':'tax'}" type="number" required min="0" max="${percent?100:100000000}" step="any" value="${esc(percent?s.taxPercent:s.tax)}"></label><small id="taxSummary"></small></div>`;}

const propertyKeys=['tax','insurance','hoa'];
function sharedFromScenario(s){return {taxMode:s.taxMode||'percent',taxPercent:Number(s.taxPercent??1.1),tax:Number(s.tax??0),insurance:Number(s.insurance??1800),hoa:Number(s.hoa??0)};}
function ensurePropertyExpenses(){
 if(!state.propertyExpenses){
  state.propertyExpenses=sharedFromScenario(state.scenarios[0]);
  const p=state.propertyExpenses;
  state.scenarios.forEach(s=>{s.propertyOverrides??={};if(s.taxMode!==p.taxMode||(s.taxMode==='percent'?s.taxPercent!==p.taxPercent:s.tax!==p.tax))s.propertyOverrides.tax=true;if(s.insurance!==p.insurance)s.propertyOverrides.insurance=true;if(s.hoa!==p.hoa)s.propertyOverrides.hoa=true;});
 }
 state.scenarios.forEach(s=>{if(!s.propertyOverrides)s.propertyOverrides={};});
}
function applySharedExpense(s,key){
 const p=state.propertyExpenses;
 if(key==='tax'){s.taxMode=p.taxMode;s.taxPercent=p.taxPercent;s.tax=p.tax;}
 else s[key]=p[key];
}
function synchronizePropertyExpenses(key){
 ensurePropertyExpenses();
 state.scenarios.forEach(s=>{if(!s.propertyOverrides[key])applySharedExpense(s,key);});
}
function renderSharedExpenses(){
 ensurePropertyExpenses();
 const p=state.propertyExpenses,percent=p.taxMode==='percent';
 $('propertyExpenses').innerHTML='<div class="shared-heading"><h3>Property expenses — all loan options</h3><p>Enter once to apply to all scenarios. Override any amount within an individual loan option.</p></div><div class="shared-grid"><label>Real estate tax method<select data-shared-mode><option value="percent" '+(percent?'selected':'')+'>% of property value</option><option value="dollars" '+(!percent?'selected':'')+'>Annual dollar amount</option></select></label><label>'+(percent?'Annual real estate tax rate (%)':'Real estate taxes / year ($)')+'<input type="number" data-shared="tax" min="0" max="'+(percent?100:100000000)+'" step="any" value="'+esc(percent?p.taxPercent:p.tax)+'" required></label><label>Homeowners insurance / year ($)<input type="number" data-shared="insurance" min="0" step=".01" value="'+esc(p.insurance)+'" required></label><label>Association / HOA dues / month ($)<input type="number" data-shared="hoa" min="0" step=".01" value="'+esc(p.hoa)+'" required></label></div><p class="hint">Changing a shared value updates every option that has not overridden it. Prepaids and escrows recalculate from each option’s effective amounts.</p>';
}
function expenseOverrideControl(s,key){
 const overridden=!!s.propertyOverrides?.[key];
 return '<div class="expense-override"><span>'+(overridden?'Individual override':'Using shared default')+'</span> '+(overridden?'<button type="button" data-reset-expense="'+key+'">Use shared default</button>':'')+'</div>';
}

function cashOutcome(r){return precise(Math.abs(r.cash))+(r.cash<0?' cash back':r.cash>0?' cash required':' — no cash required');}
function displayAmount(value){return typeof value==='string'?esc(value):precise(value);}
function assistanceRows(){
 return state.scenarios.some(s=>s.subordinate)?[
 ['Second mortgage funds',r=>r.assistance.mortgage],['DPA grant funds',r=>r.assistance.grant],
 ['Assistance terms',(r,s)=>s.subordinate?((s.subordinate.name?s.subordinate.name+' · ':'')+(s.subordinate.type==='grant'?'Grant — no monthly payment':s.subordinate.repayment==='deferred'?'Deferred second mortgage — no monthly payment':s.subordinate.rate+'% · '+s.subordinate.termMonths+' months')+(s.subordinate.notes?' · '+s.subordinate.notes:'')):'—']]:[];
}
function assistanceDeductions(){
 return state.scenarios.some(s=>s.subordinate)?[['Less second mortgage funds',r=>r.assistance.mortgage],['Less DPA grant funds',r=>r.assistance.grant]]:[];
}
function assistanceNote(){
 return state.scenarios.some(s=>s.subordinate)?'<p class="hint">APR and first-mortgage P&amp;I apply to the first mortgage only. Second-mortgage payments are included in the total monthly housing payment. Deferred debt is not a grant; accrued interest, future payoff, and forgiveness are not calculated. Assistance is applied once as funds at closing. Negative cash to close requires review of program limits; it is not approval for cash back.</p>':'';
}
function refinanceRows(){return [['New loan amount',r=>r.loan],['Less total closing costs, prepaids & escrows',r=>allBorrowerCosts(r)],['Credit for fees already paid',r=>r.alreadyPaid],['Less debt payoffs',(r,s)=>s.payoffs],['Plus lender credits',(r,s)=>s.credit],...(state.scenarios.some(s=>s.subordinate)?[['Plus second mortgage / grant funds',r=>r.assistance.funds]]:[]),['Net cash back / cash required',r=>cashOutcome(r),true]];}
function cashSummary(r,s){return r.refinance?`New loan ${precise(r.loan)} − total closing costs, prepaids & escrows ${precise(allBorrowerCosts(r))} + credit for fees already paid ${precise(r.alreadyPaid)} − debt payoffs ${precise(s.payoffs)} + lender credits ${precise(s.credit)}${s.subordinate?' + second mortgage / grant funds '+precise(r.assistance.funds):''} = <strong>${cashOutcome(r)}</strong>.`:`Down payment ${precise(r.down)} + borrower fees before paid-upfront credit ${precise(r.closingFees+r.alreadyPaid)} − credit for fees already paid ${precise(r.alreadyPaid)} − lender credit ${precise(s.credit)} − seller credit ${precise(s.sellerCredit||0)} − earnest money ${precise(s.earnest)}${s.subordinate?' − second mortgage / grant funds '+precise(r.assistance.funds):''} = <strong>${precise(r.cash)} cash to close</strong>.`;}
function scenarioFields(s){
 const result=fields.filter(([k])=>s.transaction!=='refinance'||!['down','earnest','sellerCredit'].includes(k)).map(f=>f[0]==='price'?[f[0],s.transaction==='refinance'?'Estimated home value ($)':'Purchase price ($)',f[2]]:f);
 if(s.transaction==='refinance')result.splice(result.findIndex(f=>f[0]==='program'),0,['refiLoan','Base new loan amount ($)'],['payoffs','Total mortgage and other debt payoffs ($)']);
 return result;
}
function fieldHeading(k){const labels={name:['guideLoan','1. Property details'],program:['guideTerms','Loan Type & Terms'],tax:['guideHousing','2. Monthly housing costs'],credit:['guideCredits','3. Credits & deposits']};return labels[k]?`<h3 class="field-heading" id="${labels[k][0]}">${labels[k][1]}</h3>`:'';}
function renderEditor(){state.scenarios.forEach(syncPrograms);ensurePropertyExpenses();renderSharedExpenses();const s=state.scenarios[active];$('tabs').innerHTML=state.scenarios.map((x,i)=>`<button data-tab="${i}" class="${i===active?'active':''}">${esc(x.name)}</button>`).join('');$('add').disabled=state.scenarios.length>=4;$('add').hidden=state.scenarios.length>=4;$('add').textContent='Add Scenario';
$('form').innerHTML=`<div class="copy-controls"><button type="button" id="copyCostsNew" ${state.scenarios.length>=4?'disabled':''}>Closing costs → new scenario</button><p class="hint">Copy only the closing costs into a new scenario. To add a full scenario, use Add Scenario in the left menu.</p></div><div id="copyFeedback" class="copy-feedback" role="status" aria-live="polite"></div><div class="fields">${scenarioFields(s).map(([k,l,max])=>fieldHeading(k)+(k==='mi'?fhaPanel(s)+vaPanel(s)+usdaPanel(s):'')+(k==='mi'&&s.program==='Conventional'?pmiInput(s):k==='program'?loanTypeInput(s):k==='tax'?'<div class="expense-field">'+taxInput(s)+expenseOverrideControl(s,'tax')+'</div>':`<div ${k==='miMonths'?'id="pmiDuration"':''} class="${['insurance','hoa'].includes(k)?'expense-field':''}"><label>${l}<input id="field_${k}" ${(s.program==='VA'||s.program==='FHA'&&s.fhaAuto!==false||s.program==='USDA'&&s.usdaAuto!==false)&&['mi','miMonths'].includes(k)?'readonly':''} data-field="${k}" type="${max==='text'?'text':'number'}" ${max==='text'?'':`min="${k==='term'?1:0}" max="${max||100000000}" step="${['term','miMonths'].includes(k)?1:(['rate','points'].includes(k)?'.001':'.01')}"`} value="${esc(s[k]??0)}"></label>${['insurance','hoa'].includes(k)?expenseOverrideControl(s,k):''}${k==='mi'?'<div id="pmiQuote" hidden><a class="pmi-quote-button" href="https://enactmi.com/rate-express/" target="_blank" rel="noopener noreferrer">Get PMI Quote — Enact ↗</a><small>Opens in a new tab. Enter the quoted monthly premium above.</small></div>':''}</div>`)).join('')}</div><div class="points-summary" id="fhaLoanSummary" ${!['FHA','VA','USDA'].includes(s.program)?'hidden':''}>${fhaLoanSummary(s)+vaLoanSummary(s)+usdaLoanSummary(s)}</div><div class="points-summary" id="pointsSummary"></div><p class="hint">Fixed-rate loan calculator. Enter quoted MI and its expected duration. Taxes and insurance are included in the housing budget whether escrowed or paid separately. Credits must be eligible closing-cost credits; record each credit only once.</p>${templatePanel()}<div class="subhead"><strong id="guideFees">4. Closing costs & prepaids</strong><div class="actions"><button id="addEscrows">Add escrow insurance &amp; taxes</button><button id="addPrepaids">Add prepaid insurance &amp; taxes</button><button id="resetTitleFees">Use title fee defaults</button><button id="addMNFees">Add MN default fees</button><button type="button" class="primary" id="addFee">+ Add fee to this scenario</button></div></div><p class="hint">Section assignments are editable to match the lender’s LE. Cost type controls the comparison calculation. MN Mortgage Registration Tax uses $2.30 per $1,000 of loan amount; Conservation Fee is a flat $5 estimate. Other percent fees use the purchase price or estimated home value. Enter days or months directly in the Amount column. The calculated dollar amount appears below each entry. Estimated amount = loan amount × annual rate ÷ 365 × days. Use “Prepaids” for insurance/taxes. Borrower fees marked “Financed” increase the loan amount. Do not also enter seller/lender-paid fees as credits.</p><div class="tablewrap"><table><thead><tr><th>Fee</th><th>Amount</th><th>Basis</th><th>LE section</th><th>Cost type</th><th>Paid by</th><th>When paid</th><th></th></tr></thead><tbody>${groupLE(s.fees,8,(f,i)=>`<tr>${feeEntryCells(f,i,s)}<td><select data-fee="${i}" data-key="mode">${f.mode==='mn_title'||f.name==='Lenders Title Ins.'?'<option value="mn_title" '+(f.mode==='mn_title'?'selected':'')+'>Automatic MN premium</option><option value="dollars" '+(f.mode==='dollars'?'selected':'')+'>dollars</option>':f.mode==='insurance_months'?'<option value="insurance_months">Monthly HO Ins × months</option>':f.mode==='escrow_insurance'?'<option value="escrow_insurance">Monthly HO Ins × months</option>':f.mode==='escrow_tax'?'<option value="escrow_tax">Monthly taxes × months</option>':f.mode==='insurance_year'?'<option value="insurance_year">Monthly HO Ins × months</option>':f.mode==='tax_months'?'<option value="tax_months">Monthly taxes × months</option>':f.mode==='loan_percent'?'<option value="loan_percent">% of total loan amount</option>':f.mode==='days'?'<option value="days">Days (365-day year)</option>':f.mode==='loan_per_thousand'?'<option value="loan_per_thousand">$ / $1,000 loan</option>':options(f.code?['dollars']:['dollars','percent'],f.mode)}</select></td><td>${leSelect(f,i)}</td><td><select data-fee="${i}" data-key="category">${options(['escrow_insurance','escrow_tax'].includes(f.mode)?['Escrows']:['insurance_year','insurance_months','tax_months'].includes(f.mode)?['Prepaids']:['Loan / third-party','Government fees','Realtor fees','Upfront mortgage insurance','Prepaid interest','Prepaids','Escrows'],f.category)}</select></td><td><select data-fee="${i}" data-key="payer">${options(['Borrower','Seller','Lender'],f.payer)}</select></td><td><select data-fee="${i}" data-key="timing">${options(['mn_title','loan_per_thousand','loan_percent','days'].includes(f.mode)?['At closing','Already paid']:['At closing','Already paid','Financed'],f.timing)}</select></td><td><button aria-label="Remove fee" data-removefee="${i}">×</button></td></tr>`,'<tr><td>Discount points (automatic)</td><td id="lePointsAmount"></td><td colspan="6">Enter discount points in the scenario fields above.</td></tr>')}</tbody></table></div><div class="subhead"><button id="duplicate" ${state.scenarios.length>=4?'disabled':''}>Duplicate this option</button><button id="remove" ${state.scenarios.length===1?'disabled':''}>Remove this option</button></div>`;
}
function pmiInput(s){
 const factor=s.miMode==='factor';
 return `<div id="pmiInputs"><label>PMI entry method<select data-field="miMode"><option value="monthly" ${!factor?'selected':''}>Monthly dollar amount</option><option value="factor" ${factor?'selected':''}>MI factor — annual % of loan amount</option></select></label>
 <label>${factor?'Annual MI factor (%)':'Mortgage insurance / month ($)'}<input id="field_${factor?'miFactor':'mi'}" data-field="${factor?'miFactor':'mi'}" type="number" required min="0" max="${factor?100:100000000}" step="any" value="${esc(factor?s.miFactor||0:s.mi)}"></label>
 <small id="pmiFactorSummary"></small><div id="pmiQuote" hidden><a class="pmi-quote-button" href="https://enactmi.com/rate-express/" target="_blank" rel="noopener noreferrer">Get PMI Quote — Enact ↗</a><small>Opens in a new tab. Enter the quoted annual factor or monthly premium above.</small></div></div>`;
}
function showPmiQuote(s,loan){return s.program==='Conventional'&&Number.isFinite(s.price)&&s.price>0&&Number.isFinite(loan)&&loan>s.price*.8;}
function updatePmiQuote(s,loan){
 const el=$('pmiQuote');if(el)el.hidden=!showPmiQuote(s,loan);
 const hide=loanModel.calculate(s,state.years).pmiNotRequired;
 for(const id of ['pmiInputs','pmiDuration']){const box=$(id);if(box){box.hidden=hide;box.querySelectorAll('input,select').forEach(input=>input.disabled=hide);}}
 if(hide){if($('field_mi'))$('field_mi').value=0;if($('field_miFactor'))$('field_miFactor').value=0;}
}
function allBorrowerCosts(r){return r.closingFees+r.alreadyPaid+r.financed;}
function diff(v,b,label){let d=v-b;return Math.abs(d)<.5?'Same as comparison option':money(Math.abs(d))+' '+(d<0?'less':'more')+' '+label;}
function renderResults(){state.scenarios.forEach(syncPrograms);if($('fhaLoanSummary'))$('fhaLoanSummary').innerHTML=fhaLoanSummary(state.scenarios[active])+vaLoanSummary(state.scenarios[active])+usdaLoanSummary(state.scenarios[active]);const fs=state.scenarios[active];if(fs.program==='USDA'&&fs.usdaAuto!==false){if($('field_mi'))$('field_mi').value=fs.mi;if($('field_miMonths'))$('field_miMonths').value=fs.miMonths;}if(fs.program==='VA'){if($('vaSummary'))$('vaSummary').textContent=vaSummary(fs);if($('field_mi'))$('field_mi').value=0;if($('field_miMonths'))$('field_miMonths').value=0;}if(fs.program==='FHA'){if($('fhaSummary'))$('fhaSummary').textContent=fhaSummary(fs,loanModel.fhaDefaults(fs));if(fs.fhaAuto!==false){if($('field_mi'))$('field_mi').value=fs.mi;if($('field_miMonths'))$('field_miMonths').value=fs.miMonths;}}const all=state.scenarios.map(s=>loanModel.calculate(s,state.years)),b=all[state.baseline];updatePmiQuote(fs,all[active].loan);if($('pmiFactorSummary'))$('pmiFactorSummary').textContent=fs.program==='Conventional'&&fs.miMode==='factor'?precise(all[active].loan)+' × '+(fs.miFactor||0)+'% ÷ 12 = '+precise(fs.mi)+' / month':'';if($('lePointsAmount'))$('lePointsAmount').textContent=precise(all[active].points);state.scenarios[active].fees.forEach((f,i)=>{const calculated=$('feeCalculated'+i);if(calculated)calculated.textContent=precise(all[active].fees[i+1].total);const amount=$('prepaidAmount'+i);if(amount)amount.value=all[active].fees[i+1].total.toFixed(2);const escrow=$('escrowSummary'+i);if(escrow)escrow.textContent=precise(['escrow_insurance','insurance_months'].includes(f.mode)?state.scenarios[active].insurance/12:all[active].annualTax/12)+' per month × '+f.amount+' months';const linked=$('linkedPrepaidSummary'+i);if(linked)linked.textContent=f.mode==='insurance_months'?precise(state.scenarios[active].insurance/12)+' per month × '+f.amount+' months':f.mode==='insurance_year'?precise(state.scenarios[active].insurance/12)+' per month × 12':precise(all[active].annualTax/12)+' per month × '+f.amount+' months';if(linked&&!['insurance_year','insurance_months','tax_months'].includes(f.mode))linked.textContent='Current dollar estimate; click Enter months to calculate.';const el=$('prepaidSummary'+i);if(el)el.textContent=f.mode==='days'?f.amount+' days = '+precise(all[active].fees[i+1].total):'Current dollar estimate; click Enter days to calculate.';});if($('taxSummary'))$('taxSummary').textContent=`${precise(all[active].annualTax)} per year · ${precise(all[active].annualTax/12)} per month`;if($('pointsSummary'))$('pointsSummary').textContent=`Discount points: ${precise(all[active].points)} (${state.scenarios[active].points||0}% of ${precise(all[active].loan)}). Added automatically to closing costs; do not enter again in the fee table.`;$('sample').hidden=!state.sample;$('heading').textContent='Your loan options';$('baseline').innerHTML=state.scenarios.map((s,i)=>`<option value="${i}" ${i===state.baseline?'selected':''}>${esc(s.name)}</option>`).join('');$('cards').style.setProperty('--count',all.length);
$('cards').innerHTML=all.map((r,i)=>{const s=state.scenarios[i];return `<article class="card" style="--accent:${colors[i]}"><div class="cardtop"><div class="option">${i===state.baseline?'COMPARISON BASE':'LOAN OPTION'}</div><h3>${esc(s.name)}</h3><div class="terms">${s.rate.toFixed(3)}% rate · ${s.term} years · ${esc(s.program)}<br>${money(r.loan)} loan · ${s.transaction==='refinance'?(s.price>0?(r.loan/s.price*100).toFixed(1)+'% LTV':'Enter home value'):s.down+'% down'}${s.subordinate?'<br>'+esc(s.subordinate.type==='grant'?'DPA grant: ':s.subordinate.repayment==='deferred'?'Deferred second mortgage: ':'Second mortgage: ')+money(r.assistance.funds):''}</div></div><div class="metric"><span class="label">Monthly housing payment</span><strong>${precise(r.total)}</strong><div class="diff">${i===state.baseline?'Includes taxes, insurance, MI, HOA'+(s.subordinate?' & second-mortgage payment':''):diff(r.total,b.total,'per month')}</div></div><div class="metric"><span class="label">${r.refinance&&r.cash<0?'Estimated cash back':'Estimated cash to close'}</span><strong>${money(r.refinance?Math.abs(r.cash):r.cash)}</strong><div class="diff">${i===state.baseline?'After entered credits and earnest money':diff(r.cash,b.cash,'at closing')}</div></div>${(!r.refinance&&r.cash<0)||r.credit>allBorrowerCosts(r)+.005?'<div class="warning">Review credits, assistance limits and cash to close before presenting.</div>':''}</article>`}).join('');
const rows=[...(state.scenarios.some(s=>['FHA','VA','USDA'].includes(s.program))?[['Base loan amount',r=>r.base],['Financed upfront MIP / funding / guarantee fee',r=>r.fees.filter(f=>(f.category==='Upfront mortgage insurance'||f.code==='usda_guarantee_auto'||/USDA.*guarantee|guarantee.*fee/i.test(f.name)||f.code==='va_funding_auto'||/VA.*funding|funding.*fee/i.test(f.name))&&f.timing==='Financed'&&f.payer==='Borrower').reduce((a,f)=>a+f.total,0)],['Total loan amount (P&I basis)',r=>r.loan]]:[]),['Principal & interest / month',r=>r.pi],['Property taxes / month',r=>r.annualTax/12],['Homeowners insurance / month',(r,s)=>s.insurance/12],['Flood insurance / month',(r,s)=>s.flood/12],['Mortgage insurance / USDA annual fee / month',(r,s)=>s.mi],['PITI including mortgage insurance / month',(r,s)=>r.piti+s.mi,true],['HOA dues / month',(r,s)=>s.hoa],...(state.scenarios.some(s=>s.subordinate)?[['Second mortgage payment / month',r=>r.assistance.monthly]]:[]),['Total monthly housing payment',r=>r.total,true],...(state.transaction==='refinance'?refinanceRows():[['Down payment',r=>r.down],['Discount points',r=>r.points],['Upfront costs (including discount points, prepaids & escrows)',r=>allBorrowerCosts(r)],['Less lender credits',(r,s)=>s.credit||0],['Less seller credits',(r,s)=>s.sellerCredit||0],[state.scenarios.some(s=>s.subordinate)?'Down payment + upfront costs before assistance':'Total cost',(r,s)=>r.down+allBorrowerCosts(r)-r.credit,true],['Less credit for fees already paid',r=>r.alreadyPaid],['Less financed borrower fees',r=>r.financed],['Less earnest money paid',(r,s)=>s.earnest||0],...assistanceDeductions(),[state.scenarios.some(s=>s.subordinate)?'Estimated cash to close (after assistance & earnest money)':'Estimated cash to close',r=>r.cash,true]]),...assistanceRows().filter(([label])=>label==='Assistance terms')];
$('comparison').innerHTML=`<table><thead><tr><th>Payment & upfront costs</th>${state.scenarios.map(s=>`<th>${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${rows.map(([l,fn,hi])=>`<tr class="${hi?'emphasis':''}"><td>${l}</td>${all.map((r,i)=>`<td>${displayAmount(fn(r,state.scenarios[i]))}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="hint">Monthly amounts are starting estimates. Taxes, insurance and mortgage insurance may change. USDA annual-fee estimates use the initial loan balance and are held level in cost comparisons; actual annual fees decline with scheduled balances.</p>${assistanceNote()}`;
renderPrintFees(all);
}
function feeUnitsLabel(f){
 const months=['insurance_year','insurance_months','tax_months','escrow_insurance','escrow_tax'].includes(f.mode);
 if(!months&&f.mode!=='days')return '';
 const count=f.mode==='insurance_year'?12:f.amount,unit=months?'month':'day';
 return count+' '+unit+(count===1?'':'s');
}
function clientFeeAmount(f){
 const units=feeUnitsLabel(f);
 return precise(f.total)+(units?' <small>('+esc(units)+')</small>':'');
}
// Match known fee aliases without changing the underlying template or calculation.
function comparisonFeeName(name){
 const key=String(name).trim().toLowerCase().replace(/[’']/g,'').replace(/[.]/g,'').replace(/[-–—]/g,' ').replace(/\s+/g,' ');
 const aliases={
  'underwriting':'Underwriting fee','underwriting fee':'Underwriting fee',
  'processing':'Processing fee','processing fee':'Processing fee',
  'appraisal':'Appraisal fee','appraisal fee':'Appraisal fee',
  'credit report':'Credit report','credit report fee':'Credit report',
  'flood cert':'Flood certification fee','flood cert fee':'Flood certification fee','flood certification':'Flood certification fee','flood certification fee':'Flood certification fee',
  'mers registration':'MERS registration fee','mers registration fee':'MERS registration fee',
  'tax service':'Tax service fee','tax service fee':'Tax service fee',
  'origination':'Origination fee','origination fee':'Origination fee',
  'deed recording':'Recording fees — deed','recording fees deed':'Recording fees — deed','recording fee deed':'Recording fees — deed',
  'mortgage recording':'Recording fees — mortgage','recording fees mortgage':'Recording fees — mortgage','recording fee mortgage':'Recording fees — mortgage'
 };
 return {key:aliases[key]||key,label:aliases[key]||String(name).trim()};
}
function renderPrintFees(all){
 ['comparison','feeTables','printFees'].forEach(id=>$(id).style.setProperty('--scenario-count',all.length));
 const grouped=new Map();
 all.forEach((r,i)=>r.fees.forEach((f,j)=>{
  const canonical=comparisonFeeName(j===0?'Discount points':f.name),name=canonical.label;
  const section=leSection(f),key=JSON.stringify([section,canonical.key,f.payer,f.timing]);
  if(!grouped.has(key))grouped.set(key,{name,leSection:section,payer:f.payer,timing:f.timing,values:Array(all.length).fill(null),units:Array.from({length:all.length},()=>[]),aprIncluded:Array(all.length).fill(false),aprAmounts:Array(all.length).fill(0),aprExcluded:Array(all.length).fill(0)});
  const row=grouped.get(key);row.values[i]=(row.values[i]||0)+f.total;
  const aprFee=j===0?{...f,aprTreatment:state.scenarios[i].aprPointsTreatment}:f;
  const included=typeof loanApr!=='undefined'&&f.payer==='Borrower'&&loanApr.treatment(aprFee)==='include';
  if(included){row.aprIncluded[i]=true;row.aprAmounts[i]+=f.total;}else row.aprExcluded[i]+=f.total;
  const units=feeUnitsLabel(f);if(units)row.units[i].push(units);
 }));
 const rows=[...grouped.values()];
 const header=`<tr><th>Closing cost</th>${state.scenarios.map(s=>`<th>${esc(s.name)}</th>`).join('')}</tr>`;
 const totals=state.transaction==='refinance'?refinanceRows().map(([label,fn])=>[label,(r,i)=>fn(r,state.scenarios[i])]):[[state.transaction==='refinance'?'Payoffs less base new loan':'Down payment',r=>r.fundsNeeded],['Borrower fees before paid-upfront credit',r=>r.closingFees+r.alreadyPaid],['Less credit for fees already paid',r=>r.alreadyPaid],['Less lender closing cost credit',(r,i)=>state.scenarios[i].credit],['Less seller closing cost credit',(r,i)=>state.scenarios[i].sellerCredit||0],['Less earnest money paid',(r,i)=>r.refinance?0:state.scenarios[i].earnest],...assistanceDeductions(),[state.transaction==='refinance'?'Net cash to close / (cash back)':'Estimated cash to close',r=>r.cash],['Financed borrower fees',r=>r.financed]];
 const feeComparison=`<table><thead>${header}</thead><tbody>${groupClientSections(rows,all.length+1,f=>`<tr><td>${esc(f.name)}${f.payer!=='Borrower'||f.timing!=='At closing'?` <small>(${esc(f.payer)} · ${esc(f.timing)})</small>`:''}</td>${f.values.map((v,i)=>`<td>${v===null?'—':precise(v)+(f.aprIncluded[i]?' <span aria-label="Included in APR calculation">*</span>':'')+(f.aprIncluded[i]&&f.aprExcluded[i]>0?' <small>('+precise(f.aprAmounts[i])+' included in APR)</small>':'')+(f.units[i].length?' <small>('+esc(f.units[i].join(' + '))+')</small>':'')}</td>`).join('')}</tr>`)}<tr class="le-section"><th colspan="${all.length+1}">Cash to close</th></tr>${[...assistanceRows().filter(([label])=>label==='Assistance terms').map(([label,fn])=>[label,(r,i)=>fn(r,state.scenarios[i])]),...totals].map(([label,fn])=>`<tr class="${['Estimated cash to close','Net cash back / cash required'].includes(label)?'emphasis':''}"><td>${label}</td>${all.map((r,i)=>`<td>${displayAmount(fn(r,i))}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="hint">Fees are borrower-paid at closing unless labeled otherwise. Fees already paid are included in the subtotal and deducted once as a credit toward cash to close. Financed fees are included in the loan; refinance costs also include those financed fees. A dash means the fee does not apply to that option.</p><p class="hint apr-fee-legend">* Items marked with an asterisk are included in the APR calculation for that scenario. If only part of a combined fee is included, that amount is shown.</p>${assistanceNote()}`;
 $('feeTables').innerHTML='<div class="tablewrap fee-comparison">'+feeComparison+'</div>';
 $('printFees').innerHTML=`<h2>LoanClarity · Itemized costs & cash to close</h2><p>Prepared for ${esc(state.client)} · ${esc(state.date)}</p>`+feeComparison;
}
function refresh(){renderEditor();renderResults();if(typeof renderGuide==='function')renderGuide();}
function populate(){ensurePropertyExpenses();$('property').innerHTML=state.transaction==='refinance'?'<option>Estimated Home Value</option><option>Loan Options</option>':'<option>Purchase Price</option><option>Loan Options</option>';if(!['Purchase Price','Estimated Home Value','Loan Options'].includes(state.property)){state.previousPropertyLabel=state.property;state.property=/purchase price/i.test(state.property)?'Purchase Price':'Loan Options';}['years','client','property','advisor','date','notes'].forEach(k=>$(k).value=state[k]);refresh();}
['client','property','advisor','date','notes'].forEach(k=>$(k).addEventListener('input',e=>{state[k]=e.target.value}));
$('years').onchange=e=>{if(!e.target.checkValidity()||!e.target.value||!Number.isInteger(Number(e.target.value))){e.target.value=state.years;return}state.years=Number(e.target.value);renderResults()};$('baseline').onchange=e=>{state.baseline=Number(e.target.value);renderResults()};
$('editToggle').onclick=()=>{$('editor').hidden=!$('editor').hidden;$('editToggle').textContent=$('editor').hidden?'Edit scenarios':'Client view'};
function captureScenarioInput(t){
 if(t.disabled||t.readOnly||!t.matches('input,select[data-field]')||!t.checkValidity()||(t.type==='number'&&t.value===''))return;
 const s=state.scenarios[active],value=t.type==='number'?Number(t.value):t.value;
 if(t.dataset.field){const changed=s[t.dataset.field]!==value;s[t.dataset.field]=value;if(t.dataset.field==='miMode'&&value==='factor'&&s.miFactor===undefined){const loan=loanModel.calculate(s,state.years).loan;s.miFactor=loan>0?Math.round(s.mi*1200/loan*1000000)/1000000:0;}if(changed&&['tax','taxPercent','insurance','hoa'].includes(t.dataset.field)){s.propertyOverrides??={};s.propertyOverrides[t.dataset.field==='tax'||t.dataset.field==='taxPercent'?'tax':t.dataset.field]=true;}}
 else if(t.dataset.feeUnits!==undefined)captureFeeUnits(t);
 else if(t.dataset.escrowMonths!==undefined)s.fees[Number(t.dataset.escrowMonths)].amount=Number(t.value);
 else if(t.dataset.fee!==undefined&&['name','amount'].includes(t.dataset.key))s.fees[Number(t.dataset.fee)][t.dataset.key]=value;
 else return;
 state.sample=false;
}
function capturePendingScenarioInputs(){
 const inputs=[...$('form').querySelectorAll('input[data-field],select[data-field],input[data-fee],input[data-escrow-months],input[data-fee-units]')];
 const invalid=inputs.find(t=>!t.disabled&&!t.readOnly&&(!t.checkValidity()||(t.type==='number'&&t.value==='')));
 if(invalid){invalid.reportValidity();invalid.focus();return false;}
 inputs.forEach(captureScenarioInput);return true;
}
$('propertyExpenses').oninput=e=>{const t=e.target;if(!t.dataset.shared||!t.checkValidity()||t.value==='')return;const p=state.propertyExpenses,key=t.dataset.shared;if(key==='tax')p[p.taxMode==='percent'?'taxPercent':'tax']=Number(t.value);else p[key]=Number(t.value);synchronizePropertyExpenses(key);state.sample=false;renderResults();};
$('propertyExpenses').onchange=e=>{const t=e.target;if(t.hasAttribute('data-shared-mode')){const p=state.propertyExpenses,first=state.scenarios[0],annual=p.taxMode==='percent'?first.price*p.taxPercent/100:p.tax;p.taxMode=t.value;if(p.taxMode==='percent')p.taxPercent=first.price>0?annual/first.price*100:1.1;else p.tax=annual;synchronizePropertyExpenses('tax');state.sample=false;refresh();return;}if(t.dataset.shared){if(!t.checkValidity()||t.value===''){t.reportValidity();return;}refresh();}};
$('form').oninput=e=>{captureScenarioInput(e.target);renderResults();};
$('tabs').onclick=e=>{if(e.target.dataset.tab!==undefined){if(!capturePendingScenarioInputs())return;active=Number(e.target.dataset.tab);renderEditor();renderResults();if(typeof renderGuide==='function')renderGuide()}};
$('form').onchange=e=>{const t=e.target,s=state.scenarios[active];if(t.hasAttribute('data-usda-mode')){s.usdaAuto=t.value==='auto';state.sample=false;refresh();return;}if(t.dataset.va){s[t.dataset.va]=t.dataset.va==='vaExempt'?t.value==='yes':t.dataset.va==='vaAuto'?t.value==='auto':t.value;state.sample=false;refresh();return;}if(t.hasAttribute('data-fha-mode')){s.fhaAuto=t.value==='auto';refresh();return;}if(t.id==='templateSelect'){selectClosingTemplate(t.value);return}if(t.id==='templateName')return;if(t.matches('input')&&(!t.checkValidity()||(t.type==='number'&&t.value===''))){t.reportValidity();renderEditor();return}if(t.dataset.feeUnits!==undefined){captureFeeUnits(t);renderResults();return;}if(t.dataset.escrowMonths!==undefined){s.fees[Number(t.dataset.escrowMonths)].amount=Number(t.value);state.sample=false;renderResults();return;}if(t.hasAttribute('data-tax-mode')){s.propertyOverrides??={};s.propertyOverrides.tax=true;const annual=loanModel.calculate(s,state.years).annualTax;s.taxMode=t.value;if(s.taxMode==='percent')s.taxPercent=s.price>0?annual/s.price*100:0;else s.tax=annual;state.sample=false;refresh();return}if(t.dataset.field){s[t.dataset.field]=t.type==='number'?Number(t.value):t.value;if(['tax','taxPercent','insurance','hoa'].includes(t.dataset.field)){s.propertyOverrides??={};s.propertyOverrides[t.dataset.field==='tax'||t.dataset.field==='taxPercent'?'tax':t.dataset.field]=true;}}else if(t.dataset.fee!==undefined){const f=s.fees[+t.dataset.fee];if(t.dataset.key==='mode'&&(f.mode==='mn_title'||t.value==='mn_title')){const total=loanModel.calculate(s,state.years).fees[Number(t.dataset.fee)+1].total;f.amount=t.value==='dollars'&&Number.isFinite(total)?total:0;if(t.value==='mn_title'&&f.timing==='Financed')f.timing='At closing';}if(t.dataset.key==='category'&&f.mode==='days'&&t.value!=='Prepaid interest'){f.amount=loanModel.calculate(s,state.years).fees[Number(t.dataset.fee)+1].total;f.mode='dollars';}f[t.dataset.key]=t.dataset.key==='amount'?Number(t.value):t.value;}state.sample=false;if(t.dataset.key==='category'&&t.value==='Prepaid interest'){setPrepaidDays(Number(t.dataset.fee));return;}if((s.program==='USDA'&&['timing','payer'].includes(t.dataset.key))||t.dataset.field==='miMode'||t.dataset.field==='program'||t.dataset.field==='name'||['tax','taxPercent','insurance','hoa'].includes(t.dataset.field)||['category','leSection','name','mode'].includes(t.dataset.key))renderEditor();renderResults();};
function setPrepaidDays(index){const f=state.scenarios[active].fees[index];if(!f)return;if(f.mode!=='days')f.amount=5;f.mode='days';f.category='Prepaid interest';f.leSection='F';if(f.timing==='Financed')f.timing='At closing';state.sample=false;refresh();$('feeUnits'+index).focus();}
function promptScenarioName(){let name='';while(true){const value=window.prompt('Name the new scenario:',name);if(value===null)return null;name=value.trim();if(name)return name;window.alert('Please enter a name for the new scenario.');}}
function copyClosingCostsToNew(){
 if(state.scenarios.length>=4||!capturePendingScenarioInputs())return;
 const name=promptScenarioName();if(name===null)return;
 const source=state.scenarios[active];ensurePropertyExpenses();
 const next={...structuredClone(defaults[0]),...structuredClone(state.propertyExpenses),propertyOverrides:{},name,transaction:state.transaction||'purchase',refiLoan:0,payoffs:0,points:source.points||0,fees:structuredClone(source.fees.filter(f=>f.category!=='Upfront mortgage insurance'&&!['fha_ufmip_auto','va_funding_auto','usda_guarantee_auto'].includes(f.code)))};
 state.scenarios.push(next);active=state.scenarios.length-1;state.sample=false;templateUndo=null;templateSelection='';templateMessage='';refresh();
 $('copyFeedback').textContent='Copied closing costs, prepaids, escrows and discount points from '+source.name+'. Loan inputs use defaults and shared property expenses. Program-specific upfront insurance/funding fees recalculate when you choose the loan type.';
 $('guideNav')?.scrollIntoView?.({block:'start',behavior:'smooth'});
}
function copyIntoCurrent(){const value=$('copySource').value;if(value==='')return;const sourceIndex=Number(value);if(!Number.isInteger(sourceIndex)||sourceIndex===active||!state.scenarios[sourceIndex])return;if(!capturePendingScenarioInputs())return;const name=state.scenarios[active].name;const source=state.scenarios[sourceIndex],copy=structuredClone(source);copy.name=name;state.scenarios[active]=copy;state.sample=false;templateUndo=null;templateMessage='';refresh();$('copyFeedback').textContent='Copied all inputs and fees from '+source.name+' into '+name+', including '+copy.points+'% discount points. Kept your scenario name. Each scenario can be edited independently.';}
function duplicate(){if(state.scenarios.length>=4||!capturePendingScenarioInputs())return;const name=promptScenarioName();if(name===null)return;const s=structuredClone(state.scenarios[active]);s.name=name;state.scenarios.push(s);active=state.scenarios.length-1;state.sample=false;templateUndo=null;templateMessage='';refresh();$('copyFeedback').textContent='Copied all inputs and fees, including '+s.points+'% discount points.';}
function addScenarioClosingFee(){
 if(!capturePendingScenarioInputs())return;
 const s=state.scenarios[active];
 if(s.fees.length>=100){templateMessage='This scenario has reached the 100-fee limit.';renderEditor();return;}
 const index=s.fees.length;s.fees.push(fee('New fee',0));state.sample=false;
 templateMessage='Fee added to this scenario only. Enter its name and amount below. Save comparison to keep your changes; no new template is needed.';
 renderEditor();renderResults();
 const input=$('form').querySelector('input[data-fee="'+index+'"][data-key="name"]');
 if(input){input.scrollIntoView({block:'center'});input.focus({preventScroll:true});input.select();}
}
$('add').onclick=duplicate;$('form').onclick=e=>{const t=e.target.closest('button');if(!t)return;const s=state.scenarios[active];if(handleTemplateClick(t.id))return;if(t.dataset.resetExpense){const key=t.dataset.resetExpense;delete s.propertyOverrides[key];applySharedExpense(s,key);state.sample=false;refresh();return;}if(t.id==='resetTitleFees'){s.fees=configureTitleFees(s.fees,s.transaction);state.sample=false;refresh();return;}if(t.id==='addEscrows'){addEscrowRows(s);return;}if(t.id==='addPrepaids'){addPrepaidRows(s);state.sample=false;refresh();return;}if(t.dataset.taxMonths!==undefined){setTaxMonths(Number(t.dataset.taxMonths));return;}if(t.dataset.interestDays!==undefined){setPrepaidDays(Number(t.dataset.interestDays));return;}if(t.id==='addMNFees'){for(const f of mnFees()){const exists=s.fees.some(x=>x.code===f.code||(f.code==='mn_mrt'?/mortgage.*(tax|registration|registry)/i.test(x.name):/conservation/i.test(x.name)));if(!exists)s.fees.push(f);}state.sample=false;refresh();return}if(t.id==='copyCostsNew'){copyClosingCostsToNew();return;}if(t.id==='duplicate')duplicate();if(t.id==='remove'&&state.scenarios.length>1){state.scenarios.splice(active,1);active=0;state.baseline=0;refresh()}if(t.id==='addFee'||t.id==='addScenarioFee'){addScenarioClosingFee();return;}if(t.dataset.removefee!==undefined){s.fees.splice(+t.dataset.removefee,1);refresh()}};
function outputNotice(message){
 let notice=$('outputNotice');
 if(!notice){notice=document.createElement('p');notice.id='outputNotice';notice.className='output-notice';notice.setAttribute('role','status');document.querySelector('header').after(notice);}
 notice.textContent=message;$('status').textContent=message;
}
function prepareOutput(){
 if(!capturePendingScenarioInputs()){outputNotice('Please complete the highlighted entry before printing or saving. Your comparison has not been cleared.');return false;}
 ['client','property','advisor','date','notes'].forEach(k=>{state[k]=$(k).value;});
 return true;
}
$('print').onclick=()=>{
 try{
  if(!prepareOutput())return;
  renderResults();
  outputNotice('Print requested. If no print window opens, press Ctrl+P (Windows) or Command+P (Mac). Select Save as PDF in the print destination to save a PDF.');
  window.print();
 }catch(error){console.error('Print failed',error);outputNotice('The print window could not open. Try Ctrl+P (Windows) or Command+P (Mac). Keep this tab open to preserve your entries.');}
};
$('save').onclick=()=>{
 try{
  if(!prepareOutput())return;
  const json=JSON.stringify({format:'dtl-comparison-v1',state},null,2);
  let dialog=$('saveComparisonDialog');
  if(!dialog){
   dialog=document.createElement('dialog');dialog.id='saveComparisonDialog';dialog.setAttribute('aria-labelledby','saveComparisonTitle');
   dialog.innerHTML='<h2 id="saveComparisonTitle">Save your comparison</h2><p>This saves an editable comparison file—not a PDF. Use Print / Save PDF for the client report.</p><p id="downloadNotice" role="status"></p><a id="comparisonDownload" class="download-button" download="LoanClarity-Comparison.json">Download comparison file</a><details><summary>Download blocked? Save manually</summary><p>Select and copy the text below into Notepad or a plain-text editor. Save it as LoanClarity-Comparison.json, choosing All files instead of .txt. Keep this file private; it contains your comparison details.</p><textarea id="comparisonBackupText" aria-label="Comparison backup text" readonly rows="8"></textarea><button type="button" id="selectComparisonBackup">Select backup text</button></details><button type="button" id="closeSaveComparison">Close</button>';
   document.body.appendChild(dialog);
   $('closeSaveComparison').onclick=()=>dialog.close();
   $('selectComparisonBackup').onclick=()=>{$('comparisonBackupText').focus();$('comparisonBackupText').select();};
   dialog.addEventListener('close',()=>{if(dialog.dataset.downloadUrl){URL.revokeObjectURL(dialog.dataset.downloadUrl);delete dialog.dataset.downloadUrl;} $('comparisonBackupText').value='';});
  }
  if(dialog.dataset.downloadUrl)URL.revokeObjectURL(dialog.dataset.downloadUrl);
  $('comparisonBackupText').value=json;
  $('downloadNotice').textContent='Use the download link below. Check your browser’s Downloads list after clicking; a browser restriction may prevent the file from downloading.';
  try{const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));dialog.dataset.downloadUrl=url;$('comparisonDownload').href=url;$('comparisonDownload').hidden=false;}
  catch(error){$('comparisonDownload').hidden=true;$('downloadNotice').textContent='File downloads are unavailable in this window. Use Save manually below.';}
  dialog.showModal();
  outputNotice('Your comparison is ready to download. Keep this tab open until you have saved the file.');
 }catch(error){console.error('Save failed',error);outputNotice('Unable to prepare the comparison download. Keep this tab open to preserve your entries and report this message.');}
};
$('load').onclick=()=>$('file').click();
function valid(x){if(!x||!Number.isInteger(x.years)||x.years<1||x.years>40||!Array.isArray(x.scenarios)||x.scenarios.length<1||x.scenarios.length>4)return false;if(!['client','property','advisor','date','notes'].every(k=>typeof x[k]==='string'))return false;if(!Number.isInteger(x.baseline)||x.baseline<0||x.baseline>=x.scenarios.length)return false;if(x.transaction!==undefined&&!['purchase','refinance'].includes(x.transaction))return false;return x.scenarios.every(s=>loanModel.validBuydown(s.buydown)&&loanModel.validSubordinate(s.subordinate)&&(s.transaction===undefined||['purchase','refinance'].includes(s.transaction))&&(s.transaction!=='refinance'||(x.transaction==='refinance'&&Number.isFinite(s.refiLoan)&&s.refiLoan>=0&&s.refiLoan<=1e8&&Number.isFinite(s.payoffs)&&s.payoffs>=0&&s.payoffs<=1e8))&&(s.miMode===undefined||['monthly','factor'].includes(s.miMode))&&(s.miFactor===undefined||Number.isFinite(s.miFactor)&&s.miFactor>=0&&s.miFactor<=100)&&(s.miMode!=='factor'||Number.isFinite(s.miFactor))&&fields.every(([k,l,max])=>max==='text'?typeof s[k]==='string':Number.isFinite(s[k])&&s[k]>= (k==='term'?1:0)&&s[k]<=(max||1e8))&&['dollars','percent'].includes(s.taxMode)&&Number.isFinite(s.taxPercent)&&s.taxPercent>=0&&s.taxPercent<=100&&Number.isInteger(s.term)&&Number.isInteger(s.miMonths)&&Array.isArray(s.fees)&&s.fees.length<=100&&s.fees.every(f=>typeof f.name==='string'&&(f.leSection===undefined||Object.hasOwn(leSections,f.leSection))&&Number.isFinite(f.amount)&&f.amount>=0&&['mn_title','dollars','percent','loan_percent','loan_per_thousand','days','insurance_year','insurance_months','tax_months','escrow_insurance','escrow_tax'].includes(f.mode)&&(!['escrow_insurance','escrow_tax'].includes(f.mode)||(f.category==='Escrows'&&Number.isInteger(f.amount)&&f.amount<=60))&&(f.mode!=='insurance_year'||(f.category==='Prepaids'&&f.amount===12))&&(!['tax_months','insurance_months'].includes(f.mode)||(f.category==='Prepaids'&&Number.isInteger(f.amount)&&f.amount<=60))&&(!['mn_title','loan_per_thousand','loan_percent','days'].includes(f.mode)||f.timing!=='Financed')&&(f.mode!=='days'||(f.category==='Prepaid interest'&&Number.isInteger(f.amount)&&f.amount<=365))&&['Borrower','Seller','Lender'].includes(f.payer)&&['At closing','Already paid','Financed'].includes(f.timing)&&['Loan / third-party','Government fees','Realtor fees','Upfront mortgage insurance','Prepaid interest','Prepaids','Escrows'].includes(f.category)));}
$('file').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>1000000)throw Error();const x=JSON.parse(await f.text());if(x.format==='dtl-comparison-v1'&&Array.isArray(x.state?.scenarios))x.state.scenarios.forEach(s=>{if(s.points===undefined)s.points=0;if(s.taxMode===undefined)s.taxMode='dollars';if(s.taxPercent===undefined)s.taxPercent=s.price>0?s.tax/s.price*100:0});if(x.format!=='dtl-comparison-v1'||!valid(x.state))throw Error();state=x.state;state.transaction=state.transaction||'purchase';state.scenarios.forEach(addPrepaidRows);active=0;populate();if(typeof finishComparisonSetup==='function')finishComparisonSetup();$('status').textContent='Saved comparison opened.'}catch{if($('comparisonSetup')?.open)$('setupError').textContent='Unable to open this file. Choose a saved comparison JSON file.';$('status').textContent='Unable to open this file. Choose a valid LoanClarity or DTL comparison JSON file.'}e.target.value=''};populate();

function openInputScreen(){if(location.hash==='#input'){ $('editor').hidden=false;$('editToggle').textContent='Client view';$('editor').scrollIntoView({block:'start'});}}
window.addEventListener('hashchange',openInputScreen);openInputScreen();

$('templateFile').onchange=importClosingTemplates;
