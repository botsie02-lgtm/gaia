import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,stepWorld,nextStep,snapshot} from '../.sim-test/world.js';
import {createHash} from 'node:crypto';
import {extendedScenarios,shortScenarios,distant,dose,thirsty,demo} from '../scripts/benchmark-drinking.mjs';

export function scenarios(){
 const extra={ticks:300,biology:thirsty,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300};
 const w=createWorld(99),aim={x:Math.floor(w.width*.2),y:Math.floor(w.height*.7)};
 const land=w.terrain.flatMap((v,i)=>v==='water'?[]:[{x:i%w.width,y:Math.floor(i/w.width)}]);
 land.sort((a,b)=>Math.abs(a.x-aim.x)+Math.abs(a.y-aim.y)-Math.abs(b.x-aim.x)-Math.abs(b.y-aim.y)||a.y-b.y||a.x-b.x);
 const interior=land.find(p=>nextStep(w,w.hub,p));
 return [...extendedScenarios().filter(([l])=>l.includes('finite')),shortScenarios().find(([l])=>l==='distant'),
 ['99-interior',{...extra,seed:99,drinking:dose([{...interior,massKg:7,temperatureC:20}])}],
 ['2026-distant',{...extra,seed:2026,drinking:dose([distant(2026,7)])}],
 ['42-held-out',{...extra,seed:42,drinking:dose([distant(42,7)])}],
 ['19-held-out',{...extra,seed:19,drinking:dose([distant(19,7)])}],
 ['unavailable',{...extra,seed:42,drinking:false}],
 ['exhaustion',shortScenarios().find(([l])=>l==='exhaustion')[1]],
 ['demo',demo]];
}
export function make(c,options={}){
 const {seed,ticks,...opts}=c;
 return createWorld(seed,{...opts,biology:opts.biology??true,agentMode:'motivated',resourceMode:'physical',
 eventCapacity:256,...options});
}
export function measure(w,ticks,step){
 const tracks=w.agents.map(a=>({seen:new Set(),visited:new Set([a.x+':'+a.y]),full:0}));
 const r={drinkers:0,drinks:0,relief:0,firstDrink:null,union:0,individual:0,moves:0,revisits:0,
 search:0,searchRevisit:0,searchNoNovel:0,blockedSearch:0,blockedRest:0,blockedWork:0,blockedExplore:0,
 blockedNovel:0,mandatoryRest:0,voluntaryRest:0,fullTicks:0,maxFull:0,delivered:0,harvest:0,
 knownApproach:0,persist:0,desiredWater:0,zeroCondition:0,meanCondition:0,zeroTicks:0,rejected:0,sourceKg:null};
 const drinkers=new Set(),union=new Set();
 for(let i=1;i<=ticks;i++){
  const prior=w.agents.map(a=>a.cargo.wood+a.cargo.stone);
  const choices=step(w);
  for(const [j,a] of w.agents.entries()){
   const s=choices?.[j]??a.adaptiveArbitration??a.motivation,o=a.lastOutcome,t=tracks[j];
   const observation=a.observation;
   const e=(s.base??s).evaluations.find(e=>e.goal===s.selectedGoal);
   const novel=observation.terrain.filter(v=>!t.seen.has(v.x+':'+v.y)).length;
   for(const v of observation.terrain){const k=v.x+':'+v.y;t.seen.add(k);union.add(k);}
   const blocked=s.evaluations.some(e=>e.blockedUntil!=null&&(s.base??s).evaluations.find(b=>b.goal===e.goal)?.feasibility==='search-only');
   if(blocked){r.blockedSearch++;r.blockedNovel+=novel;r.blockedRest+=Number(o.kind==='rest');r.blockedWork+=Number(s.selectedGoal==='gather');r.blockedExplore+=Number(s.selectedGoal==='explore');}
   r.persist+=Number(s.reason==='persist');r.desiredWater+=Number(s.desiredGoal==='obtain-water');
   if(o.kind==='move'){
    r.moves++;const repeated=t.visited.has(a.x+':'+a.y);r.revisits+=Number(repeated);
    if(e?.feasibility==='search-only'){r.search++;r.searchRevisit+=Number(repeated);r.searchNoNovel+=Number(novel===0);}
    else if(s.selectedGoal==='obtain-water')r.knownApproach++;
   }
   t.visited.add(a.x+':'+a.y);
   if(o.kind==='drink'){drinkers.add(a.id);r.drinks++;r.relief+=o.drinking.thirstRelief;r.firstDrink??=i;}
   if(o.kind==='rest')r[o.reason==='mandatory-rest'?'mandatoryRest':'voluntaryRest']++;
   if(o.kind==='deliver')r.delivered+=prior[j];
   if(o.kind==='harvest')r.harvest++;
   if(o.kind==='rejected')r.rejected++;
   if(a.cargo.wood+a.cargo.stone===3){r.fullTicks++;t.full++;}else t.full=0;
   r.maxFull=Math.max(r.maxFull,t.full);r.zeroTicks+=Number(a.biology.condition===0);
  }
 }
 r.drinkers=drinkers.size;r.union=union.size;r.individual=tracks.reduce((n,t)=>n+t.seen.size,0);
 r.meanCondition=w.agents.reduce((n,a)=>n+a.biology.condition,0)/w.agents.length;
 r.zeroCondition=w.agents.filter(a=>a.biology.condition===0).length;
 r.sourceKg=w.waterSources?.reduce((n,s)=>n+s.availableKg,0)??null;
 return r;
}
test('full World pre-change search baseline: original, discovery only, adaptive discovery',()=>{
 for(const [label,c] of scenarios().filter(([l])=>l==='seed7-finite-distant'||l==='seed7-finite-near')){
  for(const [mode,flags] of [['O',{}],['D',{discovery:true}],['AD',{discovery:true,adaptive:true}]]){
   const r=measure(make(c,flags),c.ticks,w=>stepWorld(w));
   console.log('GAIA_RECOVERY_FULL '+JSON.stringify({label,mode,...r}));
   if(label==='seed7-finite-distant'){
    const expected={O:[1,1725,1234,0],D:[8,1768,3707,0],AD:[0,1489,11225,7247]}[mode];
    assert.deepEqual([r.drinkers,r.union,r.fullTicks,r.blockedSearch],expected);
   }else assert.equal(r.drinkers,14);
  }
 }
});

