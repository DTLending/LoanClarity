(function(root){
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
function calculate(s,years){
const annualTax=s.taxMode==='percent'?s.price*s.taxPercent/100:s.tax;
const refinance=s.transaction==='refinance';
const down=refinance?0:s.price*s.down/100, base=refinance?s.refiLoan:s.price-down;
const fundsNeeded=refinance?s.payoffs-base:down;
const fees=s.fees.map(f=>({...f,total:['escrow_insurance','insurance_months'].includes(f.mode)?Math.round(s.insurance/12*f.amount*100)/100:f.mode==='escrow_tax'?Math.round(annualTax/12*f.amount*100)/100:f.mode==='insurance_year'?Math.round(s.insurance*100)/100:f.mode==='tax_months'?Math.round(annualTax/12*f.amount*100)/100:['mn_title','loan_per_thousand','loan_percent','days'].includes(f.mode)?0:f.mode==='percent'?s.price*f.amount/100:f.amount}));
const borrower=fees.filter(f=>f.payer==='Borrower');
const financed=borrower.filter(f=>f.timing==='Financed').reduce((a,f)=>a+f.total,0);
const loan=base+financed,n=s.term*12,r=s.rate/1200,pi=payment(loan,r,n),months=Math.min(Math.round(years*12),n);
for(const f of fees){if(f.mode==='mn_title')f.total=lenderTitlePremium(loan,s.transaction);if(f.mode==='loan_percent')f.total=Math.round(loan*f.amount/100*100)/100;if(f.mode==='days')f.total=Math.round(loan*s.rate/100/365*f.amount*100)/100;if(f.mode==='loan_per_thousand')f.total=Math.round(loan*f.amount/1000*100)/100;}
const points=loan*(s.points||0)/100;
const pointsFee={name:'Discount points ('+(s.points||0)+'%)',amount:points,total:points,category:'Loan / third-party',mode:'dollars',payer:'Borrower',timing:'At closing'};
fees.unshift(pointsFee);borrower.unshift(pointsFee);
let balance=loan,interest=0,principal=0;for(let i=0;i<months;i++){let int=balance*r,pr=Math.min(balance,pi-int);interest+=int;principal+=pr;balance=Math.max(0,balance-pr);}
const miMonths=Math.min(months,s.miMonths),mi=s.mi*miMonths;
const upfront=borrower.filter(f=>!['Prepaids','Escrows'].includes(f.category)).reduce((a,f)=>a+f.total,0);
const credit=s.credit,closingFees=borrower.filter(f=>f.timing==='At closing').reduce((a,f)=>a+f.total,0);
const alreadyPaid=borrower.filter(f=>f.timing==='Already paid').reduce((a,f)=>a+f.total,0);
const piti=pi+annualTax/12+s.insurance/12+s.flood/12;
return {fundsNeeded,refinance,fees,annualTax,points,down,base,financed,loan,pi,piti,total:piti+s.mi+s.hoa,cash:fundsNeeded+closingFees-credit-(refinance?0:s.earnest),upfront,interest,principal,balance,mi,cost:upfront-credit+interest+mi,months,alreadyPaid,closingFees};
}
if(typeof module!=='undefined')module.exports={calculate,payment,lenderTitlePremium};root.loanModel={calculate,payment,lenderTitlePremium};
})(typeof window!=='undefined'?window:globalThis);
