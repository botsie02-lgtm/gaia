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
import {individualFeeding} from '../.sim-test/world-feeding.js';
import {SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {advanceBiology,rankMotivations} from '../.sim-test/biology/index.js';
import {observeAgent} from '../.sim-test/perception/index.js';
import {createDiscoveryState,observeDiscovery,planDiscovery} from '../.sim-test/agents/navigation/discovery.js';
import {createAdaptiveState,decideAdaptiveAgent,resolveAdaptiveFeedback} from '../.sim-test/agents/motivations/adaptive.js';
import {createSearchRecoveryState,decideSearchRecovery,resolveSearchRecoveryFeedback,restoreSearchRecoveryState,createRecoveryTuning} from '../.sim-test/agents/motivations/search-recovery.js';
const inputFor=(w,a)=>{const observation=observeAgent(w,a.id,{range:w.perceptionRange});
 a.observation=observation;
 return {observation,memory:a.memory.update(observation),own:{energy:a.energy,resting:a.resting,cargo:{...a.cargo}},
  biology:a.biology,biologyConfig:w.biology.config,policy:{width:w.width,height:w.height,cargoLimit:3},
  ...(w.drinking?{drinking:individualDrinking(w,a)}:{}),
  ...(w.feeding?{feeding:individualFeeding(w,a)}:{})};};
const project=(a,action,o)=>{
 if(o.drinking){assert.equal(o.drinking.agentId,a.id);assert.equal(o.drinking.sequence,action.sequence);
  assert.equal(o.drinking.sourceOwnerId,'deposit:'+action.targetId);}
 if(o.feeding){assert.equal(action.kind,'feed');assert.equal(o.feeding.agentId,a.id);
  assert.equal(o.feeding.sequence,action.sequence);assert.equal(o.feeding.foodProfileId,action.foodProfileId);
  assert.equal(o.feeding.sourceOwnerId,'deposit:'+action.targetId);}
 return {agentId:a.id,tick:o.tick,requested:o.requested,actual:o.kind,status:o.status,
 ...(o.drinking?{drink:{targetId:action.targetId,sequence:o.drinking.sequence,relief:o.drinking.thirstRelief}}:{}),
 ...(o.feeding?{feed:{targetId:action.targetId,sequence:o.feeding.sequence,relief:o.feeding.hungerRelief}}:{}),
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

const foodSource={x:27,y:16,materialId:F.materialId,foodProfileId:F.id,massKg:4,temperatureC:25};
const foodConfig={sources:[foodSource],biologicalProfileId:F.biologicalProfileId,doseKg:.125,
 digestiveCapacityKg:.25,hungerReliefPerKg:1.6};
const mixedConfig={seed:42,ticks:100,biology:{initial:{hunger:.95,thirst:.95,fatigue:0,condition:1}},
 perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300,
 drinking:dose([{x:27,y:16,massKg:20,temperatureC:20}],.5),feeding:foodConfig};
const foodEval=p=>p.base.evaluations.find(e=>e.goal==='obtain-food');
const foodEvidence=s=>s.adaptive.evidence.find(e=>e.goal==='obtain-food');
const waterEvidence=s=>s.adaptive.evidence.find(e=>e.goal==='obtain-water');
const place=(a,p)=>Object.assign(a,{x:p.x,y:p.y,energy:100,resting:false});
function mixedFixture(overrides={}){
 const w=make({...mixedConfig,...overrides}),a=w.agents[0];
 return {w,a,state:createSearchRecoveryState(a.id),d:createDiscoveryState(a.id,w)};
}
function rawNeeds(p,bio,config){
 const m=rankMotivations(bio,config);
 assert.equal(foodEval(p).urgency,m.find(x=>x.kind==='feed').urgency);
 assert.equal(p.base.evaluations[0].urgency,m.find(x=>x.kind==='drink').urgency);
}
test('mixed actual consumption preserves independent sequences, shared survey reset and saturation',()=>{
 const f=mixedFixture(),{w,a}=f,c=w.consumption;
 const initial=totals(w);
 place(a,{x:24,y:16});
 // A successful unknown survey accumulates an episode but no relief.
 const survey=plan(f);assert.equal(survey.selectedGoal,'obtain-water');
 assert.equal(finish(f,survey).kind,'move');assert.equal(f.state.surveyMoves,1);
 // Controlled relocation at a completed boundary, not a discovery claim.
 place(a,w.foodSources[0]);
 const drink=plan(f);assert.equal(drink.decision.action.kind,'drink');
 assert.equal(drink.nextState.adaptive.pending.sequence,1);
 const d=finish(f,drink);assert.equal(d.drinking.sequence,1);assert.equal(f.state.surveyMoves,0);
 assert.equal(c.getNutrition(a.id).lastFeedingSequence,0);
 for(let seq=1;seq<=2;seq++){
  const p=plan(f);assert.equal(p.decision.action.kind,'feed');
  assert.equal(p.decision.action.sequence,seq);assert.equal(p.decision.action.foodProfileId,F.id);
  assert.equal(p.nextState.adaptive.pending.sequence,seq);
  assert.deepEqual(restoreSearchRecoveryState(JSON.parse(JSON.stringify(p.nextState))),p.nextState);
  const q=finish(f,p);assert.equal(q.kind,'feed');assert.equal(q.feeding.sequence,seq);assert.ok(q.feeding.hungerRelief>0);
  assert.equal(c.getBody(a.id).lastSequence,1);assert.equal(c.getNutrition(a.id).lastFeedingSequence,seq);
  const fb=project(a,p.decision.action,q);
  assert.throws(()=>resolveSearchRecoveryFeedback(f.state,fb));
  assert.throws(()=>resolveSearchRecoveryFeedback(p.nextState,{...fb,feed:{...fb.feed,sequence:seq+1}}));
  assert.throws(()=>resolveSearchRecoveryFeedback(p.nextState,{...fb,feed:{...fb.feed,targetId:w.waterSources[0].id}}));
  assert.throws(()=>resolveSearchRecoveryFeedback(p.nextState,{...fb,feed:undefined,drink:fb.feed}));
 }
 assert.equal(foodEvidence(f.state).successes,2);assert.equal(waterEvidence(f.state).successes,1);
 for(let i=0;i<30;i++){
  const p=plan(f);rawNeeds(p,a.biology,w.biology.config);
  assert.equal(foodEval(p).feasibility,'blocked');assert.equal(p.base.evaluations[0].feasibility,'blocked');
  assert.notEqual(p.selectedGoal,'obtain-food');assert.notEqual(p.selectedGoal,'obtain-water');
  assert.ok(!['feed','drink'].includes(p.decision.action.kind));finish(f,p);
 }
 assert.equal(c.digestiveMassKg(a.id),.25);assert.equal(c.reservoirMassKg(a.id),.5);
 assert.equal(c.getNutrition(a.id).lastFeedingSequence,2);assert.equal(c.getBody(a.id).lastSequence,1);
 assert.deepEqual(totals(w),initial);
 console.log('GAIA_RECOVERY_MIXED_SEQUENCE '+JSON.stringify({foodSequence:2,waterSequence:1,
  digestiveKg:.25,bodyWaterKg:.5,blockedTicks:30,hunger:a.biology.hunger,thirst:a.biology.thirst}));
});
test('actual positive feed resets shared episode; zero relief commit counts no success and saturation blocks',()=>{
 for(const reliefPerKg of [1.6,0]){
  const f=mixedFixture({biology:{initial:{hunger:.95,thirst:0,fatigue:0,condition:1}},
   feeding:{...foodConfig,digestiveCapacityKg:.125,hungerReliefPerKg:reliefPerKg}});
  const {w,a}=f,c=w.consumption;place(a,{x:24,y:16});
  const first=plan(f);assert.equal(first.selectedGoal,'obtain-food');
  assert.equal(finish(f,first).kind,'move');assert.equal(f.state.surveyMoves,1);
  place(a,w.foodSources[0]);const before=a.biology;
  // Known feed remains eligible even when the generic survey cap is reached.
  const p=plan(f,{maxSurveyMoves:1});
  assert.equal(p.decision.action.kind,'feed');assert.ok(p.nextState.retryAt>w.tick);
  const o=finish(f,p);assert.equal(o.kind,'feed');assert.equal(o.feeding.massKg,.125);
  assert.equal(c.getNutrition(a.id).lastFeedingSequence,1);assert.equal(c.getBody(a.id).lastSequence,0);
  assert.deepEqual(a.biology,advanceBiology(o.feeding.physiology,w.tickDurationSeconds,
   {kind:'idle',status:'succeeded'},w.biology.config));
  if(reliefPerKg>0){
   assert.ok(o.feeding.hungerRelief>0);assert.ok(o.feeding.physiology.hunger<before.hunger);
   assert.equal(f.state.surveyMoves,0);assert.equal(f.state.retryAt,0);
   assert.equal(foodEvidence(f.state).successes,1);
  }else{
   assert.equal(o.feeding.hungerRelief,0);assert.equal(o.feeding.physiology.hunger,before.hunger);
   assert.equal(f.state.surveyMoves,1);assert.equal(f.state.retryAt,p.nextState.retryAt);
   assert.equal(foodEvidence(f.state).successes,0);assert.equal(foodEvidence(f.state).unsuccessful,2);
   assert.equal(foodEvidence(f.state).rejected,0);
  }
  const next=plan(f,{maxSurveyMoves:1});rawNeeds(next,a.biology,w.biology.config);
  assert.equal(foodEval(next).feasibility,'blocked');assert.notEqual(next.selectedGoal,'obtain-food');
  assert.notEqual(next.decision.action.kind,'feed');
 }
});
test('real rejected feed restricts its source, unchanged stamp stays excluded, changed evidence reopens',()=>{
 const f=mixedFixture({biology:{initial:{hunger:.95,thirst:0,fatigue:0,condition:1}}});
 const {w,a}=f,s=w.foodSources[0],c=w.consumption;place(a,s);
 const p=plan(f);assert.equal(p.decision.action.kind,'feed');
 const before=totals(w),mass=s.availableKg,bio=a.biology;
 place(a,{x:s.x-1,y:s.y});
 const o=finish(f,p);assert.equal(o.kind,'rejected');assert.equal(o.feeding,undefined);
 assert.deepEqual(a.biology,advanceBiology(bio,w.tickDurationSeconds,{kind:'idle',status:'failed'},w.biology.config));
 assert.equal(c.getNutrition(a.id).lastFeedingSequence,0);assert.equal(c.digestiveMassKg(a.id),0);
 assert.equal(s.availableKg,mass);assert.equal(foodEvidence(f.state).rejected,1);
 assert.equal(f.state.nutrition.sources.find(v=>v.id===s.id).retryAt,7);
 assert.equal(f.state.adaptive.sources.find(v=>v.id===w.waterSources[0].id).retryAt,0);
 place(a,s);const retry=plan(f);assert.notEqual(retry.decision.action.kind,'feed');
 assert.equal(retry.nextState.nutrition.sources.find(v=>v.id===s.id).retryAt,7);finish(f,retry);
 const b=w.agents[1];place(b,s);
 assert.equal(executeAgentAction(w,b,{kind:'feed',targetId:s.id,sequence:1,foodProfileId:F.id}).kind,'feed');
 place(a,s);const reopened=plan(f);assert.equal(reopened.decision.action.kind,'feed');
 assert.equal(reopened.decision.action.sequence,1);
 assert.equal(reopened.nextState.nutrition.sources.find(v=>v.id===s.id).retryAt,0);
 assert.equal(finish(f,reopened).kind,'feed');assert.deepEqual(totals(w),before);
 assert.equal(c.getNutrition(a.id).lastFeedingSequence,1);assert.equal(c.getBody(a.id).lastSequence,0);
 assert.throws(()=>restoreSearchRecoveryState({...f.state,nutrition:{...f.state.nutrition,sources:Array(9).fill(f.state.nutrition.sources[0])}}));
});
test('contested final food dose with mixed water preserves actual per-agent sequence and exhaustion evidence',()=>{
 const w=make({...mixedConfig,biology:{initial:{hunger:.95,thirst:.5,fatigue:0,condition:1}},
  feeding:{...foodConfig,sources:[{...foodSource,massKg:.125}]}});
 const [a,b]=w.agents,s=w.foodSources[0],c=w.consumption;
 const fixtures=[a,b].map(a=>({w,a,state:createSearchRecoveryState(a.id),d:createDiscoveryState(a.id,w)}));
 for(const individual of [a,b])place(individual,s);
 const initial=totals(w);w.tick=1;
 const plans=fixtures.map(f=>{const input=inputFor(w,f.a);f.d=observeDiscovery(f.d,input.observation);
  const p=decideSearchRecovery(input,f.state,f.d);f.d=p.discoveryState;return p;});
 assert.ok(plans.every(p=>p.decision.action.kind==='feed'&&p.decision.action.sequence===1));
 assert.equal(finish(fixtures[0],plans[0]).kind,'feed');assert.equal(finish(fixtures[1],plans[1]).kind,'rejected');
 assert.equal(s.availableKg,0);assert.equal(c.getNutrition(a.id).lastFeedingSequence,1);
 assert.equal(c.getNutrition(b.id).lastFeedingSequence,0);assert.equal(c.digestiveMassKg(b.id),0);
 assert.equal(foodEvidence(fixtures[1].state).rejected,1);
 const next=plan(fixtures[1]);assert.equal(foodEval(next).targetId,null);assert.notEqual(next.decision.action.kind,'feed');
 assert.equal(next.nextState.nutrition.sources.find(v=>v.id===s.id).availableKg,0);
 assert.deepEqual(totals(w),initial);
});
function mixedPopulation(){
 const w=make(mixedConfig,{adaptive:false,discovery:false,thermal:false,waterTurnover:false});
 const states=w.agents.map(a=>createSearchRecoveryState(a.id)),ds=w.agents.map(a=>createDiscoveryState(a.id,w));
 const initial=totals(w),c=w.consumption,feeders=new Set(),drinkers=new Set();
 let feeds=0,drinks=0,hungerRelief=0,thirstRelief=0,blockedFood=0,blockedWater=0,rest=0,rejected=0;
 w.agents.at(-1).energy=12;
 for(let tick=1;tick<=mixedConfig.ticks;tick++){
  w.tick=tick;
  const plans=w.agents.map((a,i)=>{
   const input=inputFor(w,a);ds[i]=observeDiscovery(ds[i],input.observation);
   const p=decideSearchRecovery(input,states[i],ds[i]);ds[i]=p.discoveryState;
   rawNeeds(p,a.biology,w.biology.config);
   if(input.feeding.freeCapacityKg<input.feeding.doseKg){
    blockedFood++;assert.equal(foodEval(p).feasibility,'blocked');assert.notEqual(p.selectedGoal,'obtain-food');
   }
   if(input.drinking.freeCapacityKg<input.drinking.doseKg){
    blockedWater++;assert.equal(p.base.evaluations[0].feasibility,'blocked');assert.notEqual(p.selectedGoal,'obtain-water');
   }
   return p;
  });
  for(const [i,a] of w.agents.entries()){
   const p=plans[i],seqF=c.getNutrition(a.id).lastFeedingSequence,seqW=c.getBody(a.id).lastSequence;
   const o=executeAgentAction(w,a,p.decision.action);completeAgentTick(w,a,o);
   states[i]=resolveSearchRecoveryFeedback(p.nextState,project(a,p.decision.action,o));
   assert.equal(c.getNutrition(a.id).lastFeedingSequence,seqF+Number(o.kind==='feed'));
   assert.equal(c.getBody(a.id).lastSequence,seqW+Number(o.kind==='drink'));
   if(o.kind==='feed'){feeds++;feeders.add(a.id);hungerRelief+=o.feeding.hungerRelief;}
   if(o.kind==='drink'){drinks++;drinkers.add(a.id);thirstRelief+=o.drinking.thirstRelief;}
   if(o.kind==='rest'&&o.reason==='mandatory-rest')rest++;
   if(o.kind==='rejected')rejected++;
   assert.equal(states[i].adaptive.pending,null);
   assert.ok(a.memory.size<=w.memoryCapacity);
  }
  w.deposits=w.deposits.filter(d=>d.amount>0);
  assert.deepEqual(totals(w),initial);
 }
 const foodKg=w.foodSources.reduce((n,s)=>n+s.availableKg,0),digestiveKg=w.agents.reduce((n,a)=>n+c.digestiveMassKg(a.id),0);
 const waterKg=w.waterSources.reduce((n,s)=>n+s.availableKg,0),bodyKg=w.agents.reduce((n,a)=>n+c.reservoirMassKg(a.id),0);
 assert.equal(foodKg+digestiveKg,initial.sucrose);assert.equal(waterKg+bodyKg,initial.water);
 return {feeds,drinks,feeders:feeders.size,drinkers:drinkers.size,hungerRelief,thirstRelief,blockedFood,blockedWater,
  rest,rejected,foodKg,digestiveKg,waterKg,bodyKg,
  stateDigest:createHash('sha256').update(JSON.stringify({world:snapshot(w),states,ds})).digest('hex')};
}
test('mixed population matched controller deterministic replay and actual finite mass accounting',()=>{
 const r=mixedPopulation();assert.deepEqual(r,mixedPopulation());
 assert.ok(r.feeds>0&&r.drinks>0&&r.blockedFood>0&&r.blockedWater>0&&r.rest>0);
 console.log('GAIA_RECOVERY_MIXED_POPULATION '+JSON.stringify(r));
});

test('food rejection is source-specific and a different known food route remains feasible',()=>{
 const f=mixedFixture({biology:{initial:{hunger:.95,thirst:0,fatigue:0,condition:1}},
  feeding:{...foodConfig,sources:[foodSource,{...foodSource,x:26,y:16}]}});
 const {w,a}=f,[s,t]=w.foodSources;
 place(a,s);const p=plan(f);assert.equal(p.decision.action.kind,'feed');assert.equal(p.decision.action.targetId,s.id);
 // Reject via actual wrong-tile execution, then return to the original tile.
 place(a,t);assert.equal(finish(f,p).kind,'rejected');place(a,s);
 const next=plan(f);
 assert.equal(foodEval(next).targetId,t.id);assert.equal(foodEval(next).feasibility,'requestable');
 assert.equal(next.selectedGoal,'obtain-food');assert.equal(next.decision.action.kind,'move');
 assert.equal(finish(f,next).kind,'move');
 const commit=plan(f);assert.equal(commit.decision.action.kind,'feed');
 assert.equal(commit.decision.action.targetId,t.id);assert.equal(commit.decision.action.sequence,1);
 assert.equal(finish(f,commit).kind,'feed');
 assert.equal(f.state.nutrition.sources.find(v=>v.id===s.id).retryAt,7);
});
test('mixed known food opportunity prevents cargo-return boost and mandatory rest still wins',()=>{
 const w0=createWorld(42),h=w0.hub;
 const f=mixedFixture({biology:{initial:{hunger:.8,thirst:1,fatigue:0,condition:1}},
  drinking:dose([distant(42,20)],.5),
  feeding:{...foodConfig,sources:[{...foodSource,x:h.x,y:h.y}]}});
 const {w,a}=f,d=w.deposits.find(d=>d.amount>=3);
 place(a,d);for(let i=0;i<3&&a.cargo.wood+a.cargo.stone<3;i++)
  assert.equal(executeAgentAction(w,a,{kind:'harvest',targetId:d.id}).kind,'harvest');
 assert.equal(a.cargo.wood+a.cargo.stone,3);place(a,w.hub);
 // Mandatory rest gates all movement/consumption despite raw biological urgency.
 a.energy=12;const forced=plan(f);assert.equal(forced.reason,'mandatory-rest');assert.equal(forced.decision.action.kind,'rest');
 finish(f,forced);place(a,w.hub);
 const p=plan(f);assert.equal(foodEval(p).feasibility,'requestable');assert.equal(p.base.evaluations[0].feasibility,'search-only');
 const gather=p.evaluations.find(e=>e.goal==='gather');
 assert.equal(p.base.evaluations.find(e=>e.goal==='gather').decision.action.kind,'deliver');
 assert.notEqual(gather.adjustment,'cargo-return');
 rawNeeds(p,a.biology,w.biology.config);
});
