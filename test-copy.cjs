const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nodes={},get=id=>nodes[id]??={value:'',innerHTML:'',style:{setProperty(){}},addEventListener(){},querySelectorAll(){return []}};
const c={Intl,Date,structuredClone,console,document:{getElementById:get},location:{hash:''},localStorage:{getItem(){return null}},addEventListener(){},prompt:()=> 'New name'};c.window=c;vm.createContext(c);
for(const f of ['model.js','le-sections.js','templates.js','app.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
const run=s=>vm.runInContext(s,c);
run('state.scenarios[0].program="VA";state.scenarios[0].down=0;refresh()');
assert.equal(run('state.scenarios[0].mi'),0);assert.equal(run('loanModel.calculate(state.scenarios[0],5).loan'),408600);
assert.equal(run('loanModel.calculate(state.scenarios[0],5).pi'),run('loanModel.payment(408600,7/1200,360)'));
run('refresh();refresh()');assert.equal(run('state.scenarios[0].fees.filter(f=>f.code==="va_funding_auto").length'),1);
run('state.scenarios[0].vaExempt=true;refresh()');assert.equal(run('loanModel.calculate(state.scenarios[0],5).loan'),400000);
run('state.scenarios[0].vaExempt=false;state.scenarios[0].fees.find(f=>f.code==="va_funding_auto").timing="At closing";refresh()');assert.equal(run('loanModel.calculate(state.scenarios[0],5).loan'),400000);
run('state.scenarios[0].program="FHA";refresh()');assert.equal(run('state.scenarios[0].fees.filter(f=>f.code==="va_funding_auto").length'),0);
run('state.scenarios[0].program="FHA";state.scenarios[0].down=3.5;refresh()');
assert.equal(run('state.scenarios[0].mi'),176.92);
assert.equal(run('loanModel.calculate(state.scenarios[0],5).loan'),392755);
assert.equal(run('loanModel.calculate(state.scenarios[0],5).pi'),run('loanModel.payment(392755,7/1200,360)'));
run('refresh();refresh()');assert.equal(run('state.scenarios[0].fees.filter(f=>f.code==="fha_ufmip_auto").length'),1);
run('state.scenarios[0].fees.find(f=>f.code==="fha_ufmip_auto").timing="At closing";refresh()');assert.equal(run('loanModel.calculate(state.scenarios[0],5).loan'),386000);
run('state.scenarios[0].fhaAuto=false;state.scenarios[0].mi=123;refresh()');assert.equal(run('state.scenarios[0].mi'),123);
run('state.scenarios[0].program="Conventional";refresh()');assert.equal(run('state.scenarios[0].fees.filter(f=>f.code==="fha_ufmip_auto").length'),0);
run('state.scenarios[0].down=20;delete state.scenarios[0].fhaAuto;refresh()');
// Loan types are a per-scenario dropdown; legacy labels remain intact.
for(const type of ['Conv','FHA','VA','USDA','Non-QM'])assert(run('loanTypeInput(state.scenarios[0])').includes('>'+type+'</option>'));
assert(run('loanTypeInput({program:"Custom old label"})').includes('Custom old label (saved label)'));
nodes.form.oninput({target:{dataset:{field:'program'},value:'FHA',type:'select-one',readOnly:false,matches:()=>true,checkValidity:()=>true}});
assert.equal(run('state.scenarios[0].program'),'FHA');
assert(run('scenarioFields({transaction:"refinance"}).findIndex(f=>f[0]==="refiLoan")<scenarioFields({transaction:"refinance"}).findIndex(f=>f[0]==="program")'));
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
const totalCells=run('state.scenarios.map(s=>{const r=loanModel.calculate(s,state.years);return "<td>"+displayAmount(r.down+allBorrowerCosts(r)-s.credit)+"</td>"}).join("")');
assert(nodes.comparison.innerHTML.includes('<tr class="emphasis"><td>Total cost</td>'+totalCells+'</tr>'));
assert(nodes.comparison.innerHTML.indexOf('Total cost')>nodes.comparison.innerHTML.indexOf('Upfront costs (including discount points)'));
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
run('state.scenarios=[structuredClone(defaults[0])];active=0;state.transaction="purchase";state.scenarios[0].rate=5;state.scenarios[0].term=15;state.scenarios[0].points=1.25;state.scenarios[0].fees[0].amount=876;refresh()');
c.prompt=()=>null;run('copyClosingCostsToNew()');assert.equal(run('state.scenarios.length'),1);
c.prompt=()=> 'Costs only';run('copyClosingCostsToNew()');
assert.equal(run('state.scenarios.length'),2);assert.equal(run('active'),1);
assert.equal(run('state.scenarios[1].name'),'Costs only');
assert.equal(run('state.scenarios[1].rate'),run('defaults[0].rate'));
assert.equal(run('state.scenarios[1].term'),run('defaults[0].term'));
assert.equal(run('state.scenarios[1].points'),1.25);
assert.equal(run('state.scenarios[1].fees[0].amount'),876);
run('state.scenarios[1].fees[0].amount=123');assert.equal(run('state.scenarios[0].fees[0].amount'),876);
run('copyClosingCostsToNew();copyClosingCostsToNew();copyClosingCostsToNew()');assert.equal(run('state.scenarios.length'),4);
console.log('Passed: costs-only new scenario, default loan inputs, points, independent fees, cancel and four-scenario limit.');
// Gross costs and credits must reconcile without subtracting credits twice.
run('state.transaction="purchase";state.scenarios.forEach(s=>{s.transaction="purchase";s.credit=750;s.sellerCredit=1250});renderResults()');
for(const [label,expr] of [['Upfront costs (including discount points, prepaids & escrows)','allBorrowerCosts(r)'],['Less lender credits','s.credit'],['Less seller credits','s.sellerCredit']]){
 const cells=run(`state.scenarios.map(s=>{const r=loanModel.calculate(s,state.years);return '<td>'+displayAmount(${expr})+'</td>'}).join('')`);
 assert(nodes.comparison.innerHTML.includes('<td>'+label+'</td>'+cells));
}
assert(!nodes.comparison.innerHTML.includes('Upfront costs, net of credits'));
const netCells=run("state.scenarios.map(s=>{const r=loanModel.calculate(s,state.years);return '<td>'+displayAmount(r.down+allBorrowerCosts(r)-2000)+'</td>'}).join('')");
assert(nodes.comparison.innerHTML.includes('<td>Total cost</td>'+netCells));
console.log('Passed: gross upfront costs and separate lender/seller credits reconcile to the unchanged total.');

// Credits may cover prepaids and escrow deposits as well as fees.
run('state.scenarios.forEach(s=>{s.subordinate=null;s.credit=0;s.sellerCredit=3000;s.fees=[fee("Appraisal",1000),fee("Prepaid insurance",2000,"Prepaids"),fee("Tax escrow",2000,"Escrows")];s.points=0});renderResults()');
assert(!nodes.cards.innerHTML.includes('class="warning"'));
run('state.scenarios.forEach(s=>s.sellerCredit=6000);renderResults()');
assert(nodes.cards.innerHTML.includes('class="warning"'));
console.log('Passed: seller credits include prepaids and escrows in warning threshold.');
