let guidePosition=0,guideScenario=-1;
const guideAreas=[['guideLoan','Property & loan'],['guideHousing','Monthly costs'],['guideCredits','Credits'],['guideFees','Closing costs']];
function renderGuide(){
 if(guideScenario!==active){guidePosition=0;guideScenario=active;}
 $('guideNav').innerHTML=`<div class="guide-heading"><strong>${state.transaction==='refinance'?'Refinance':'Purchase'} · ${esc(state.scenarios[active].name)}</strong><span>Scenario ${active+1} of ${state.scenarios.length}</span></div><div class="guide-buttons">${guideAreas.map(([id,label],i)=>`<button type="button" data-guide="${i}" class="${guidePosition===i?'primary':''}">${i+1}. ${label}</button>`).join('')}<button type="button" id="guideNext">${guidePosition<3?'Next section →':active<state.scenarios.length-1?'Next scenario →':'Review client view →'}</button></div><p class="hint">${state.transaction==='refinance'?'Enter the base new loan before any fees marked Financed; those fees are added to the total loan. Enter all debt payoffs being paid with this loan. The summary shows loan amount less costs and payoffs, plus lender credits, then cash back or cash required.':'Enter purchase price, down payment, rate and term, then review monthly costs, credits and closing fees.'}</p>`;
}
function moveGuide(position){guidePosition=position;renderGuide();$(guideAreas[position][0]).scrollIntoView({block:'center',behavior:'smooth'});}
$('guideNav').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.guide!==undefined){moveGuide(Number(b.dataset.guide));return;}
 if(b.id!=='guideNext')return;
 const invalid=[...$('form').querySelectorAll('input')].find(el=>!el.checkValidity()||(el.type==='number'&&el.value===''));if(invalid){invalid.reportValidity();invalid.focus();return;}
 const s=state.scenarios[active];if(s.price<=0||(s.transaction==='refinance'&&s.refiLoan<=0)){window.alert('Enter a property value and a positive loan amount before continuing.');moveGuide(0);return;}
 if(guidePosition<3){moveGuide(guidePosition+1);return;}
 if(active<state.scenarios.length-1){active++;refresh();moveGuide(0);return;}
 $('editor').hidden=true;$('editToggle').textContent='Edit scenarios';$('cards').scrollIntoView({block:'start',behavior:'smooth'});
};
renderGuide();
