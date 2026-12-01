const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let focused=false;const input={scrollIntoView(){},focus(){focused=true},select(){}};
const nodes={},get=id=>nodes[id]??={value:'',innerHTML:'',style:{setProperty(){}},addEventListener(){},querySelectorAll(){return []},querySelector(){return input}};
const c={Intl,Date,structuredClone,console,document:{getElementById:get},location:{hash:''},localStorage:{getItem(){return null}},addEventListener(){}};c.window=c;vm.createContext(c);const run=s=>vm.runInContext(s,c);
for(const f of ['model.js','le-sections.js','templates.js','app.js'])run(fs.readFileSync('dist/'+f,'utf8'));
run("state.scenarios[0].fees=structuredClone(allTemplates().find(t=>t.id==='builtin-mn-purchase').fees).filter(f=>!isDiscountPoints(f));state.scenarios.push(structuredClone(state.scenarios[0]));active=0;refresh()");
const template=run('JSON.stringify(allTemplates())'),other=run('JSON.stringify(state.scenarios[1])'),cash=run('loanModel.calculate(state.scenarios[0],5).cash'),count=run('state.scenarios[0].fees.length');
get('form').onclick({target:{closest:()=>({id:'addScenarioFee',dataset:{}})}});assert.equal(run('state.scenarios[0].fees.length'),count+1);assert(focused);
const field=(key,value,type)=>({dataset:{fee:String(count),key},value,type,readOnly:false,matches:()=>true,checkValidity:()=>true});
get('form').oninput({target:field('name','Admin Fee','text')});get('form').oninput({target:field('amount','250','number')});run('renderResults()');
assert.equal(run('state.scenarios[0].fees.at(-1).name'),'Admin Fee');assert.equal(run('loanModel.calculate(state.scenarios[0],5).cash'),cash+250);assert.equal(run('JSON.stringify(allTemplates())'),template);assert.equal(run('JSON.stringify(state.scenarios[1])'),other);assert(run('valid(JSON.parse(JSON.stringify(state)))'));assert(get('feeTables').innerHTML.includes('Admin Fee'));
// Existing scenario fees can be changed without updating the original preset.
get('form').oninput({target:{...field('amount','1495','number'),dataset:{fee:'0',key:'amount'}}});assert.equal(run('state.scenarios[0].fees[0].amount'),1495);assert.equal(run('JSON.stringify(allTemplates())'),template);
assert(get('form').innerHTML.includes('No new template is required'));console.log('Passed: add and edit scenario-only fees, focus new row, cash updates, save round trip, original template and other scenario unchanged.');
