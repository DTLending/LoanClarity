const leSections={A:'Origination Charges',B:'Services You Cannot Shop For',C:'Services You Can Shop For',E:'Taxes and Other Government Fees',F:'Prepaids',G:'Initial Escrow Payment at Closing',H:'Other'};
function leSection(f){
if(/owner(?:[’']?s)?\b.*title|owner.*policy/i.test(f.name))return 'H';
if(Object.hasOwn(leSections,f.leSection))return f.leSection;
if(f.category==='Escrows')return 'G';
if(['Prepaid interest','Prepaids'].includes(f.category))return 'F';
if(f.category==='Government fees')return 'E';
if(f.category==='Realtor fees'||/owner[’']?s.*title|owner.*policy/i.test(f.name))return 'H';
if(/processing/i.test(f.name))return 'B';
if(/discount points|origination|underwriting|application fee|rate.lock/i.test(f.name))return 'A';
if(/title|settlement|survey/i.test(f.name))return 'C';
return 'B';
}
function leSelect(f,i){return '<select aria-label="LE section" data-fee="'+i+'" data-key="leSection">'+Object.entries(leSections).map(([key,label])=>'<option value="'+key+'" '+(leSection(f)===key?'selected':'')+'>'+key+'. '+label+'</option>').join('')+'</select>';}
// Client-facing group names. Comparisons are not Loan Estimates, so borrowers never see the
// Loan Estimate's lettered section headings (Reg Z comment 19(e)(2)(ii)-1); the letters stay on the LO's editing screen only.
const clientSectionLabels={A:'Lender fees',B:'Required services from providers the lender chooses',C:'Title, settlement and other services',E:'Taxes and recording fees',F:'Prepaid items',G:'Escrow deposit',H:'Other costs'};
function groupClientSections(fees,columns,row,pointsHtml=''){return groupLE(fees,columns,row,pointsHtml,true);}
function groupLE(fees,columns,row,pointsHtml='',client=false){
return Object.entries(leSections).map(([key,label])=>{
const items=fees.map((f,i)=>({f,i})).filter(x=>leSection(x.f)===key);
if(!items.length&&!(key==='A'&&pointsHtml))return '';
return '<tr class="le-section"><th colspan="'+columns+'">'+(client?clientSectionLabels[key]:key+'. '+label)+'</th></tr>'+(key==='A'?pointsHtml:'')+items.map(x=>row(x.f,x.i)).join('');
}).join('');
}
