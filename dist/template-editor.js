let templateDraft=null,templateDraftId=null,templateSourceId=null,templateDeletePending=null,templateDirty=false,templateEditorMessage='';
const templateModes={mn_title:'Automatic MN lender premium',dollars:'Dollar amount',percent:'% of purchase price',loan_percent:'% of total loan amount',days:'Prepaid interest days',insurance_months:'Prepaid homeowners insurance months',tax_months:'Prepaid property tax months',escrow_insurance:'Insurance escrow months',escrow_tax:'Property tax escrow months'};
function templateDiscardOK(){return !templateDirty||window.confirm('Discard the unsaved changes to this template?');}
function draftFrom(source){
templateDraft={name:source?.name||'',fees:normalizeTemplatePoints(structuredClone(source?source.fees:[]))};
// Legacy annual premiums remain 12 months, but the draft is editable before saving.
for(const f of templateDraft.fees)if(f.mode==='insurance_year')f.mode='insurance_months';
templateSourceId=source?.id||null;templateDeletePending=null;
templateDraftId=source&&!source.builtin?source.id:null;templateDirty=false;
templateEditorMessage=source?.id?'Loaded “'+source.name+'”. '+(source.builtin?'Built-in template: apply it, save an edited copy under a new name, or delete it from this browser’s list. Deleted built-ins can be restored.':'You can edit or delete this saved template.'):'';
renderTemplateEditor();
}
function openTemplateEditor(id){
const dialog=$('templateEditor');
if(!dialog.open){draftFrom(allTemplates().find(t=>t.id===id)||allTemplates()[0]);dialog.showModal();}
}
function closeTemplateEditor(){if(templateDiscardOK()){$('templateEditor').close();if(typeof refreshSetupTemplates==='function')refreshSetupTemplates();}}
function templateEditorNotice(message){templateEditorMessage=message;$('teStatus').textContent=message;}
function editorFeeValue(f){
if(f.mode==='mn_title')return 'Calculated from total loan amount using the purchase or refinance schedule. Above $1 million: enter a quoted dollar amount.';
if(f.mode==='insurance_year')return '12 months × scenario’s monthly insurance';
if(f.mode==='loan_per_thousand')return '$'+f.amount+' per $1,000 of loan amount';
if(f.mode==='days')return 'Loan amount × annual rate ÷ 365 × days';
if(f.mode==='tax_months'||f.mode==='escrow_tax')return 'Scenario’s monthly property taxes × months';
if(['escrow_insurance','insurance_months'].includes(f.mode))return 'Scenario’s monthly homeowners insurance × months';
if(f.mode==='loan_percent')return isDiscountPoints(f)?'Updates the scenario’s discount points; counted once using the total loan amount.':'Calculated from the scenario’s total loan amount';
if(f.mode==='percent')return 'Calculated from the scenario’s purchase price';
return '';
}
function renderTemplateEditor(){
const d=templateDraft;
$('teNew').hidden=hiddenBuiltinTemplates.includes('builtin-mn');
$('teList').innerHTML=allTemplates().map(t=>'<button type="button" aria-pressed="'+(t.id===templateSourceId)+'" class="te-list-item '+(t.id===templateSourceId?'active':'')+'" data-open-template="'+esc(t.id)+'"><strong>'+esc(t.name)+'</strong><small>'+(t.builtin?'Built-in':'Saved template')+' · '+t.fees.length+' fee items</small></button>').join('');
const target=$('teApplyTarget').value;$('teApplyTarget').innerHTML='<option value="all">All scenarios</option>'+state.scenarios.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+'</option>').join('');$('teApplyTarget').value=target==='all'||state.scenarios[Number(target)]&&target!==''?target:String(active);
if(hiddenBuiltinTemplates.length)$('teList').insertAdjacentHTML('beforeend','<button type="button" id="teRestoreBuiltins">Restore deleted built-in templates</button>');
if(!allTemplates().length)$('teList').insertAdjacentHTML('afterbegin','<p>No templates in your list. Create a blank template or restore the built-ins.</p>');
$('teApplyPanel').hidden=Boolean($('comparisonSetup')?.open);$('teApply').textContent=templateDirty||!templateSourceId?'Save & apply template':'Apply template';
$('teWorkspace').innerHTML='<div class="te-name"><label>Template name<input id="teName" maxlength="80" placeholder="e.g., Ancona — Conventional purchase" value="'+esc(d.name)+'"></label><span>'+d.fees.length+' fee items</span></div><p class="hint">Enter dollar fees below. Insurance, taxes and interest use each scenario’s inputs when you apply the template. Discount points use the total loan amount and update the scenario’s points field when applied.</p>'+
Object.entries(leSections).map(([section,title])=>{
const rows=d.fees.map((f,i)=>({f,i})).filter(x=>leSection(x.f)===section);
return '<section class="te-section"><div class="te-section-head"><h3><span>'+section+'</span> '+title+'</h3><button data-add-section="'+section+'">+ Add fee</button></div>'+
(rows.length?rows.map(({f,i})=>{
const calc=['days','insurance_year','insurance_months','tax_months','escrow_insurance','escrow_tax'].includes(f.mode),fixed=f.code&&!calc,label=f.mode==='days'?'Days':calc?'Months':['percent','loan_percent'].includes(f.mode)?'Percent':'Amount ($)';
return '<article class="te-fee"><div class="te-fee-main"><label>Fee name<input data-te-index="'+i+'" data-te-key="name" maxlength="250" value="'+esc(f.name)+'"></label><label>'+label+'<input type="number" required min="0" max="'+(f.mode==='days'?365:calc?60:1e8)+'" step="'+(calc?1:'.01')+'" '+(fixed?'readonly':'')+' data-te-index="'+i+'" data-te-key="amount" value="'+f.amount+'"></label><label>Calculate as<select data-te-index="'+i+'" data-te-key="mode" '+(f.code||isDiscountPoints(f)?'disabled':'')+'>'+(f.mode==='loan_per_thousand'?'<option value="loan_per_thousand">$ per $1,000 loan</option>':Object.entries(templateModes).map(([k,v])=>'<option value="'+k+'" '+(f.mode===k?'selected':'')+'>'+v+'</option>').join(''))+'</select></label><button class="te-remove" data-delete-fee="'+i+'" aria-label="Remove '+esc(f.name)+'">Remove</button></div>'+
(editorFeeValue(f)?'<p class="te-formula">'+esc(editorFeeValue(f))+'</p>':'')+
'<details class="te-advanced"><summary>More options · '+esc(f.payer)+' · '+esc(f.timing)+'</summary><div class="te-advanced-fields"><label>LE section<select data-te-index="'+i+'" data-te-key="leSection">'+Object.entries(leSections).map(([k,v])=>'<option value="'+k+'" '+(leSection(f)===k?'selected':'')+'>'+k+'. '+v+'</option>').join('')+'</select></label><label>Cost type<select data-te-index="'+i+'" data-te-key="category">'+options(['insurance_year','insurance_months','tax_months'].includes(f.mode)?['Prepaids']:['escrow_insurance','escrow_tax'].includes(f.mode)?['Escrows']:f.mode==='days'?['Prepaid interest']:['Loan / third-party','Government fees','Realtor fees','Upfront mortgage insurance','Prepaid interest','Prepaids','Escrows'],f.category)+'</select></label><label>Paid by<select data-te-index="'+i+'" data-te-key="payer">'+options(['Borrower','Seller','Lender'],f.payer)+'</select></label><label>When paid<select data-te-index="'+i+'" data-te-key="timing">'+options(['mn_title','days','loan_per_thousand','loan_percent'].includes(f.mode)?['At closing','Already paid']:['At closing','Already paid','Financed'],f.timing)+'</select></label></div></details></article>';
}).join(''):'<p class="te-empty">'+(section==='A'?'Discount points are entered separately in each scenario.':'No fees in this section. Add only what you need.')+'</p>')+'</section>';
}).join('');
$('teWorkspace').insertAdjacentHTML('afterbegin','<p class="template-selection-notice" role="status">'+esc(templateSourceId?'Selected: '+d.name+(templateDraftId?' — saved template':' — built-in; save edits under a new name'):'New template — enter a name to save')+'</p>');
$('teSave').textContent=templateDraftId?'Save changes':templateSourceId?'Save as new template':'Save template';
$('teDelete').disabled=!templateSourceId;
$('teStatus').textContent=templateEditorMessage||templateStorageNotice;
if(templateDeletePending)$('teStatus').innerHTML='Delete “'+esc(d.name)+'” from your template list? Existing comparisons keep their fees. <button type="button" id="teConfirmDelete">Yes, delete template</button> <button type="button" id="teCancelDelete">Cancel</button>';
}
function saveTemplateDraft(){
const bad=[...$('teWorkspace').querySelectorAll('input')].find(el=>!el.checkValidity());if(bad){bad.reportValidity();return false;}
templateDraft.name=$('teName').value.trim();
if(!templateDraft.name){templateEditorNotice('Give this template a name before saving.');$('teName').focus();return false;}
if(allTemplates().some(t=>t.id!==templateDraftId&&t.name.toLowerCase()===templateDraft.name.toLowerCase())){templateEditorNotice('That template name already exists. Choose another name.');return false;}
normalizeTemplatePoints(templateDraft.fees);if(templateDraft.fees.filter(isDiscountPoints).length>1||templateDraft.fees.some(f=>isDiscountPoints(f)&&f.amount>10)){templateEditorNotice('Use one discount-points line with a percentage from 0 to 10.');return false;}
if(!validTemplateFees(templateDraft.fees)||templateDraft.fees.some(f=>!f.name.trim())){templateEditorNotice('Review the fee names and amounts before saving.');return false;}
if(!templateDraftId&&userTemplates.length>=100){templateEditorNotice('Delete an unused template before adding another (maximum 100).');return false;}
const saved={id:templateDraftId||'custom-'+crypto.randomUUID(),name:templateDraft.name,fees:structuredClone(templateDraft.fees)};
const index=userTemplates.findIndex(t=>t.id===saved.id);if(index<0)userTemplates.push(saved);else userTemplates[index]=saved;
templateDraftId=saved.id;templateSourceId=saved.id;templateSelection=saved.id;persistTemplates();templateDirty=false;
templateEditorMessage=templateStorageNotice||'Saved to your template list. Choose a scenario below and click Apply template.';
refresh();renderTemplateEditor();return true;
}
function changeTemplateMode(f,mode){
f.mode=mode;if(['mn_title','loan_percent'].includes(mode)&&f.timing==='Financed')f.timing='At closing';
if(mode==='insurance_year'){f.mode='insurance_months';f.amount=12;f.category='Prepaids';f.leSection='F';}
else if(['tax_months','insurance_months'].includes(mode)){f.amount=0;f.category='Prepaids';f.leSection='F';}
else if(mode==='escrow_insurance'||mode==='escrow_tax'){f.amount=mode==='escrow_insurance'?2:0;f.category='Escrows';f.leSection='G';}
else if(mode==='days'){f.amount=0;f.category='Prepaid interest';f.leSection='F';if(f.timing==='Financed')f.timing='At closing';}
else f.amount=0;
}
function initTemplateEditor(){
$('manageTemplates').onclick=()=>openTemplateEditor(templateSelection);
$('templateEditor').addEventListener('cancel',e=>{e.preventDefault();closeTemplateEditor();});
$('templateEditor').addEventListener('input',e=>{
const t=e.target;if(t.id==='teName'){templateDraft.name=t.value;templateDirty=true;}
else if(t.dataset.teIndex!==undefined&&['name','amount'].includes(t.dataset.teKey)){const f=templateDraft.fees[Number(t.dataset.teIndex)];if(t.dataset.teKey==='amount'&&f.mode==='insurance_year')f.mode='insurance_months';f[t.dataset.teKey]=t.dataset.teKey==='amount'?Number(t.value):t.value;templateDirty=true;}
});
$('templateEditor').addEventListener('change',e=>{
const t=e.target;if(t.dataset.teIndex!==undefined&&t.dataset.teKey==='name'&&isDiscountPoints(templateDraft.fees[Number(t.dataset.teIndex)])){normalizeTemplatePoints(templateDraft.fees);renderTemplateEditor();return;}if(t.tagName!=='SELECT'||t.dataset.teIndex===undefined)return;
const f=templateDraft.fees[Number(t.dataset.teIndex)];if(t.dataset.teKey==='mode')changeTemplateMode(f,t.value);else f[t.dataset.teKey]=t.value;
templateDirty=true;renderTemplateEditor();
});
$('templateEditor').addEventListener('click',e=>{
const t=e.target.closest('button');if(!t)return;
if(t.id==='teApply'){applyManagedTemplate();return;}
if(t.dataset.templateStarter){if(templateDiscardOK())draftFrom(allTemplates()[0]);return;}
if(t.id==='teClose'){closeTemplateEditor();return;}
if(t.dataset.openTemplate){if(templateDiscardOK()){const selected=allTemplates().find(x=>x.id===t.dataset.openTemplate);if(!selected){templateEditorNotice('This template is no longer available. Close and reopen the template manager.');return;}draftFrom(selected);$('teName').scrollIntoView({block:'nearest'});}return;}
if(t.id==='teNew'){if(templateDiscardOK()){draftFrom({fees:fullTemplateCatalog().find(t=>t.id==='builtin-mn')?.fees||[]});}return;}
if(t.id==='teBlank'){if(templateDiscardOK())draftFrom(null);return;}
if(t.id==='teFromScenario'){if(templateDiscardOK()){draftFrom({builtin:true,fees:state.scenarios[active].fees});templateDirty=true;templateEditorNotice('Started from '+state.scenarios[active].name+'. Give the template a name and save.');}return;}
if(t.id==='teDuplicate'){templateDraftId=null;templateSourceId=null;templateDraft.name='';templateDirty=true;templateEditorMessage='Name this new template, make any changes, then save.';renderTemplateEditor();$('teName').focus();return;}
if(t.id==='teSave'){saveTemplateDraft();return;}
if(t.id==='teDelete'){if(templateSourceId){templateDeletePending=templateSourceId;renderTemplateEditor();}return;}
if(t.id==='teCancelDelete'){templateDeletePending=null;renderTemplateEditor();return;}
if(t.id==='teConfirmDelete'){deleteManagedTemplate();return;}
if(t.id==='teRestoreBuiltins'){if(!setHiddenBuiltinTemplates([]))return;refresh();if(typeof refreshSetupTemplates==='function')refreshSetupTemplates();renderTemplateEditor();templateEditorNotice('Built-in templates restored. Existing comparisons were not changed.');return;}
if(t.dataset.addSection){if(templateDraft.fees.length>=100){templateEditorNotice('Maximum 100 fees per template.');return;}const section=t.dataset.addSection;templateDraft.fees.push({...fee('',0,section==='E'?'Government fees':section==='F'?'Prepaids':section==='G'?'Escrows':section==='H'?'Realtor fees':'Loan / third-party'),leSection:section});templateDirty=true;renderTemplateEditor();const el=$('teWorkspace').querySelector('[data-te-index="'+(templateDraft.fees.length-1)+'"][data-te-key="name"]');el.focus();return;}
if(t.dataset.deleteFee!==undefined){templateDraft.fees.splice(Number(t.dataset.deleteFee),1);templateDirty=true;renderTemplateEditor();return;}
if(t.id==='teExport'){handleTemplateClick('exportTemplates');templateEditorNotice('Template backup downloaded.');return;}
if(t.id==='teImport'){handleTemplateClick('importTemplates');return;}
});
}
initTemplateEditor();

