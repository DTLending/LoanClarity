const assert=require('node:assert/strict');
const model=require('./dist/model.js'),apr=require('./dist/apr.js');
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const s={price:400000,down:20,rate:7,term:30,tax:4400,taxMode:'dollars',insurance:1800,flood:0,mi:0,miMonths:360,hoa:0,credit:0,earnest:0,fees:[]};
const run=s=>apr.calculate(s,model.calculate(s,5));
const fee=(name,amount,timing='At closing',payer='Borrower')=>({name,amount,mode:'dollars',category:'Loan / third-party',timing,payer});
near(run(s).apr,7);near(run({...s,rate:0}).apr,0);
const a=run({...s,points:1});assert(a.apr>7);near(a.amount,316800);
const funded=run({...s,fees:[fee('Origination fee',2000,'Financed')]});near(funded.amount,320000);assert(funded.apr>7);
near(run({...s,fees:[fee('Title Services',775),fee('Appraisal',640),fee('Credit report',133),fee('Flood cert',8)]}).apr,7);
near(run({...s,fees:[fee('Underwriting',1395,'At closing','Seller')]}).apr,7);
assert(run({...s,fees:[fee('Processing',995,'Already paid')]}).apr>7);
assert(run({...s,mi:150,miMonths:120}).apr>7);assert(run({...s,mi:150,miMonths:360}).apr>run({...s,mi:150,miMonths:120}).apr);
assert.equal(run({...s,fees:[fee('Custom charge',20)]}).apr,null);
near(run({...s,fees:[{...fee('Custom charge',20),aprTreatment:'exclude'}]}).apr,7);
near(run({...s,points:1,credit:3200,aprFinanceCredit:3200}).apr,7);
assert.equal(run({...s,points:1,aprFinanceCredit:1}).apr,null);
near(run({...s,points:1,credit:3200}).apr,a.apr); // General credits not blindly netted.
assert.equal(run({...s,points:100}).apr,null);
assert.equal(run({...s,aprFirstMonths:0,aprFirstDays:0}).apr,null);
assert.equal(run({...s,aprFirstDays:30}).apr,null);
assert.equal(run({...s,mi:NaN}).apr,null);
// Independent present-value fixture: 12 x $1000, 1 month + 15 days, 1% monthly.
let amount=0;for(let k=1;k<=12;k++)amount+=1000/(1.005*Math.pow(1.01,k));
near(apr.solve(amount,Array(12).fill(1000),1,.5),12);
// Annualized nominal rate, not effective annual yield.
near(apr.solve(1000/1.01,[1000]),12);
for(const name of ['Tax service','MERS registration','Life-of-loan flood monitoring','VA funding fee'])assert.equal(apr.treatment(fee(name,20)),'include');
assert.equal(apr.treatment(fee('Flood determination',20)),'exclude');
console.log('Passed APR: zero/no-fee, points, financed/already-paid fees, exclusions, payer, MI duration, credit allocation, unknowns, invalid inputs and fractional-period fixture.');
