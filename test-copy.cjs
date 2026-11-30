const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nodes={},get=id=>nodes[id]??={value:'',innerHTML:'',style:{setProperty(){}},addEventListener(){},querySelectorAll(){return []}};
const c={Intl,Date,structuredClone,console,document:{getElementById:get},location:{hash:''},localStorage:{getItem(){return null}},addEventListener(){},prompt:()=> 'New name'};c.window=c;vm.createContext(c);
for(const f of ['model.js','le-sections.js','templates.js','app.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
const run=s=>vm.runInContext(s,c);
const input=(key,value)=>({dataset:{field:key},value:String(value),type:'number',readOnly:false,matches:()=>true,checkValidity:()=>true});
// A points edit must be stored before a blur/change event occurs.
nodes.form.oninput({target:input('points',1.375)});
assert.equal(run('state.scenarios[0].points'),1.375);
// Duplication also captures pending DOM edits and clones every field and fee.
nodes.form.querySelectorAll=()=>[input('points',2.125),input('rate',6.375)];
run('duplicate()');
assert.equal(run('state.scenarios[1].points'),2.125);
assert.equal(run('state.scenarios[1].rate'),6.375);
assert(run('JSON.stringify({...state.scenarios[0],name:"New name"})===JSON.stringify(state.scenarios[1])'));
run('state.scenarios[1].fees[0].amount=999');
assert.notEqual(run('state.scenarios[0].fees[0].amount'),999);
// Copy into an existing option preserves source values, including zero points.
nodes.form.querySelectorAll=()=>[];get('copySource').value='0';
run('state.scenarios[0].points=0;copyIntoCurrent()');
assert.equal(run('state.scenarios[1].points'),0);
assert(run('JSON.stringify({...state.scenarios[0],name:"New name"})===JSON.stringify(state.scenarios[1])'));
// Copying must keep the destination name and must never prompt for a name.
c.prompt=()=>{throw Error('Copy must not prompt');};
run('state.scenarios[1].name="Lower rate option";state.scenarios[0].points=3;copyIntoCurrent()');
assert.equal(run('state.scenarios[1].points'),3);
assert.equal(run('state.scenarios[1].name'),'Lower rate option');
assert(run('JSON.stringify({...state.scenarios[0],name:"Lower rate option"})===JSON.stringify(state.scenarios[1])'));
// Adding a new option still asks for its name; cancelling leaves the count alone.
c.prompt=()=>null;run('duplicate()');
assert.equal(run('state.scenarios.length'),2);
console.log('Passed: full copy including points, destination name retained without prompting, add naming and cancel, independent fees.');
// Purchase summary totals include points once (already included in upfront),
// exclude monthly payments, and remain distinct from settlement cash to close.
run('state.transaction="purchase";state.scenarios.forEach(s=>{s.transaction="purchase";s.credit=500;s.earnest=1000});renderResults()');
const totalCells=run('state.scenarios.map(s=>{const r=loanModel.calculate(s,state.years);return "<td>"+displayAmount(r.down+r.closingFees+r.alreadyPaid+r.financed-s.credit)+"</td>"}).join("")');
assert(nodes.comparison.innerHTML.includes('<tr class="emphasis"><td>Total cost</td>'+totalCells+'</tr>'));
assert(nodes.comparison.innerHTML.indexOf('Total cost')>nodes.comparison.innerHTML.indexOf('Closing costs & prepaids, net of credits'));
// A seller credit larger than loan fees alone, but within total costs including prepaids and escrows, must not warn.
run('state.scenarios.forEach(s=>{s.points=0;s.earnest=0;s.fees=[fee("Underwriting",1000),{...fee("Homeowners Ins",12,"Prepaids"),mode:"insurance_year"},{...fee("Homeowners Ins",2,"Escrows"),mode:"escrow_insurance"}];s.insurance=3000;s.credit=1500});renderResults()');
assert(!nodes.cards.innerHTML.includes('Review credits and cash to close'));
run('state.scenarios.forEach(s=>{s.credit=5000});renderResults()');
assert(nodes.cards.innerHTML.includes('Review credits and cash to close'));
console.log('Passed: credit warning counts prepaids and escrows; warns only when credit exceeds all borrower costs.');
run('state.transaction="refinance";renderResults()');
assert(!nodes.comparison.innerHTML.includes('<td>Total cost</td>'));
console.log('Passed: highlighted purchase Total cost row, points counted once, credits included, refinance unchanged.');
assert.equal(run('leSection({name:"Owner’s title insurance",leSection:"C"})'),'H');
assert.equal(run('leSection({name:"Lenders Title Ins",leSection:"C"})'),'C');
assert.equal(run('feeUnitsLabel({mode:"insurance_year",amount:12})'),'12 months');
assert.equal(run('feeUnitsLabel({mode:"tax_months",amount:0})'),'0 months');
assert.equal(run('feeUnitsLabel({mode:"days",amount:1})'),'1 day');
assert.equal(run('feeUnitsLabel({mode:"dollars",amount:100})'),'');
run('state.scenarios.forEach((s,i)=>{s.fees=[{...fee("Owner’s title insurance",500),leSection:"C"},fee("Realtor admin fee",799,"Realtor fees"),{...fee("Real Estate Taxes",i+2,"Prepaids"),mode:"tax_months"},{...fee("Homeowners Ins",i+4,"Escrows"),mode:"escrow_insurance"},{...fee("Interest adjustment",i+10,"Prepaid interest"),mode:"days"}]});renderResults()');
for(const units of ['2 months','3 months','4 months','5 months','10 days','11 days']){
 assert(nodes.feeTables.innerHTML.includes('('+units+')'));
 assert(nodes.printFees.innerHTML.includes('('+units+')'));
}
assert(nodes.printFees.innerHTML.indexOf('Owner’s title insurance')>nodes.printFees.innerHTML.indexOf('H. Other'));
assert(!nodes.printFees.innerHTML.includes('C. Services You Can Shop For'));
console.log('Passed: owner title grouped in Other; per-scenario month/day counts in client and print views.');
for(const count of [1,2,3,4]){
 run('state.scenarios=Array.from({length:'+count+'},(_,i)=>({...structuredClone(state.scenarios[0]),name:"Scenario "+(i+1)}));active=0;state.baseline=0;renderResults()');
 assert.equal((nodes.feeTables.innerHTML.match(/<table>/g)||[]).length,1);
 assert(!nodes.feeTables.innerHTML.includes('class="feeReport"'));
 for(let i=1;i<=count;i++)assert(nodes.feeTables.innerHTML.includes('<th>Scenario '+i+'</th>'));
 assert(nodes.feeTables.innerHTML.includes('Net cash back / cash required'));
}
console.log('Passed: one shared fee table with 1–4 scenario columns and cash totals.');