function deleteManagedTemplate(){
 const selected=allTemplates().find(t=>t.id===templateDeletePending);if(!selected)return;
 if(selected.builtin){if(!setHiddenBuiltinTemplates([...new Set([...hiddenBuiltinTemplates,selected.id])]))return;}
 else{
  const remaining=userTemplates.filter(t=>t.id!==selected.id);
  try{const data=JSON.stringify(remaining);localStorage.setItem(TEMPLATE_KEY,data);if(localStorage.getItem(TEMPLATE_KEY)!==data)throw Error('Storage verification failed');userTemplates=remaining;}
  catch{templateEditorNotice('Unable to save the deletion. Your template is still in the list.');return;}
 }
 templateSelection='';templateDeletePending=null;refresh();draftFrom(allTemplates()[0]);
 if(typeof refreshSetupTemplates==='function')refreshSetupTemplates();
 templateEditorNotice('Deleted “'+selected.name+'” from this browser’s template list. Existing comparisons are unchanged.'+(selected.builtin?' Use Restore deleted built-in templates to bring it back.':''));
}

function applyManagedTemplate(){
 const target=$('teApplyTarget').value;
 if((templateDirty||!templateSourceId)&&!saveTemplateDraft())return;
 const t=allTemplates().find(x=>x.id===templateSourceId);if(!t)return;
 const fees=normalizeTemplatePoints(structuredClone(t.fees)),points=fees.filter(isDiscountPoints);
 if(!validTemplateFees(fees)||points.length>1||points.some(f=>f.amount>10)){templateEditorNotice('Review this template’s fees and discount points before applying.');return;}
 const targets=target==='all'?state.scenarios:[state.scenarios[Number(target)]];if(targets.some(s=>!s))return;
 for(const s of targets){s.fees=t.builtin?configureTitleFees(fees.filter(f=>!isDiscountPoints(f)),s.transaction):structuredClone(fees.filter(f=>!isDiscountPoints(f)));if(points.length)s.points=points[0].amount;}
 templateSelection=t.id;templateUndo=null;state.sample=false;
 templateMessage='Applied “'+t.name+'” to '+(target==='all'?'all scenarios':targets[0].name)+'.';templateEditorMessage=templateMessage;
 refresh();renderTemplateEditor();
}
