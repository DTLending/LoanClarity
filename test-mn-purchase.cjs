const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nodes={},get=id=>nodes[id]??={value:'',innerHTML:'',style:{setProperty(){}},addEventListener(){},querySelectorAll(){return []}};
const c={Intl,Date,structuredClone,console,document:{getElementById:get},location:{hash:''},localStorage:{getItem(){return null}},addEventListener(){},prompt:()=> 'New name'};c.window=c;vm.createContext(c);
for(const f of ['model.js','le-sections.js','templates.js','app.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
const run=s=>vm.runInContext(s,c);

const t=run("allTemplates().find(t=>t.name==='MN Purchase')");
assert.equal(t.fees.length,22);
for(const template of run('allTemplates().filter(t=>t.builtin)')){
 assert.equal(template.fees.find(f=>['insurance_months','insurance_year'].includes(f.mode)).amount,12);
 assert.equal(template.fees.find(f=>f.mode==='tax_months').amount,3);
 assert.equal(template.fees.find(f=>f.mode==='days').amount,5);
 assert.equal(template.fees.find(f=>f.mode==='escrow_insurance').amount,2);
 assert.equal(template.fees.find(f=>f.mode==='escrow_tax').amount,3);
}
assert.equal(run("defaults[0].fees.find(f=>f.mode==='days').amount"),5);
assert.equal(run("defaults[0].fees.find(f=>f.mode==='escrow_insurance').amount"),2);
assert.equal(run("defaults[0].fees.find(f=>f.mode==='escrow_tax').amount"),3);
const aprUi=fs.readFileSync('dist/apr-ui.js','utf8');
assert(aprUi.includes('<tr class="apr-row emphasis"><td>Note rate</td>'));
assert(aprUi.includes('<tr class="apr-row"><td>Estimated APR</td>'));
const preserved=run("(()=>{const s={fees:[{...fee('Homeowners Ins',6,'Prepaids'),mode:'insurance_months'},{...fee('Real Estate Taxes',0,'Prepaids'),mode:'tax_months'},{...fee('Prepaid interest',9,'Prepaid interest'),mode:'days'}]};addPrepaidRows(s);return s;})()");
assert.deepEqual(Array.from(preserved.fees,f=>f.amount),[6,0,9]);
assert(run("validTemplateFees(allTemplates().find(t=>t.name==='MN Purchase').fees)"));
assert.equal(t.fees.filter(f=>f.mode==='dollars').reduce((n,f)=>n+f.amount,0),5821.95);
run("state.scenarios[0].fees=structuredClone(allTemplates().find(t=>t.name==='MN Purchase').fees).filter(f=>!isDiscountPoints(f));state.scenarios[0].points=1;state.scenarios[0].insurance=1200;state.scenarios[0].fees.find(f=>f.mode==='insurance_months').amount=3;refresh()");
assert(run("valid(state)"));
assert(nodes.form.innerHTML.includes('data-fee-units='));
const result=run("loanModel.calculate(state.scenarios[0],5)");
assert.equal(result.fees.find(f=>f.mode==='insurance_months').total,300);
assert.equal(result.fees.find(f=>f.mode==='percent').total,Math.round(run('state.scenarios[0].price')*.24)/100);
assert.equal(result.fees.filter(f=>f.name.startsWith('Discount points')).length,1);
console.log('MN Purchase: 22 rows, fixed total, months calculation, transfer formula, save validation and single points charge passed.');
for(const [mode,value] of [['days',15],['insurance_months',12],['tax_months',3],['escrow_insurance',2],['escrow_tax',4]]){
 const index=run('state.scenarios[0].fees.findIndex(f=>f.mode==='+JSON.stringify(mode)+')');
 nodes.form.oninput({target:{dataset:{feeUnits:String(index)},value:String(value),type:'number',readOnly:false,matches:()=>true,checkValidity:()=>true}});
 assert.equal(run('state.scenarios[0].fees['+index+'].amount'),value);
}
run('addPrepaidRows(state.scenarios[0])');
assert.equal(run("state.scenarios[0].fees.filter(f=>f.mode==='insurance_months'||f.mode==='insurance_year').length"),1);
assert.equal(run("state.scenarios[0].fees.find(f=>f.mode==='insurance_months').amount"),12);
assert(run('valid(state)'));
console.log('Direct days/months inputs and preserved insurance months on reload passed.');
