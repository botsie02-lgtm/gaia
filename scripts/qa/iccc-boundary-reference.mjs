// Independent prospective trace checks, not a selector, adapter or policy.
import assert from 'node:assert/strict';
const Q=976562500n,D=3600000000000n,H=3600000n;
const min=(...a)=>a.reduce((x,y)=>x<y?x:y),max=(a,b)=>a>b?a:b;
export function projectedReserve(x){
 for(const k of ['bodyNg','foodNg','digestiveNg','digestiveCapNg','maxTargetNg','rateNgPerHour','minimumBodyNg','lossMgPerHour','durationMs','carry','reserveQuanta','ratio']){
  assert.ok(typeof x[k]==='bigint'&&x[k]>=0n,k);
 }
 assert.ok(x.durationMs>0n&&x.bodyNg%Q===0n&&x.carry<D&&x.digestiveNg<=x.digestiveCapNg);
 const available=x.bodyNg/Q, numerator=x.carry+x.lossMgPerHour*x.durationMs*1024n;
 const moved=min(available,numerator/D),carry=moved===available?0n:numerator%D;
 const postTurnover=x.bodyNg-moved*Q,reserve=max(x.reserveQuanta,carry?1n:0n);
 const target=min(x.foodNg*x.ratio/1000n,x.maxTargetNg,x.digestiveCapNg);
 const upper=min(max(0n,target-x.digestiveNg)/Q,(x.digestiveCapNg-x.digestiveNg)/Q,
  max(0n,postTurnover/Q-reserve),x.rateNgPerHour*x.durationMs/(H*Q))*Q;
 const lower=postTurnover-upper,floor=max(x.minimumBodyNg,reserve*Q);
 return {postTurnover,carry,upper,lower,floor,waterVeto:x.bodyNg<x.minimumBodyNg||postTurnover<floor||lower<floor};
}
export function verifyHeadroom(binding,current,report){
 // These are independent normalized observation records, not a production
 // token. Controller must obtain them freshly, not from prior assessment.
 assert.deepEqual(binding,current,'stale or foreign selection/own authority');
 const r=projectedReserve(current.water);
 assert.equal(report.projectedBodyNg,r.postTurnover);assert.equal(report.projectedProvisioningUpperNg,r.upper);
 assert.equal(report.projectedPostProvisioningBodyLowerNg,r.lower);
 assert.equal(report.agentId,current.agentId);assert.equal(report.tick,current.tick);assert.equal(report.actionKey,current.actionKey);assert.equal(report.revision,current.revision);
 assert.deepEqual(report.observed,current.raw);assert.equal(report.executable,false);
 let veto=r.waterVeto||current.durationMs>current.maxDurationMs||current.raw.condition<=current.conditionFloor||report.projected.condition<=current.conditionFloor;
 for(const k of ['hunger','thirst','fatigue']){
  const ceiling=Math.min(.55,current.urgencyCeiling,current.thresholds[k]);
  veto||=current.raw[k]>=ceiling||report.projected[k]>=ceiling;
 }
 veto||=current.optionalExplore!==true||current.normalActionFeasible!==true||current.normalEnergyBudgetSufficient!==true||
  ['survivalCommitment','survivalOpportunity','mandatoryRest','deliveryPending'].some(k=>current[k]!==false);
 assert.equal(report.eligibleForOptionalInvestigation,!veto);assert.equal(report.interruptInvestigation,veto);
 assert.equal(report.metabolicEnergyCreditedJ,0);assert.equal(report.physiologicalRelief,0);return r;
}
export function verifyActualRequestTrace(t){
 const {ids,plans,dispatches,feedback,observations,completed,failed}=t;
 assert.deepEqual(ids,[...new Set(ids)].sort((a,b)=>a-b));
 assert.deepEqual(plans.map(x=>x.owner),ids);assert.deepEqual(observations.map(x=>x.owner),ids);
 const prefix=ids.slice(0,dispatches.length);assert.deepEqual(dispatches.map(x=>x.owner),prefix);
 assert.ok(plans.every(p=>p.ordinal<dispatches[0]?.ordinal||dispatches.length===0),'all plan barrier');
 const seen=new Set();
 for(const p of plans){
  const o=observations.find(x=>x.owner===p.owner);assert.equal(o.tick,p.tick);assert.equal(o.scope,p.scope);
  assert.equal(p.observationId,o.id);assert.ok(!seen.has(p.requestId));seen.add(p.requestId);
  if(p.selected!==p.base){
   assert.ok(p.optional&&p.headroom===true&&!p.protected,'protected replacement');
   assert.equal(p.goal,'explore');assert.equal(p.pending.kind,'move');assert.equal(p.pending.targetId,null);
   assert.equal(p.pending.sequence,null);assert.equal(p.pending.search,false);
   assert.equal(p.recovery.survey,null);assert.equal(p.recovery.returning,false);assert.equal(p.recovery.to,p.selected);
   assert.deepEqual(p.discovery,p.observedDiscovery,'no fabricated survey target');
  }else assert.deepEqual(p.finalState,p.baselineState,'unchanged-selection parity');
 }
 for(const d of dispatches){
  const p=plans.find(x=>x.owner===d.owner);
  assert.equal(d.requestId,p.requestId);assert.equal(d.request,p.selected);assert.equal(d.tick,p.tick);assert.equal(d.scope,p.scope);
  if(d.status==='committed'){assert.equal(d.actual,d.request);assert.equal(d.endpoint,d.request);}
  else if(d.status==='forced-rest')assert.equal(d.actual,'rest');
  else {assert.equal(d.status,'rejected');assert.equal(d.actualExecutor,true);}
 }
 const done=dispatches.slice(0,feedback.length);assert.deepEqual(feedback.map(x=>x.owner),done.map(x=>x.owner));
 for(let i=0;i<done.length;i++){const d=done[i],f=feedback[i];assert.equal(f.requestId,d.requestId);assert.equal(f.actual,d.actual);assert.equal(f.status,d.status);assert.equal(f.ordinal>d.ordinal,true);}
 if(failed){assert.equal(completed,false);assert.equal(failed.reentryDenied,true);assert.equal(failed.actualError,failed.expectedError);assert.equal(failed.observerAssertion,false);}
 else {assert.equal(completed,true);assert.equal(dispatches.length,ids.length);assert.equal(feedback.length,ids.length);}
 return {planned:plans.length,dispatched:dispatches.length,feedback:feedback.length,completed};
}
