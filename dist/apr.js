/* Fixed-rate, single-advance APR illustration.
 * Regulation Z 1026.4, 1026.18(b), Appendix J (reviewed 2026-11-11).
 * Monthly actuarial root; fractional first period uses simple periodic interest.
 * MI follows entered level amount/duration, NOT an inferred servicer schedule.
 */
(function(root){
 function treatment(f){
  if(['include','exclude'].includes(f.aprTreatment))return f.aprTreatment;
  const name=f.name||'';
  if(f.category==='Upfront mortgage insurance'||f.category==='Prepaid interest'||/discount points|origination|underwriting|processing|mortgage broker|tax service|life.of.loan|flood monitoring|mers registration|funding fee|guarantee fee/i.test(name))return 'include';
  if(['Prepaids','Escrows','Realtor fees'].includes(f.category)||f.mode==='mn_title'||/title|appraisal|credit report|flood cert|flood determination|survey|notary|recording|transfer tax|tax stamp|mortgage registration tax|conservation fee|settlement\/closing/i.test(name))return 'exclude';
  return 'review';
 }
 function solve(amount,payments,whole=1,fraction=0){
  if(!(amount>0)||!payments.length||!Number.isInteger(whole)||whole<0||!Number.isFinite(fraction)||fraction<0||fraction>=1||whole+fraction<=0||payments.some(p=>!Number.isFinite(p)||p<0))return null;
  const pv=i=>payments.reduce((v,p,k)=>v+p/((1+fraction*i)*Math.pow(1+i,whole+k)),0);
  let low=-.99,high=1;
  while(pv(high)>amount&&high<1024)high*=2;
  if(pv(low)<amount||pv(high)>amount)return null;
  for(let n=0;n<150;n++){const mid=(low+high)/2;if(pv(mid)>amount)low=mid;else high=mid;}
  const result=(low+high)/2*1200;return Math.abs(result)<1e-8?0:result;
 }
 function calculate(s,r){
  const rows=r.fees.map((f,i)=>({...f,aprTreatment:i===0?s.aprPointsTreatment:f.aprTreatment}));
  const unresolved=rows.filter(f=>f.payer==='Borrower'&&f.total>0&&treatment(f)==='review');
  const charges=rows.filter(f=>f.payer==='Borrower'&&treatment(f)==='include').reduce((a,f)=>a+f.total,0);
  const offset=Number(s.aprFinanceCredit||0),available=(Number(s.credit)||0)+(s.transaction==='refinance'?0:Number(s.sellerCredit)||0);
  const months=s.aprFirstMonths===undefined?1:Number(s.aprFirstMonths),days=Number(s.aprFirstDays||0);
  const n=s.term*12,miMonths=Number(s.miMonths),mi=Number(r.monthlyMi??s.mi),amount=r.loan-charges+offset;
  let error=unresolved.length?'Review unclassified APR fees.':'';
  if(!Number.isFinite(offset)||offset<0||offset>charges||offset>available)error='APR credit allocation exceeds available credits or finance charges.';
  if(!Number.isInteger(months)||months<0||months>12||!Number.isInteger(days)||days<0||days>29||months+days/30<=0)error='Enter valid first-payment timing.';
  if(!Number.isInteger(n)||n<1||n>600||!Number.isInteger(miMonths)||miMonths<0||!Number.isFinite(mi)||mi<0||!Number.isFinite(charges)||!Number.isFinite(r.pi)||!Number.isFinite(amount)||amount<=0)error='Review loan amount, charges, term and mortgage insurance.';
  if(r.buydown?.error)error=r.buydown.error;
  // CFPB 1026.17(c)(1)-4: consumer-funded buydowns include the upfront
  // finance charge and the reduced borrower payment stream. Third-party
  // subsidies here are separate agreements; the note obligation is unchanged.
  const payments=error?[]:Array.from({length:n},(_,i)=>{
   const period=s.buydown?.payer==='Borrower'?r.buydown?.periods.find(p=>i+1>=p.start&&i+1<=p.end):null;
   return (period?period.pi:r.pi)+(i<miMonths?mi:0);
  });
  const apr=error?null:solve(amount,payments,months,days/30);
  return {apr,charges,offset,amount,unresolved,error:error||(apr===null?'APR could not be calculated.':''),rows};
 }
 const api={treatment,solve,calculate};
 if(typeof module!=='undefined')module.exports=api;root.loanApr=api;
})(typeof window!=='undefined'?window:globalThis);
