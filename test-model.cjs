const assert=require('node:assert/strict');const {calculate,payment}=require('./dist/model.js');
const near=(a,b,t=.01)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const s={price:400000,down:20,rate:7,term:30,tax:4800,insurance:1800,flood:0,mi:0,miMonths:360,hoa:0,credit:0,earnest:0,fees:[]};
const {vaDefaults}=require('./dist/model.js');
for(const [down,use,rate] of [[0,'first',2.15],[4.99,'subsequent',3.3],[5,'first',1.5],[9.99,'subsequent',1.5],[10,'first',1.25],[20,'subsequent',1.25]])near(vaDefaults({...s,down,vaUse:use}).rate,rate);
near(vaDefaults({...s,down:0,vaExempt:true}).amount,0);
near(vaDefaults({...s,transaction:'refinance',refiLoan:300000,vaUse:'subsequent',vaRefiType:'irrrl'}).amount,1500);
near(vaDefaults({...s,transaction:'refinance',refiLoan:300000,vaUse:'subsequent'}).amount,9900);
const {fhaDefaults}=require('./dist/model.js');
for(const [base,term,ltv,rate] of [[726200,30,95,.5],[726201,30,95,.7],[300000,30,95.01,.55],[800000,30,95.01,.75],[300000,15,90,.15],[300000,15,90.01,.4],[800000,15,78,.15],[800000,15,78.01,.4],[800000,15,90.01,.65]]){
 const d=fhaDefaults({...s,transaction:'refinance',refiLoan:base,price:base/(ltv/100),term});near(d.rate,rate);assert.equal(d.months,ltv<=90?Math.min(132,term*12):term*12);
}
const fha=fhaDefaults({...s,down:3.5});near(fha.base,386000);near(fha.upfront,6755);near(fha.monthly,176.92);
const split=calculate({...s,credit:1000,sellerCredit:2000,earnest:4000},5);
near(split.cash,73000);near(split.credit,3000);near(split.cost,split.interest-3000);
near(calculate({...s,transaction:'refinance',refiLoan:320000,payoffs:320000,credit:1000,sellerCredit:2000,earnest:4000},5).cash,-1000);
near(calculate(s,5).credit,0);
let r=calculate(s,5);near(r.pi,2128.97);near(r.total,2678.97);near(r.balance,301221.09,.1);near(r.principal+r.balance,320000);near(r.cost,r.interest);assert.ok(calculate(s,7).cost>r.cost);
near(payment(120000,0,120),1000);r=calculate({...s,rate:0,term:10},15);near(r.balance,0);near(r.interest,0);assert.equal(r.months,120);
const f=(amount,category,timing,payer='Borrower')=>({name:'Test',amount,category,timing,payer,mode:'dollars'});
r=calculate({...s,credit:500,earnest:5000,mi:100,miMonths:24,fees:[f(2000,'Loan / third-party','At closing'),f(1000,'Loan / third-party','Financed'),f(500,'Loan / third-party','Already paid'),f(1800,'Prepaids','At closing'),f(1000,'Escrows','At closing'),f(750,'Loan / third-party','At closing','Seller')]},5);
near(r.loan,321000);near(r.cash,79300);near(r.mi,2400);near(r.upfront,3500);near(r.cost,3000+r.interest+2400);near(r.alreadyPaid,500);
r=calculate({...s,fees:[{...f(2,'Realtor fees','At closing'),mode:'percent'}]},5);near(r.upfront,8000);
console.log('Passed: sample P&I/PITI, 5/7-year amortization, zero rate, term cap, MI duration, financed/paid fees, third-party payer, credits, deposits, percentage fee.');
