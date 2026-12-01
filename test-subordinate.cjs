const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const model=require('./dist/model.js'),apr=require('./dist/apr.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<.011,`${a} != ${b}`);
const base={name:'Base',program:'Conventional',transaction:'purchase',price:400000,down:5,rate:6,points:0,term:30,taxMode:'dollars',tax:4400,taxPercent:1.1,insurance:1800,flood:0,mi:100,miMonths:360,hoa:50,credit:1000,sellerCredit:2000,earnest:3000,fees:[{name:'Underwriting fee',amount:1395,mode:'dollars',category:'Loan / third-party',payer:'Borrower',timing:'At closing'}]};
const original=model.calculate(base,5),mortgage={type:'mortgage',name:'DPA',amount:12000,repayment:'amortizing',rate:0,termMonths:120,notes:'Test conditions'};
for(const a of [mortgage,{...mortgage,rate:6},{type:'mortgage',name:'Deferred',amount:12000,repayment:'deferred',notes:'Due on sale'}, {type:'grant',name:'Grant',amount:12000,notes:''}]){
 const s={...base,subordinate:a},r=model.calculate(s,5);near(r.cash,original.cash-12000);near(r.total,original.total+r.assistance.monthly);near(r.loan,original.loan);near(r.pi,original.pi);near(r.points,original.points);near(apr.calculate(s,r).apr,apr.calculate(base,original).apr);
 if(a.type==='grant'||a.repayment==='deferred')assert.equal(r.assistance.monthly,0);
 const clone=JSON.parse(JSON.stringify(s));assert.equal(model.validSubordinate(clone.subordinate),true);near(model.calculate(clone,5).cash,r.cash);
}
assert.equal(model.subordinateSummary(mortgage).monthly,100);near(model.subordinateSummary({...mortgage,rate:6}).monthly,133.22);
for(const a of [{...mortgage,amount:-1},{...mortgage,amount:NaN},{...mortgage,rate:Infinity},{...mortgage,termMonths:0},{...mortgage,termMonths:1.5},{...mortgage,type:'invalid'},{...mortgage,notes:42}])assert.equal(model.validSubordinate(a),false);
const refi={...base,transaction:'refinance',refiLoan:300000,payoffs:305000};near(model.calculate({...refi,subordinate:mortgage},5).cash,model.calculate(refi,5).cash-12000);
assert.ok(model.calculate({...base,subordinate:{...mortgage,amount:100000}},5).cash<0,'excess assistance is exposed, not silently discarded');
// Exercise actual form actions, rendering, serialization and cloning with lightweight DOM nodes.
const nodes={};function node(){return {value:'',innerHTML:'',textContent:'',hidden:false,style:{setProperty(){}},addEventListener(){},setAttribute(){},querySelectorAll(){return []},appendChild(){},focus(){},showModal(){this.open=true;},close(){this.open=false;}};}
const get=id=>nodes[id]??=node();const document={getElementById:get,createElement:()=>{const n=node();Object.defineProperty(n,'id',{set(id){nodes[id]=n;}});return n;},body:{appendChild(){}}};
const c={document,Intl,Date,structuredClone,console,location:{hash:''},localStorage:{getItem(){return null}},addEventListener(){},prompt:()=> 'Copy'};c.window=c;vm.createContext(c);const run=s=>vm.runInContext(s,c);
for(const f of ['model.js','le-sections.js','templates.js','app.js','apr.js','subordinate.js'])run(fs.readFileSync('dist/'+f,'utf8'));
const submit=()=>get('subordinateForm').onsubmit({preventDefault(){}});
get('subordinateButton').onclick();get('subordinateType').value='mortgage';get('subordinateAmount').value='12000';get('subordinateRate').value='0';get('subordinateMonths').value='120';submit();
assert.equal(run('state.scenarios[active].subordinate.amount'),12000);assert.equal(run('valid(state)'),true);assert.ok(get('comparison').innerHTML.includes('Second mortgage payment / month'));assert.ok(get('printFees').innerHTML.includes('Less second mortgage funds'));assert.ok(get('printFees').innerHTML.includes('$12,000.00'));assert.ok(get('cards').innerHTML.includes('Second mortgage: '));
const comparison=get('comparison').innerHTML,totalPosition=comparison.indexOf('Total monthly housing payment');
assert(comparison.indexOf('Second mortgage payment / month')<totalPosition);
assert(comparison.indexOf('Less second mortgage funds')>totalPosition);
assert(comparison.indexOf('Less DPA grant funds')>totalPosition);
assert(comparison.indexOf('Estimated cash to close (after assistance & earnest money)')>totalPosition);
assert(comparison.indexOf('Assistance terms')>comparison.indexOf('Estimated cash to close (after assistance & earnest money)'));
assert(!comparison.includes('<td>Second mortgage funds</td>'));
assert(!comparison.includes('<td>DPA grant funds</td>'));
run('duplicate()');assert.equal(run('state.scenarios.length'),2);run('state.scenarios[active].subordinate.amount=15000');assert.equal(run('state.scenarios[0].subordinate.amount'),12000);
get('subordinateButton').onclick();get('subordinateType').value='grant';get('subordinateForm').onchange();assert.equal(get('subordinateRate').disabled,true);submit();assert.equal(run('state.scenarios[active].subordinate.type'),'grant');assert.equal(run('loanModel.calculate(state.scenarios[active],5).assistance.monthly'),0);
get('subordinateButton').onclick();get('subordinateType').value='mortgage';get('subordinateRepayment').value='deferred';get('subordinateNotes').value='<b>Due on sale</b>';submit();assert.equal(run('valid(state)'),true);assert.ok(get('printFees').innerHTML.includes('&lt;b&gt;Due on sale&lt;/b&gt;'));assert.ok(get('printFees').innerHTML.includes('Deferred second mortgage'));
get('subordinateButton').onclick();get('subordinateRemove').onclick();assert.equal(run('state.scenarios[active].subordinate'),undefined);assert.equal(run('loanModel.calculate(state.scenarios[active],5).assistance.funds'),0);
run('state.scenarios[0].subordinate.amount=-5');assert.equal(run('valid(state)'),false);
console.log('Passed: grants, amortizing/deferred seconds, 0% payment, APR isolation, purchase/refi cash, excess funds, input validation, dialog apply/edit/remove, saved data, independent copies and escaped print output.');
