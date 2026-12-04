const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const model=require('./dist/model.js'),apr=require('./dist/apr.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<.011,`${a} != ${b}`);
const base={name:'Base',program:'Conventional',transaction:'purchase',price:400000,down:20,rate:6,points:0,term:30,taxMode:'dollars',tax:4400,taxPercent:1.1,insurance:1800,flood:0,mi:0,miMonths:360,hoa:50,credit:1000,sellerCredit:2000,earnest:3000,fees:[]};
const normal=model.calculate(base,5);
for(const [plan,reductions] of Object.entries(model.buydownPlans))for(const payer of ['Seller','Lender','Borrower']){
 const s={...base,buydown:{plan,payer,cost:8000}},r=model.calculate(s,5);
 assert.equal(r.buydown.periods.length,reductions.length);
 near(r.loan,normal.loan);near(r.pi,normal.pi);near(r.balance,normal.balance);near(r.interest,normal.interest);near(r.total,normal.total);
 near(r.cash,normal.cash+(payer==='Borrower'?8000:0));
 near(r.buydown.estimatedCost,r.buydown.periods.reduce((a,p)=>a+p.subsidy*12,0));
 near(r.cost,normal.cost+(payer==='Borrower'?8000:0)-r.buydown.savings);
 assert.equal(r.fees.filter(f=>f.code==='temporary_buydown').length,1);
 const a=apr.calculate(s,r);assert.equal(a.error,'');
 if(payer!=='Borrower')near(a.apr,apr.calculate(base,normal).apr);
 else {near(a.charges,8000);near(a.apr,apr.solve(r.loan-8000,Array.from({length:360},(_,i)=>r.buydown.periods.find(p=>i>=p.start-1&&i<p.end)?.pi??r.pi)));}
 const refi={...s,transaction:'refinance',refiLoan:300000,payoffs:290000};
 near(model.calculate(refi,5).cash,model.calculate({...refi,buydown:undefined},5).cash+(payer==='Borrower'?8000:0));
 const copy=structuredClone(s);copy.buydown.cost=2;assert.equal(s.buydown.cost,8000);
 assert(model.validBuydown(JSON.parse(JSON.stringify(s)).buydown));
}
const s={...base,buydown:{plan:'2-1',payer:'Seller',cost:0}};
const r=model.calculate(s,1);near(r.buydown.savings,r.buydown.periods[0].subsidy*12);
near(r.buydown.periods[0].pi,1527.73);near(r.buydown.periods[1].pi,1717.83);near(r.buydown.estimatedCost,7098.72);
assert(model.calculate({...s,rate:1},5).buydown.error);
assert(model.calculate({...s,term:2},5).buydown.error);
assert.equal(model.calculate({...s,buydown:undefined},5).buydown,null);
for(const b of [{plan:'2-0',payer:'Seller',cost:1},{plan:'1-0',payer:'Other',cost:1},{plan:'1-0',payer:'Seller',cost:-1},{plan:'1-0',payer:'Seller',cost:NaN}])assert.equal(model.validBuydown(b),false);
// Exercise the real editor events and persisted state without a service connection.
const nodes={};function node(){return {value:'',innerHTML:'',textContent:'',hidden:false,style:{setProperty(){}},addEventListener(){},setAttribute(){},querySelectorAll(){return []},appendChild(){},before(){},insertAdjacentHTML(where,html){this.innerHTML+=html},focus(){},checkValidity(){return this.type!=='number'||this.value!==''&&Number(this.value)>=0},reportValidity(){},showModal(){},close(){}};}
const get=id=>nodes[id]??=node();const document={getElementById:get,createElement:()=>{const n=node();Object.defineProperty(n,'id',{set(id){nodes[id]=n;}});return n;},body:{appendChild(){}}};
const c={document,Intl,Date,structuredClone,console,location:{hash:''},localStorage:{getItem(){return null}},addEventListener(){},prompt:()=> 'Copy',alert(){}};c.window=c;vm.createContext(c);const run=s=>vm.runInContext(s,c);
for(const f of ['model.js','le-sections.js','templates.js','app.js','apr.js','buydown.js'])run(fs.readFileSync('dist/'+f,'utf8'));
get('buydownEnabled').onchange({target:{checked:true},stopPropagation(){}});
assert.equal(run('state.scenarios[0].buydown.plan'),'1-0');
get('buydownPlan').onchange({target:{value:'3-2-1'},stopPropagation(){}});
get('buydownPayer').onchange({target:{value:'Borrower'},stopPropagation(){}});
get('buydownCost').value='9000';get('buydownCost').oninput({target:get('buydownCost'),stopPropagation(){}});
assert.equal(run('state.scenarios[0].buydown.cost'),9000);assert(run('valid(state)'));
assert(get('comparison').innerHTML.includes('Year 4 onward'));
assert(get('printFees').innerHTML.includes('Temporary buydown (3-2-1)'));
assert(get('buydownPreview').innerHTML.includes('differs from the estimated subsidy'));
assert(!get('comparison').innerHTML.includes('differs from the estimated subsidy'));
assert(!get('printFees').innerHTML.includes('differs from the estimated subsidy'));
run('duplicate()');run('state.scenarios[1].buydown.cost=12');assert.equal(run('state.scenarios[0].buydown.cost'),9000);
get('buydownEnabled').onchange({target:{checked:false},stopPropagation(){}});assert.equal(run('state.scenarios[1].buydown'),undefined);
run("state.scenarios[1].name='Permanent buydown only';renderResults();");
const schedule=get('comparison').innerHTML.split('<section class="buydown-comparison">')[1];
assert(!schedule.includes('Permanent buydown only'));
assert(get('comparison').innerHTML.split('<section class="buydown-comparison">')[0].includes('Permanent buydown only'));
get('years').onchange({target:{value:'7',checkValidity:()=>true}});
assert.equal(run('state.years'),7);assert(get('comparison').innerHTML.includes('Total payments & loan cost over 7 years'));
assert(get('comparison').innerHTML.includes('Temporary buydown comparison — first 36 months'));
assert(!get('comparison').innerHTML.includes('No temporary buydown'));
assert(get('cards').innerHTML.includes('Permanent buydown only'));
assert(run('valid(state)'));run("state.scenarios[0].buydown.payer='Unknown'");assert.equal(run('valid(state)'),false);
console.log('Temporary buydown: all plans/payers, cash, subsidy schedule, APR, invalid inputs, editor, print, save and independent copies passed.');