import {executeAgentAction} from '../.sim-test/world.js';
import {completeAgentTick} from '../.sim-test/world-biology.js';
import {individualDrinking} from '../.sim-test/world-drinking.js';
import {observeAgent} from '../.sim-test/perception/index.js';
import {createDiscoveryState,observeDiscovery,planDiscovery} from '../.sim-test/agents/navigation/discovery.js';
import {createAdaptiveState,decideAdaptiveAgent,resolveAdaptiveFeedback} from '../.sim-test/agents/motivations/adaptive.js';
import {createSearchRecoveryState,decideSearchRecovery,resolveSearchRecoveryFeedback,restoreSearchRecoveryState,createRecoveryTuning} from '../.sim-test/agents/motivations/search-recovery.js';
const inputFor=(w,a)=>{const observation=observeAgent(w,a.id,{range:w.perceptionRange});
 a.observation=observation;
 return {observation,memory:a.memory.update(observation),own:{energy:a.energy,resting:a.resting,cargo:{...a.cargo}},
  biology:a.biology,biologyConfig:w.biology.config,policy:{width:w.width,height:w.height,cargoLimit:3},
  ...(w.drinking?{drinking:individualDrinking(w,a)}:{})};};
const project=(a,action,o)=>{
 if(o.drinking){assert.equal(o.drinking.agentId,a.id);assert.equal(o.drinking.sequence,action.sequence);
  assert.equal(o.drinking.sourceOwnerId,'deposit:'+action.targetId);}
 return {agentId:a.id,tick:o.tick,requested:o.requested,actual:o.kind,status:o.status,
 ...(o.drinking?{drink:{targetId:action.targetId,sequence:o.drinking.sequence,relief:o.drinking.thirstRelief}}:{}),
 ...(o.kind==='move'?{movedTo:{x:a.x,y:a.y}}:{})};
};
const totals=w=>{const t={};for(const s of w.physicalInventory.snapshot().samples)t[s.materialId]=(t[s.materialId]??0)+s.massKg;return t;};
function controller(c,mode,tuning={},overrides={}){
 // Same matched partial controller for both arms. Construction, hearth,
 // thermal and enhanced World scheduling are NOT executed.
 const w=make(c,{adaptive:false,discovery:false,thermal:false,waterTurnover:false});
 let states=w.agents.map(a=>mode==='old'?createAdaptiveState(a.id):createSearchRecoveryState(a.id));
 let ds=w.agents.map(a=>createDiscoveryState(a.id,w));
 const initial=totals(w),initialWater=initial.water??0;
 const report=measure(w,c.ticks,()=>{
  w.tick++;
  const plans=w.agents.map((a,i)=>{
   const input=inputFor(w,a);ds[i]=observeDiscovery(ds[i],input.observation);
   if(mode!=='old'){
    const r=decideSearchRecovery(input,states[i],ds[i],overrides,tuning);ds[i]=r.discoveryState;return r;
   }
   const r=decideAdaptiveAgent(input,states[i],overrides);
   if(r.nextState.pending.search){
    const proposal=planDiscovery(input.observation,input.memory,ds[i]);
    if(proposal.decision){ds[i]=proposal.nextState;return {...r,decision:proposal.decision};}
   }
   return r;
  });
  for(const [i,a] of w.agents.entries()){
   const r=plans[i];a.decision=r.decision;
   const outcome=executeAgentAction(w,a,r.decision.action);
   completeAgentTick(w,a,outcome);
   const feedback=project(a,r.decision.action,outcome);
   states[i]=mode==='old'?resolveAdaptiveFeedback(r.nextState,feedback):
     resolveSearchRecoveryFeedback(r.nextState,feedback);
   assert.equal(a.memory.snapshot().entries.length<=w.memoryCapacity,true);
  }
  w.deposits=w.deposits.filter(d=>d.amount>0);
  return plans;
 });
 assert.deepEqual(totals(w),initial);
 if(w.drinking)assert.equal(w.waterSources.reduce((n,s)=>n+s.availableKg,0)+w.agents.reduce((n,a)=>n+w.consumption.reservoirMassKg(a.id),0),initialWater);
 const progress=mode==='old'?null:states.reduce((p,s)=>({novel:p.novel+s.novelSurveys,
  approach:p.approach+s.approachingSurveys,repeated:p.repeated+s.repeatedSurveys}),{novel:0,approach:0,repeated:0});
 return {...report,progress,finalCargo:w.agents.map(a=>a.cargo.wood+a.cargo.stone),
  stateDigest:createHash('sha256').update(JSON.stringify({world:snapshot(w),states,discovery:ds})).digest('hex')};
}
test('matched old versus candidate: named, held-out, exhausted and unavailable scenarios',()=>{
 for(const [label,c] of scenarios()){
  const old=controller(c,'old'),candidate=controller(c,'candidate');
  console.log('GAIA_RECOVERY_PAIR '+JSON.stringify({label,seed:c.seed,ticks:c.ticks,old,candidate}));
  if(label==='demo'||label==='seed7-finite-near')assert.equal(candidate.drinkers,14);
  if(label==='seed7-finite-distant'||label==='distant')assert.ok(candidate.drinkers>=1);
  if(label==='seed7-finite-distant')assert.ok(candidate.fullTicks<old.fullTicks);
  if(label==='unavailable')assert.equal(candidate.drinks,0);
  if(label==='exhaustion')assert.ok(candidate.drinks<=2);
  if(label==='99-interior')assert.deepEqual(candidate,controller(c,'candidate'));
 }
});
test('seed7 distant parameter sensitivity: budget, geographic credit, cargo, commitment and rest cost',()=>{
 const [label,c]=scenarios().find(([l])=>l==='seed7-finite-distant');
 for(const [variant,tuning,overrides] of [
  ['short-budget',{maxSurveyMoves:8,pauseTicks:12},{}],
  ['no-progress-credit',{progressCredit:false},{}],
  ['no-cargo-recovery',{cargoRecovery:false},{}],
  ['no-switch-margin',{}, {switchMargin:0}],
  ['higher-rest-cost',{}, {restCost:.15}],
 ]){
  const r=controller(c,'candidate',tuning,overrides);
  console.log('GAIA_RECOVERY_SENSITIVITY '+JSON.stringify({label,variant,...r}));
 }
});
function localFixture({range=2,mass=2,capacity=1}={}){
 const w=make({seed:42,ticks:1,biology:thirsty,perceptionRange:range,memoryCapacity:32,tickDurationSeconds:300,
  drinking:dose([{x:27,y:16,massKg:mass,temperatureC:20}],capacity)});
 const a=w.agents[0];return {w,a,state:createSearchRecoveryState(a.id),d:createDiscoveryState(a.id,w)};
}
function plan(f,tuning={}){
 f.w.tick++;const i=inputFor(f.w,f.a);f.d=observeDiscovery(f.d,i.observation);
 const r=decideSearchRecovery(i,f.state,f.d,{},tuning);f.d=r.discoveryState;return r;
}
function finish(f,r){
 const outcome=executeAgentAction(f.w,f.a,r.decision.action);completeAgentTick(f.w,f.a,outcome);
 f.state=resolveSearchRecoveryFeedback(r.nextState,project(f.a,r.decision.action,outcome));
 return outcome;
}
test('successful survey is not relief; progress uses subsequent observed evidence and bounded budget',()=>{
 const f=localFixture();Object.assign(f.a,{x:24,y:16,energy:100,resting:false});
 const first=plan(f,{maxSurveyMoves:1});assert.equal(first.selectedGoal,'obtain-water');
 assert.equal(first.decision.action.kind,'move');assert.equal(finish(f,first).kind,'move');
 assert.equal(f.state.adaptive.evidence[0].successes,0);assert.equal(f.state.surveyMoves,1);
 const next=plan(f,{maxSurveyMoves:1});
 assert.equal(next.nextState.novelSurveys+next.nextState.approachingSurveys+next.nextState.repeatedSurveys,1);
 // At this point the source can become known: a genuine known route can still win.
 if(next.base.evaluations[0].feasibility==='search-only'){
  assert.equal(next.evaluations[0].adjustment,'survey-pause');assert.notEqual(next.selectedGoal,'obtain-water');
 }
 assert.deepEqual(restoreSearchRecoveryState(JSON.parse(JSON.stringify(next.nextState))),next.nextState);
});
test('actual drinking and source-specific rejection retain authority; full capacity blocks',()=>{
 const f=localFixture({mass:2,capacity:.5}),s=f.w.waterSources[0];Object.assign(f.a,{x:s.x,y:s.y,energy:100,resting:false});
 const r=plan(f);assert.equal(r.decision.action.kind,'drink');
 Object.assign(f.a,{x:s.x-1,y:s.y});
 assert.equal(finish(f,r).kind,'rejected');assert.equal(f.state.adaptive.sources.find(v=>v.id===s.id).retryAt,7);
 Object.assign(f.a,{x:s.x,y:s.y});
 const paused=plan(f);assert.notEqual(paused.decision.action.kind,'drink');finish(f,paused);
 const b=f.w.agents[1];Object.assign(b,{x:s.x,y:s.y,energy:100,resting:false});
 assert.equal(executeAgentAction(f.w,b,{kind:'drink',targetId:s.id,sequence:1}).kind,'drink');
 Object.assign(f.a,{x:s.x,y:s.y,energy:100,resting:false});
 const reopened=plan(f);assert.equal(reopened.decision.action.kind,'drink');
 const committed=finish(f,reopened);assert.equal(committed.kind,'drink');assert.ok(committed.drinking.thirstRelief>0);
 assert.equal(f.state.adaptive.evidence[0].successes,1);
 assert.throws(()=>resolveSearchRecoveryFeedback(f.state,project(f.a,reopened.decision.action,committed)));
 const full=plan(f);assert.equal(full.base.evaluations[0].feasibility,'blocked');
 assert.notEqual(full.decision.action.kind,'drink');
});
test('mandatory rest, zero sight and feedback identity remain strict',()=>{
 const f=localFixture({range:0});f.a.energy=12;
 const r=plan(f);assert.equal(r.reason,'mandatory-rest');assert.equal(r.decision.action.kind,'rest');
 assert.throws(()=>resolveSearchRecoveryFeedback(r.nextState,{agentId:f.a.id+1,tick:1,requested:'rest',actual:'rest',status:'succeeded'}));
 assert.equal(finish(f,r).reason,'mandatory-rest');
 const second=plan(f);assert.notEqual(second.decision.action.kind,'move');
 assert.throws(()=>createRecoveryTuning({maxSurveyMoves:129}));
 assert.throws(()=>restoreSearchRecoveryState({...second.nextState,stagnantMoves:129}));
});
test('same local input and bounded evidence give identical choices despite hidden source changes',()=>{
 const a=localFixture(),b=localFixture();
 // Both sources are outside zero-range local projections.
 for(const f of [a,b]){Object.assign(f.a,{x:24,y:16,energy:100,resting:false});}
 const w=make({seed:42,ticks:1,biology:thirsty,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300,
  drinking:dose([{...distant(42,8)}])});b.w=w;b.a=w.agents[0];Object.assign(b.a,{x:24,y:16,energy:100,resting:false});
 b.state=createSearchRecoveryState(b.a.id);b.d=createDiscoveryState(b.a.id,w);
 const ar=plan(a),br=plan(b);assert.equal(a.a.observation.waterSources.length,0);assert.equal(b.a.observation.waterSources.length,0);
 assert.deepEqual(ar,br);
});

