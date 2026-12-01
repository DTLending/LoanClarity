const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nodes={},get=id=>nodes[id]??={value:'',innerHTML:'',style:{setProperty(){}},addEventListener(){},querySelectorAll(){return []}};
const c={Intl,Date,structuredClone,console,document:{getElementById:get},location:{hash:''},localStorage:{getItem(){return null}},addEventListener(){}};c.window=c;vm.createContext(c);
for(const f of ['model.js','le-sections.js','templates.js','app.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
const run=s=>vm.runInContext(s,c);
run("state.scenarios=[{...structuredClone(defaults[0]),price:400000,fees:[],program:'Conventional'}];active=0;state.baseline=0");
for(const [down,hidden] of [[20,true],[20.01,true],[19.99,false],[5,false]]){
 run('state.scenarios[0].down='+down+';refresh()');assert.equal(nodes.pmiQuote.hidden,hidden);
}
for(const program of ['FHA','VA','USDA','Non-QM']){
 run('state.scenarios[0].program='+JSON.stringify(program)+';refresh()');assert.equal(nodes.pmiQuote.hidden,true);
}
run("state.scenarios[0].program='Conventional';state.scenarios[0].transaction='refinance';state.scenarios[0].refiLoan=320000;refresh()");
assert.equal(nodes.pmiQuote.hidden,true);
run("state.scenarios[0].refiLoan=320001;renderResults()");assert.equal(nodes.pmiQuote.hidden,false);
run("state.scenarios[0].price=0;renderResults()");assert.equal(nodes.pmiQuote.hidden,true);
assert.match(nodes.form.innerHTML,/href="https:\/\/enactmi.com\/rate-express\/" target="_blank" rel="noopener noreferrer"/);
console.log('PMI quote visibility and link tests passed');
run("state.scenarios[0].price=350000;state.scenarios[0].refiLoan=300000;state.scenarios[0].miMode='factor';state.scenarios[0].miFactor=.5;state.scenarios[0].miMonths=360;refresh()");
assert.equal(run('state.scenarios[0].mi'),125);
assert.match(nodes.pmiFactorSummary.textContent,/125.00/);
assert.match(nodes.form.innerHTML,/Annual MI factor/);
run("state.scenarios[0].refiLoan=360000;renderResults()");
assert.equal(run('state.scenarios[0].mi'),150);
assert.equal(run('loanModel.calculate(state.scenarios[0],1).mi'),1800);
run("state.scenarios[0].miMode='monthly';state.scenarios[0].mi=88;state.scenarios[0].refiLoan=400000;refresh()");
assert.equal(run('state.scenarios[0].mi'),88);
assert.equal(run('loanModel.calculate(state.scenarios[0],1).monthlyMi'),88);
run("state.scenarios[0].miMode='factor';state.scenarios[0].miFactor=0;refresh()");
assert.equal(run('state.scenarios[0].mi'),0);
run("state.scenarios[0].program='VA';refresh()");
assert.equal(run('state.scenarios[0].mi'),0);
run("state.scenarios[0].program='Conventional';state.scenarios[0].miMode='monthly';refresh();state.scenarios[0].mi=125;state.scenarios[0].refiLoan=300000;delete state.scenarios[0].miFactor");
run("captureScenarioInput({readOnly:false,matches:()=>true,checkValidity:()=>true,type:'select-one',value:'factor',dataset:{field:'miMode'}});refresh()");
assert.equal(run('state.scenarios[0].miFactor'),.5);
assert.equal(run('state.scenarios[0].mi'),125);
const model=require('./dist/model.js');
const scenario=JSON.parse(run('JSON.stringify(state.scenarios[0])'));
scenario.refiLoan=360000;
assert.equal(model.calculate(scenario,1).monthlyMi,150);
console.log('PMI factor, live recalculation, mode conversion, saved fields and government defaults passed');
// Copying a 90% scenario must not carry PMI into its 80% sibling.
for(const mode of ['monthly','factor']){
 run("state.scenarios=[{...structuredClone(defaults[0]),program:'Conventional',transaction:'purchase',price:400000,down:10,fees:[],mi:150,miFactor:.5,miMode:"+JSON.stringify(mode)+"}];active=0;state.baseline=0;refresh();state.scenarios.push(structuredClone(state.scenarios[0]));active=1;state.scenarios[1].down=20;refresh()");
 assert.equal(run('state.scenarios[0].mi'),150);
 assert.equal(run('state.scenarios[1].mi'),0);
 assert.equal(run('state.scenarios[1].miFactor'),0);
 assert.equal(nodes.pmiInputs.hidden,true);
 assert.equal(nodes.pmiDuration.hidden,true);
 assert.equal(nodes.pmiQuote.hidden,true);
 assert.equal(run('loanModel.calculate(state.scenarios[1],5).mi'),0);
 run('state.scenarios[1].down=19.99;renderResults()');
 assert.equal(nodes.pmiInputs.hidden,false);
 assert.equal(nodes.pmiDuration.hidden,false);
 assert.equal(run('state.scenarios[1].mi'),0); // Re-enter a fresh quote.
}
for(const [loan,expected] of [[319999,0],[320000,0],[320001,150]]){
 const saved={...scenario,price:400000,refiLoan:loan,miMode:'monthly',mi:150};
 assert.equal(model.calculate(saved,5).monthlyMi,expected);
}
const low={...scenario,price:400000,refiLoan:320000,miMode:'factor',miFactor:.5,mi:150};
assert.equal(model.calculate(low,5).monthlyMi,0);
assert.equal(model.calculate({...low,program:'FHA'},5).monthlyMi,150);
console.log('90-to-80 copy, exact threshold, refi, stale saved PMI and restored controls passed');
