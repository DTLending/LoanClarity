const assert=require('node:assert/strict'),m=require('./dist/model.js');
const s={program:'Conventional',transaction:'purchase',price:400000,down:20,rate:6,points:0,term:30,taxMode:'dollars',tax:4400,taxPercent:1.1,insurance:1800,flood:0,mi:0,miMonths:360,hoa:50,credit:0,sellerCredit:0,earnest:0,fees:[]};
const cents=n=>Math.round(n*100)/100,near=(a,b)=>assert(Math.abs(a-b)<.02,`${a} != ${b}`);
for(const plan of Object.keys(m.buydownPlans))for(const payer of ['Borrower','Seller','Lender'])for(const months of [12,24,36,60,84]){
 const b={...s,buydown:{plan,payer,cost:8000}},r=m.calculate(b,months/12),t=m.paymentTotals(b,months),normal=m.paymentTotals(s,months);
 const expected=Array.from({length:months},(_,i)=>r.buydown.periods.find(p=>i+1>=p.start&&i+1<=p.end)?.pi??r.pi).reduce((a,p)=>a+cents(p),0);
 near(t.pi,expected);near(normal.pi-t.pi,r.buydown.savings);near(t.withBuydown,t.housing+(payer==='Borrower'?8000:0));near(t.loanCost,r.cost);
}
const short={...s,term:1,tax:1200,insurance:0,hoa:0};near(m.paymentTotals(short,24).pi,m.paymentTotals(short,12).pi);near(m.paymentTotals(short,24).housing-m.paymentTotals(short,12).housing,1200);
const mi={...s,mi:1,miMonths:12};near(m.paymentTotals(mi,24).housing-m.paymentTotals(s,24).housing,cents(m.calculate(mi,2).monthlyMi)*12);
for(const n of [0,-1,1.5,481,NaN])assert.throws(()=>m.paymentTotals(s,n));
assert.equal(m.paymentTotals({...s,rate:1,buydown:{plan:'2-1',payer:'Seller',cost:1}},24),null);
console.log('Payment totals: all plans, payers, horizons, subsidy transitions, payoff and MI expiration passed.');

const second={...s,subordinate:{type:'mortgage',name:'Second',amount:1200,repayment:'amortizing',rate:0,termMonths:12,notes:''}};near(m.paymentTotals(second,24).housing-m.paymentTotals(s,24).housing,1200);