test('hard survey cap is independent of geographic progress and raw need is unchanged',()=>{
 const w=make({seed:42,ticks:10,biology:thirsty,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300,drinking:false});
 const a=w.agents[0];const f={w,a,state:createSearchRecoveryState(a.id),d:createDiscoveryState(a.id,w)};
 const tuning={maxSurveyMoves:2,stallLimit:2,pauseTicks:3};
 for(let i=0;i<2;i++){
  const p=plan(f,tuning);assert.equal(p.selectedGoal,'obtain-water');assert.equal(finish(f,p).kind,'move');
 }
 const p=plan(f,tuning);
 assert.equal(p.desiredGoal,'obtain-water');assert.equal(p.evaluations[0].adjustment,'survey-pause');
 assert.equal(p.evaluations[0].blockedUntil,6);assert.notEqual(p.selectedGoal,'obtain-water');
 assert.ok(p.nextState.novelSurveys+p.nextState.approachingSurveys>0);
 finish(f,p);
 for(let i=4;i<=5;i++){const p=plan(f,tuning);assert.notEqual(p.selectedGoal,'obtain-water');finish(f,p);}
 const retry=plan(f,tuning);assert.equal(retry.selectedGoal,'obtain-water');
 assert.equal(retry.nextState.surveyMoves,0);assert.equal(retry.nextState.adaptive.evidence[0].successes,0);
});
test('urgent unknown search defers new collection but can actually unload cargo during a pause',()=>{
 const w=make({seed:42,ticks:10,biology:thirsty,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300,drinking:false});
 const a=w.agents[0],d=w.deposits.find(d=>d.amount>=3);
 Object.assign(a,{x:d.x,y:d.y,energy:100,resting:false});
 const initial=totals(w);
 for(let i=0;i<3&&a.cargo.wood+a.cargo.stone<3;i++)
  assert.equal(executeAgentAction(w,a,{kind:'harvest',targetId:d.id}).kind,'harvest');
 const cargo=a.cargo.wood+a.cargo.stone;assert.equal(cargo,3);
 Object.assign(a,{x:w.hub.x,y:w.hub.y,energy:100,resting:false});
 const f={w,a,state:createSearchRecoveryState(a.id),d:createDiscoveryState(a.id,w)};
 const first=plan(f,{maxSurveyMoves:1});
 assert.equal(first.selectedGoal,'obtain-water');assert.equal(finish(f,first).kind,'move');
 // Test-only relocation between completed boundaries; must not count as survey novelty.
 Object.assign(a,{x:w.hub.x,y:w.hub.y});
 const paused=plan(f,{maxSurveyMoves:1});
 assert.equal(paused.evaluations.find(e=>e.goal==='gather').adjustment,'cargo-return');
 assert.equal(paused.decision.action.kind,'deliver');assert.equal(finish(f,paused).kind,'deliver');
 assert.equal(a.cargo.wood+a.cargo.stone,0);assert.deepEqual(totals(w),initial);
 assert.equal(f.state.returnMoves,0);
 // Reposition to a still-known actual deposit with stock. Candidate blocks collection,
 // not the physical transfer authority. No fabricated cargo values enter the policy.
 const other=w.deposits.find(d=>d.amount>0);
 Object.assign(a,{x:other.x,y:other.y,energy:100,resting:false});
 const next=plan(f,{maxSurveyMoves:1});
 assert.equal(next.base.evaluations.find(e=>e.goal==='gather').decision.action.kind,'harvest');
 assert.equal(next.evaluations.find(e=>e.goal==='gather').adjustment,'cargo-defer');
 assert.notEqual(next.decision.action.kind,'harvest');
});
