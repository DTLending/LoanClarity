// Reorder the existing objects so inputs, template undo, and the baseline stay attached.
function moveComparisonScenario(comparison, activeIndex, from, to){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=comparison.scenarios.length||to>=comparison.scenarios.length)return activeIndex;
 const selected=comparison.scenarios[activeIndex],baseline=comparison.scenarios[comparison.baseline];
 const [moved]=comparison.scenarios.splice(from,1);comparison.scenarios.splice(to,0,moved);
 comparison.baseline=comparison.scenarios.indexOf(baseline);
 return comparison.scenarios.indexOf(selected);
}
// One view switch shared by the header and the fixed left-side shortcut.
(() => {
 const editor=document.getElementById('editor');
 const headerButton=document.getElementById('editToggle');
 const navigation=document.createElement('nav');
 navigation.className='floating-navigation';navigation.setAttribute('aria-label','Comparison menu');
 const addButton=document.getElementById('add');
 addButton.type='button';
 navigation.appendChild(addButton);
 const scenarios=document.createElement('div');scenarios.className='floating-scenarios';
 navigation.appendChild(scenarios);
 const reorderHint=document.createElement('p');reorderHint.className='scenario-reorder-hint';reorderHint.id='scenarioReorderHint';reorderHint.textContent='Drag scenarios to change their order.';scenarios.before(reorderHint);
 const reorderStatus=document.createElement('span');reorderStatus.className='reorder-announcement';reorderStatus.setAttribute('role','status');navigation.appendChild(reorderStatus);
 let draggedScenario=null;
 const clearDrag=()=>{draggedScenario=null;scenarios.querySelectorAll('button').forEach(b=>b.classList.remove('dragging','drop-before','drop-after'));};
 const reorder=(from,to)=>{
  if(from===to)return;
  if(!editor.hidden&&!capturePendingScenarioInputs())return;
  const name=state.scenarios[from].name;
  active=moveComparisonScenario(state,active,from,to);
  refresh();
  // The tabs observer rebuilds shortcuts; restore focus after that render.
  queueMicrotask(()=>{scenarios.children[to]?.focus({preventScroll:true});});
  reorderStatus.textContent=name+' moved to position '+(to+1)+' of '+state.scenarios.length+'.';
 };
 const shortcut=document.createElement('button');
 shortcut.id='floatingClientView';shortcut.type='button';shortcut.className='floating-view';
 navigation.appendChild(shortcut);document.body.appendChild(navigation);
 const syncScenarios=()=>{
  scenarios.replaceChildren();reorderHint.hidden=state.scenarios.length<2;
  state.scenarios.forEach((scenario,index)=>{
   const button=document.createElement('button');button.type='button';
   button.textContent=scenario.name||`Scenario ${index+1}`;
   button.title=button.textContent;button.className='scenario-shortcut';
   button.setAttribute('aria-describedby','scenarioReorderHint');
   const grip=document.createElement('span');grip.className='scenario-grip';grip.textContent='⠿';grip.setAttribute('aria-hidden','true');button.prepend(grip);
   button.draggable=state.scenarios.length>1;
   button.ondragstart=e=>{draggedScenario=scenario;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',scenario.name);button.classList.add('dragging');};
   button.ondragover=e=>{
    if(!draggedScenario)return;e.preventDefault();e.dataTransfer.dropEffect='move';
    scenarios.querySelectorAll('button').forEach(b=>b.classList.remove('drop-before','drop-after'));
    if(draggedScenario!==scenario)button.classList.add(e.clientY<button.getBoundingClientRect().top+button.offsetHeight/2?'drop-before':'drop-after');
   };
   button.ondragleave=()=>button.classList.remove('drop-before','drop-after');
   button.ondrop=e=>{
    if(!draggedScenario)return;e.preventDefault();
    const from=state.scenarios.indexOf(draggedScenario),target=state.scenarios.indexOf(scenario);
    const after=e.clientY>=button.getBoundingClientRect().top+button.offsetHeight/2;
    let to=target+(after?1:0);if(from<to)to--;
    clearDrag();if(from>=0)reorder(from,to);
   };
   button.ondragend=clearDrag;
   button.onkeydown=e=>{
    if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();const to=index+(e.key==='ArrowUp'?-1:1);
    if(to>=0&&to<state.scenarios.length)reorder(index,to);
   };
   button.setAttribute('aria-pressed',String(!editor.hidden&&index===active));
   button.onclick=()=>{
    if(!editor.hidden&&!capturePendingScenarioInputs())return;
    if(typeof guidePosition!=='undefined')guidePosition=0;
    active=index;editor.hidden=false;refresh();syncScenarios();sync();
    (document.getElementById('guideNav')||editor).scrollIntoView({block:'start',behavior:'smooth'});
   };
   scenarios.appendChild(button);
  });
 };
 const sync=()=>{
  const label=editor.hidden?'Edit scenarios':'Client view';
  shortcut.replaceChildren();
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','2');icon.setAttribute('aria-hidden','true');
  icon.innerHTML='<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
  shortcut.append(icon,document.createTextNode(label));headerButton.textContent=label;
  if(editor.hidden)shortcut.setAttribute('aria-current','page');else shortcut.removeAttribute('aria-current');
  scenarios.querySelectorAll('button').forEach((button,index)=>button.setAttribute('aria-pressed',String(!editor.hidden&&index===active)));
  shortcut.setAttribute('aria-label',editor.hidden?'Return to editing scenarios':'Open client comparison view');
 };
 const toggle=()=>{
  if(!editor.hidden&&!capturePendingScenarioInputs())return;
  renderResults();
  editor.hidden=!editor.hidden;sync();
  const destination=editor.hidden?document.getElementById('heading'):editor;
  destination.scrollIntoView({block:'start',behavior:'smooth'});
 };
 const addScenario=addButton.onclick;
 addButton.onclick=()=>{
  const count=state.scenarios.length;
  addScenario();
  if(state.scenarios.length===count)return;
  if(typeof guidePosition!=='undefined')guidePosition=0;
  editor.hidden=false;
  if(typeof renderGuide==='function')renderGuide();
  syncScenarios();sync();
  (document.getElementById('guideNav')||editor).scrollIntoView({block:'start',behavior:'smooth'});
 };
 shortcut.onclick=toggle;headerButton.onclick=toggle;
 new MutationObserver(sync).observe(editor,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(syncScenarios).observe(document.getElementById('tabs'),{childList:true,subtree:true,characterData:true});
 sync();syncScenarios();
})();
