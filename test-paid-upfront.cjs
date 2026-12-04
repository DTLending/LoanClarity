const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const nodes={};function node(){return {value:'',innerHTML:'',textContent:'',hidden:false,style:{setProperty(){}},addEventListener(){},querySelectorAll(){return []},focus(){}};}
const get=id=>nodes[id]??=node();const c={document:{getElementById:get},Intl,Date,structuredClone,console,location:{hash:''},localStorage:{getItem(){return null}},addEventListener(){}};c.window=c;vm.createContext(c);const run=s=>vm.runInContext(s,c);
for(const f of ['model.js','le-sections.js','templates.js','app.js'])run(fs.readFileSync('dist/'+f,'utf8'));
run(`state.scenarios=[{...structuredClone(defaults[0]),transaction:'purchase',credit:1000,sellerCredit:2000,earnest:3000,fees:[{name:'Appraisal',amount:640,mode:'dollars',category:'Loan / third-party',payer:'Borrower',timing:'Already paid'},{name:'Processing',amount:1000,mode:'dollars',category:'Loan / third-party',payer:'Borrower',timing:'At closing'},{name:'Financed fee',amount:200,mode:'dollars',category:'Loan / third-party',payer:'Borrower',timing:'Financed'},{name:'Seller fee',amount:500,mode:'dollars',category:'Loan / third-party',payer:'Seller',timing:'Already paid'}]}];active=0;state.baseline=0;state.transaction='purchase';renderResults();`);
assert.equal(run('loanModel.calculate(state.scenarios[0],5).cash'),75000);
for(const id of ['comparison','feeTables','printFees']){
 const html=get(id).innerHTML;
 assert(html.includes('Less credit for fees already paid'));
 assert(html.indexOf('Less credit for fees already paid')<html.indexOf('Estimated cash to close'));
 assert(html.includes('$640.00'));
 assert(!html.includes('Already-paid borrower fees'));
}
assert(get('printFees').innerHTML.includes('$1,640.00'));
assert(get('printFees').innerHTML.includes('$75,000.00'));
run("state.scenarios[0].fees[0].timing='At closing';renderResults();");
assert.equal(run('loanModel.calculate(state.scenarios[0],5).cash'),75640);
run("state.scenarios[0].fees[0].timing='Already paid';state.transaction='refinance';Object.assign(state.scenarios[0],{transaction:'refinance',refiLoan:300000,payoffs:290000});renderResults();");
assert.equal(run('loanModel.calculate(state.scenarios[0],5).cash'),-10000);
assert.equal(run(`(()=>{const r=loanModel.calculate(state.scenarios[0],5),s=state.scenarios[0];return r.loan-allBorrowerCosts(r)+r.alreadyPaid-s.payoffs+s.credit;})()`),10000);
for(const id of ['comparison','printFees']){const html=get(id).innerHTML;assert(html.indexOf('Credit for fees already paid')<html.indexOf('Net cash back / cash required'));}
console.log('Paid upfront: purchase/refinance reconcile, $640 credited once, seller-paid and financed fees handled separately, client/print placement verified.');
