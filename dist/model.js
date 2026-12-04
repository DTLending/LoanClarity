(function(root){
// USDA Section 502 Guaranteed, FY2027; HB-1-3555 chapter 16.
function usdaDefaults(s){
 const base=s.transaction==='refinance'?Number(s.refiLoan):s.price*(1-s.down/100);
 const own=f=>f.code==='usda_guarantee_auto'||/USDA.*guarantee|guarantee.*fee/i.test(f.name);
 const others={...s,fees:s.fees.filter(f=>!own(f))};
 const feeBase=calculate(others,0).loan;
 const row=s.fees.find(own),financed=row?row.payer==='Borrower'&&row.timing==='Financed':true;
 const upfront=Math.round((financed?feeBase/.99-feeBase:feeBase*.01)*100)/100;
 const loan=feeBase+(financed?upfront:0);
 return {base,feeBase,upfront,loan,rate:.35,months:s.term*12,monthly:Math.round(loan*.0035/12*100)/100};
}
// VA funding-fee schedule effective April 7, 2023, verified Nov 6, 2026.
function vaDefaults(s){
 const base=s.transaction==='refinance'?Number(s.refiLoan):s.price*(1-s.down/100);
 const otherFinanced=s.fees.filter(f=>f.code!=='va_funding_auto'&&!/VA.*funding|funding.*fee/i.test(f.name)&&f.payer==='Borrower'&&f.timing==='Financed').reduce((a,f)=>a+(f.mode==='percent'?s.price*f.amount/100:f.amount),0);
 const feeBase=base+(s.transaction==='refinance'?otherFinanced:0);
 const rate=s.vaExempt===true?0:s.transaction==='refinance'?(s.vaRefiType==='irrrl'?.5:s.vaUse==='subsequent'?3.3:2.15):s.down>=10?1.25:s.down>=5?1.5:s.vaUse==='subsequent'?3.3:2.15;
 return {base,feeBase,rate,amount:Math.round(feeBase*rate/100*100)/100};
}
// HUD ML 2023-05 / Handbook 4000.1 Appendix 1.0; verified 2026-11-06.
// Standard forward loans only. Monthly amount is a base-balance illustration,
// not HUD's servicer calculation using annual average outstanding balances.
function fhaDefaults(s){
 const base=s.transaction==='refinance'?Number(s.refiLoan):s.price*(1-s.down/100);
 const ltv=s.price>0?Math.round(base/s.price*100*1e8)/1e8:NaN;
 if(!Number.isFinite(base)||base<0||!Number.isFinite(ltv))return null;
 const high=base>726200;
 const rate=s.term>15?(high?(ltv>95?.75:.70):(ltv>95?.55:.50)):(high?(ltv<=78?.15:ltv<=90?.40:.65):(ltv<=90?.15:.40));
 return {base,ltv,rate,months:ltv<=90?Math.min(132,s.term*12):s.term*12,monthly:Math.round(base*rate/100/12*100)/100,upfront:Math.floor((base*.0175+1e-8)*100)/100};
}
function payment(p,r,n){if(p===0)return 0;return r===0?p/n:p*r/(1-Math.pow(1+r,-n));}
// Stewart Minnesota standard loan/refinance schedules, effective 2025-07-30.
function lenderTitlePremium(amount,transaction){
 if(!Number.isFinite(amount)||amount>1000000)return NaN;
 if(amount<=0)return 0;
 const coverage=Math.ceil(amount/1000),tiers=transaction==='refinance'?[[250,2.10],[500,1.30],[1000,1.10]]:[[150,3.10],[300,2.60],[500,2.35],[1000,2.10]];
 let premium=0,previous=0;
 for(const [limit,rate] of tiers){premium+=Math.max(0,Math.min(coverage,limit)-previous)*rate;previous=limit;}
 return Math.round(Math.max(200,premium)*100)/100;
}
function validSubordinate(a){
 if(a===undefined||a===null)return true;
 return typeof a==='object'&&['mortgage','grant'].includes(a.type)&&typeof a.name==='string'&&a.name.length<=100&&typeof a.notes==='string'&&a.notes.length<=500&&Number.isFinite(a.amount)&&a.amount>0&&a.amount<=1e8&&(a.type==='grant'||(['amortizing','deferred'].includes(a.repayment)&&(a.repayment==='deferred'||(Number.isFinite(a.rate)&&a.rate>=0&&a.rate<=100&&Number.isInteger(a.termMonths)&&a.termMonths>=1&&a.termMonths<=600))));
}
function subordinateSummary(a){
 if(!a)return {funds:0,monthly:0,mortgage:0,grant:0};
 if(!validSubordinate(a))throw new Error('Review subordinate financing inputs.');
 return {funds:a.amount,mortgage:a.type==='mortgage'?a.amount:0,grant:a.type==='grant'?a.amount:0,monthly:a.type==='mortgage'&&a.repayment==='amortizing'?Math.round(payment(a.amount,a.rate/1200,a.termMonths)*100)/100:0};
}
const buydownPlans={'1-0':[1],'1-1':[1,1],'2-1':[2,1],'3-2-1':[3,2,1]};
function validBuydown(b){
 return b===undefined||b===null||(typeof b==='object'&&Object.hasOwn(buydownPlans,b.plan)&&['Lender','Seller','Borrower'].includes(b.payer)&&Number.isFinite(b.cost)&&b.cost>=0&&b.cost<=1e8);
}
function buydownSummary(s,loan,pi,months){
 const b=s.buydown;
 if(!b)return null;
 if(!validBuydown(b))throw new Error('Review temporary buydown inputs.');
 const reductions=buydownPlans[b.plan],n=s.term*12;
 if(s.rate<Math.max(...reductions)||n<=reductions.length*12)return {error:'The note rate must cover the selected reduction and the loan term must extend beyond the buydown.',periods:[],estimatedCost:0,savings:0};
 const cents=v=>Math.round(v*100)/100;
 const full=cents(pi);
 const periods=reductions.map((reduction,i)=>{const reduced=cents(payment(loan,(s.rate-reduction)/1200,n));return {year:i+1,rate:s.rate-reduction,pi:reduced,subsidy:cents(full-reduced),start:i*12+1,end:(i+1)*12};});
 return {periods,estimatedCost:cents(periods.reduce((sum,p)=>sum+p.subsidy*12,0)),savings:cents(periods.reduce((sum,p)=>sum+p.subsidy*Math.max(0,Math.min(12,months-p.start+1)),0)),error:''};
}
function calculate(s,years){
const assistance=subordinateSummary(s.subordinate);
const annualTax=s.taxMode==='percent'?s.price*s.taxPercent/100:s.tax;
const refinance=s.transaction==='refinance';
const down=refinance?0:s.price*s.down/100, base=refinance?s.refiLoan:s.price-down;
const fundsNeeded=refinance?s.payoffs-base:down;
const fees=s.fees.map(f=>({...f,total:['escrow_insurance','insurance_months'].includes(f.mode)?Math.round(s.insurance/12*f.amount*100)/100:f.mode==='escrow_tax'?Math.round(annualTax/12*f.amount*100)/100:f.mode==='insurance_year'?Math.round(s.insurance*100)/100:f.mode==='tax_months'?Math.round(annualTax/12*f.amount*100)/100:['mn_title','loan_per_thousand','loan_percent','days'].includes(f.mode)?0:f.mode==='percent'?s.price*f.amount/100:f.amount}));
const borrower=fees.filter(f=>f.payer==='Borrower');
const financed=borrower.filter(f=>f.timing==='Financed').reduce((a,f)=>a+f.total,0);
const loan=base+financed,n=s.term*12,r=s.rate/1200,pi=payment(loan,r,n),months=Math.min(Math.round(years*12),n);
for(const f of fees){if(f.mode==='mn_title')f.total=lenderTitlePremium(loan,s.transaction);if(f.mode==='loan_percent')f.total=Math.round(loan*f.amount/100*100)/100;if(f.mode==='days')f.total=Math.round(loan*s.rate/100/365*f.amount*100)/100;if(f.mode==='loan_per_thousand')f.total=Math.round(loan*f.amount/1000*100)/100;}
const buydown=buydownSummary(s,loan,pi,months);
if(s.buydown){
 const f={name:'Temporary buydown ('+s.buydown.plan+')',code:'temporary_buydown',amount:s.buydown.cost,total:s.buydown.cost,mode:'dollars',category:'Loan / third-party',leSection:'H',payer:s.buydown.payer,timing:'At closing',aprTreatment:s.buydown.payer==='Borrower'?'include':'exclude'};
 fees.push(f);if(f.payer==='Borrower')borrower.push(f);
}
const points=loan*(s.points||0)/100;
const pointsFee={name:'Discount points ('+(s.points||0)+'%)',amount:points,total:points,category:'Loan / third-party',mode:'dollars',payer:'Borrower',timing:'At closing'};
fees.unshift(pointsFee);borrower.unshift(pointsFee);
let balance=loan,interest=0,principal=0;for(let i=0;i<months;i++){let int=balance*r,pr=Math.min(balance,pi-int);interest+=int;principal+=pr;balance=Math.max(0,balance-pr);}
const pmiNotRequired=['Conventional','Conv'].includes(s.program)&&Number.isFinite(s.price)&&s.price>0&&Number.isFinite(loan)&&loan>=0&&loan<=s.price*.8+1e-8;
const monthlyMi=pmiNotRequired?0:s.program==='Conventional'&&s.miMode==='factor'?Math.round(loan*(Number(s.miFactor)||0)/1200*100)/100:s.mi;
const miMonths=Math.min(months,s.miMonths),mi=monthlyMi*miMonths;
const upfront=borrower.filter(f=>!['Prepaids','Escrows'].includes(f.category)).reduce((a,f)=>a+f.total,0);
const credit=(Number(s.credit)||0)+(refinance?0:(Number(s.sellerCredit)||0)),closingFees=borrower.filter(f=>f.timing==='At closing').reduce((a,f)=>a+f.total,0);
const alreadyPaid=borrower.filter(f=>f.timing==='Already paid').reduce((a,f)=>a+f.total,0);
const piti=pi+annualTax/12+s.insurance/12+s.flood/12;
return {buydown,pmiNotRequired,monthlyMi,credit,fundsNeeded,refinance,fees,annualTax,points,down,base,financed,loan,pi,piti,total:piti+monthlyMi+s.hoa+assistance.monthly,cash:fundsNeeded+closingFees-credit-(refinance?0:s.earnest)-assistance.funds,assistance,upfront,interest,principal,balance,mi,cost:upfront-credit+interest+mi-(buydown?.savings||0),months,alreadyPaid,closingFees};
}
// Sum actual borrower payments over a common horizon, including months after
// shorter buydowns end. Escrows are held level; MI and second loans expire.
function paymentTotals(s,months){
 if(!Number.isInteger(months)||months<1||months>480)throw new Error('Choose a comparison period from 1 to 40 years.');
 const r=calculate(s,months/12),round=v=>Math.round(v*100)/100;
 if(r.buydown?.error)return null;
 let pi=0,housing=0;
 for(let month=1;month<=months;month++){
  const period=r.buydown?.periods.find(p=>month>=p.start&&month<=p.end);
  const first=month>s.term*12?0:period?period.pi:r.pi;
  const mi=month<=Math.min(s.miMonths,s.term*12)?r.monthlyMi:0;
  const second=s.subordinate?.repayment==='amortizing'&&month<=s.subordinate.termMonths?r.assistance.monthly:0;
  pi+=round(first);housing+=round(first+r.annualTax/12+s.insurance/12+s.flood/12+s.hoa+mi+second);
 }
 const borrowerBuydown=s.buydown?.payer==='Borrower'?s.buydown.cost:0;
 return {pi:round(pi),housing:round(housing),borrowerBuydown,withBuydown:round(housing+borrowerBuydown),loanCost:r.cost,balance:r.balance};
}
if(typeof module!=='undefined')module.exports={calculate,payment,lenderTitlePremium,fhaDefaults,vaDefaults,usdaDefaults,validSubordinate,subordinateSummary,buydownPlans,validBuydown,buydownSummary,paymentTotals};root.loanModel={calculate,payment,lenderTitlePremium,fhaDefaults,vaDefaults,usdaDefaults,validSubordinate,subordinateSummary,buydownPlans,validBuydown,buydownSummary,paymentTotals};
})(typeof window!=='undefined'?window:globalThis);
