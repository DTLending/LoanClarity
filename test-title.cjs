const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {lenderTitlePremium:p,calculate}=require('./dist/model');
for(const [a,purchase,refi] of [[0,0,0],[1000,200,200],[150000,465,315],[150001,467.6,317.1],[250000,725,525],[250001,727.6,526.3],[300000,855,590],[300001,857.35,591.3],[400000,1090,720],[500000,1325,850],[500001,1327.1,851.1],[1000000,2375,1400]]){assert.equal(p(a,'purchase'),purchase);assert.equal(p(a,'refinance'),refi);}
assert(Number.isNaN(p(1000001,'purchase')));
const nodes={},get=id=>nodes[id]??={value:'',innerHTML:'',style:{setProperty(){}},addEventListener(){},querySelectorAll(){return []},focus(){},scrollIntoView(){}};
const c={Intl,Date,structuredClone,console,document:{getElementById:get},location:{hash:''},localStorage:{getItem(){return null}},addEventListener(){}};c.window=c;vm.createContext(c);
for(const f of ['model.js','le-sections.js','templates.js','app.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
const run=s=>vm.runInContext(s,c);
for(const transaction of ['purchase','refinance']){
 run(`state.transaction='${transaction}';state.scenarios[0].transaction='${transaction}';state.scenarios[0].price=500000;state.scenarios[0].down=20;state.scenarios[0].refiLoan=400000;state.scenarios[0].payoffs=300000;state.scenarios[0].fees=configureTitleFees([],state.transaction);refresh()`);
 const fees=run('state.scenarios[0].fees');assert.equal(fees[0].amount,transaction==='purchase'?375:195);assert.equal(fees[2].amount,transaction==='purchase'?775:600);
 assert(run('valid(state)'));assert(run('validTemplateFees(state.scenarios[0].fees)'));
 assert.equal(run("loanModel.calculate(state.scenarios[0],5).fees.find(f=>f.mode==='mn_title').total"),transaction==='purchase'?1090:720);
 assert(run('valid(JSON.parse(JSON.stringify(state)))'));
}
// Manual override is editable, included in totals, survives saving, and switches back to auto.
run("state.scenarios[0].fees[1].mode='dollars';state.scenarios[0].fees[1].amount=812.34;refresh()");
assert.equal(run('loanModel.calculate(state.scenarios[0],5).fees[2].total'),812.34);
assert(run('valid(JSON.parse(JSON.stringify(state)))'));
assert(nodes.form.innerHTML.includes('Automatic MN premium'));
run("state.scenarios[0].fees[1].mode='mn_title';state.scenarios[0].refiLoan=1000001;refresh()");
assert(nodes.form.innerHTML.includes('Quote needed'));assert(nodes.comparison.innerHTML.includes('Quote needed'));
// Legacy loaded rows retain dollar fees until the user explicitly chooses defaults.
assert.equal(run("loanModel.calculate({...state.scenarios[0],fees:[fee('Lender title insurance',555)]},5).fees[1].total"),555);
console.log('Title: tier boundaries, rounding, minimums, purchase/refi defaults, totals, manual override, serialization and >$1m quote handling passed.');
