import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,stepWorld,nextStep,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {createHash} from 'node:crypto';
import {extendedScenarios,shortScenarios,distant,dose,thirsty,demo} from '../scripts/benchmark-drinking.mjs';
import {SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';
import {createDiscoveryState,observeDiscovery} from '../.sim-test/agents/navigation/discovery.js';
import {createSearchRecoveryState,decideSearchRecovery,restoreSearchRecoveryState,resolveSearchRecoveryFeedback} from '../.sim-test/agents/motivations/search-recovery.js';
import {individualDrinking} from '../.sim-test/world-drinking.js';
import {individualFeeding} from '../.sim-test/world-feeding.js';
const totals=w=>{const t={};for(const s of w.physicalInventory.snapshot().samples)t[s.materialId]=(t[s.materialId]??0)+s.massKg;return t;};
const energy=w=>w.physicalInventory.snapshot().samples.reduce((n,s)=>n+sensibleEnergyJ(s),0);
const modes=[['O',{}],['D',{discovery:true}],['AD',{discovery:true,adaptive:true}],['R',{discovery:true,adaptive:true,searchRecovery:true}]];
const recovery=modes[3][1];
function scenarios(){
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
function make(c,options={}){
 const {seed,ticks,...opts}=c;
 return createWorld(seed,{...opts,biology:opts.biology??true,agentMode:'motivated',resourceMode:'physical',
 eventCapacity:256,...options});
}
function measure(w,ticks,step){
 const tracks=w.agents.map(a=>({seen:new Set(),visited:new Set([a.x+':'+a.y]),full:0}));
 const r={drinkers:0,drinks:0,relief:0,firstDrink:null,union:0,individual:0,moves:0,revisits:0,
 search:0,searchRevisit:0,searchNoNovel:0,blockedSearch:0,blockedRest:0,blockedWork:0,blockedExplore:0,
 blockedNovel:0,mandatoryRest:0,voluntaryRest:0,fullTicks:0,maxFull:0,delivered:0,harvest:0,
 knownApproach:0,persist:0,desiredWater:0,zeroCondition:0,meanCondition:0,zeroTicks:0,rejected:0,sourceKg:null};
 const drinkers=new Set(),feeders=new Set(),union=new Set();
 Object.assign(r,{feeders:0,feeds:0,hungerRelief:0,firstFeed:null,foodKg:null,foodSearch:0,waterSearch:0,foodApproach:0,zeroReliefFeeds:0,zeroReliefDrinks:0,progress:null});
 const initial=totals(w),initialJ=energy(w);let maxErrorJ=0;
 for(let i=1;i<=ticks;i++){
  const prior=w.agents.map(a=>a.cargo.wood+a.cargo.stone);
  const choices=step(w);
  for(const [j,a] of w.agents.entries()){
   const s=choices?.[j]??a.recoveryArbitration??a.adaptiveArbitration??a.motivation,o=a.lastOutcome,t=tracks[j];
   const observation=a.observation;
   const e=(s.base??s).evaluations.find(e=>e.goal===s.selectedGoal);
   const novel=observation.terrain.filter(v=>!t.seen.has(v.x+':'+v.y)).length;
   for(const v of observation.terrain){const k=v.x+':'+v.y;t.seen.add(k);union.add(k);}
   const blocked=s.evaluations.some(e=>e.blockedUntil!=null&&(s.base??s).evaluations.find(b=>b.goal===e.goal)?.feasibility==='search-only');
   if(blocked){r.blockedSearch++;r.blockedNovel+=novel;r.blockedRest+=Number(o.kind==='rest');r.blockedWork+=Number(s.selectedGoal==='gather');r.blockedExplore+=Number(s.selectedGoal==='explore');}
   r.persist+=Number(s.reason==='persist');r.desiredWater+=Number(s.desiredGoal==='obtain-water');
   if(o.kind==='move'){
    r.moves++;const repeated=t.visited.has(a.x+':'+a.y);r.revisits+=Number(repeated);
    if(e?.feasibility==='search-only'){r.search++;r[s.selectedGoal==='obtain-food'?'foodSearch':'waterSearch']++;r.searchRevisit+=Number(repeated);r.searchNoNovel+=Number(novel===0);}
    else if(s.selectedGoal==='obtain-water')r.knownApproach++;
    else if(s.selectedGoal==='obtain-food')r.foodApproach++;
   }
   t.visited.add(a.x+':'+a.y);
   if(o.kind==='drink'){drinkers.add(a.id);r.drinks++;r.relief+=o.drinking.thirstRelief;r.firstDrink??=i;r.zeroReliefDrinks+=Number(o.drinking.thirstRelief===0);}
   if(o.kind==='feed'){feeders.add(a.id);r.feeds++;r.hungerRelief+=o.feeding.hungerRelief;r.firstFeed??=i;r.zeroReliefFeeds+=Number(o.feeding.hungerRelief===0);}
   if(w.searchRecovery){assert.equal(a.recoveryState.pending,null);assert.equal(a.adaptiveState,a.recoveryState.adaptive);assert.equal(a.goalState,a.adaptiveState.commitment);assert.equal(a.adaptiveState.lastTick,i);assert.equal(a.discoveryState.tick,i);assert.equal(a.adaptiveFeedback.actual,o.kind);assert.equal(a.adaptiveFeedback.drink?.relief,o.drinking?.thirstRelief);assert.equal(a.adaptiveFeedback.feed?.relief,o.feeding?.hungerRelief);if(o.kind==='move')assert.deepEqual(a.adaptiveFeedback.movedTo,{x:a.x,y:a.y});else assert.equal(a.adaptiveFeedback.movedTo,undefined);}
   assert.ok(a.memory.size<=w.memoryCapacity);
   if(o.kind==='rest')r[o.reason==='mandatory-rest'?'mandatoryRest':'voluntaryRest']++;
   if(o.kind==='deliver')r.delivered+=prior[j];
   if(o.kind==='harvest')r.harvest++;
   if(o.kind==='rejected')r.rejected++;
   if(a.cargo.wood+a.cargo.stone===3){r.fullTicks++;t.full++;}else t.full=0;
   r.maxFull=Math.max(r.maxFull,t.full);r.zeroTicks+=Number(a.biology.condition===0);
  }
  assert.deepEqual(totals(w),initial);maxErrorJ=Math.max(maxErrorJ,Math.abs(energy(w)-initialJ));assert.ok(maxErrorJ<=1e-12*Math.max(1,initialJ));
 }
 r.maxErrorJ=maxErrorJ;r.mass=initial;r.feeders=feeders.size;r.foodKg=w.foodSources?.reduce((n,s)=>n+s.availableKg,0)??null;
 if(w.feeding)assert.equal(r.foodKg+w.agents.reduce((n,a)=>n+w.consumption.digestiveMassKg(a.id),0),initial.sucrose);
 if(w.drinking)assert.equal(w.waterSources.reduce((n,s)=>n+s.availableKg,0)+w.agents.reduce((n,a)=>n+w.consumption.reservoirMassKg(a.id)+(w.waterTurnover?w.consumption.wasteMassKg(w.consumption.getWaterTurnover(a.id).wasteOwnerId):0),0),initial.water);
 if(w.searchRecovery)r.progress=w.agents.reduce((p,a)=>({novel:p.novel+a.recoveryState.novelSurveys,approach:p.approach+a.recoveryState.approachingSurveys,repeated:p.repeated+a.recoveryState.repeatedSurveys}),{novel:0,approach:0,repeated:0});
 r.drinkers=drinkers.size;r.union=union.size;r.individual=tracks.reduce((n,t)=>n+t.seen.size,0);
 r.meanCondition=w.agents.reduce((n,a)=>n+a.biology.condition,0)/w.agents.length;
 r.zeroCondition=w.agents.filter(a=>a.biology.condition===0).length;
 r.sourceKg=w.waterSources?.reduce((n,s)=>n+s.availableKg,0)??null;
 return r;
}

const food={sources:[{x:27,y:16,materialId:F.materialId,foodProfileId:F.id,massKg:8,temperatureC:25}],biologicalProfileId:F.biologicalProfileId,doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:6.4};
const water={sources:[{x:27,y:16,massKg:20,temperatureC:20}],doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6};
const mixed={seed:42,ticks:200,biology:{initial:{hunger:.95,thirst:.95,fatigue:0,condition:1}},perceptionRange:2,memoryCapacity:32,tickDurationSeconds:60,feeding:food,drinking:water};

const select=a=>a.recoveryArbitration??a.adaptiveArbitration??a.motivation;
function observer(w){
 const individuals=w.agents.map(a=>({id:a.id,feed:0,drink:0,foodRelief:0,waterRelief:0,foodSeen:null,waterSeen:null,
  firstFeed:null,firstDrink:null,foodSearch:0,waterSearch:0,foodApproach:0,waterApproach:0,foodMissed:0,waterMissed:0,
  bothUnknown:0,switches:0,lastNeed:null,foodNeglected:0,waterNeglected:0,foodBlocked:0,waterBlocked:0}));
 return {individuals,step(choices){
  for(const [i,a] of w.agents.entries()){
   const t=individuals[i],p=choices?.[i]??select(a),o=a.lastOutcome,base=p.base??p,food=base.evaluations.find(e=>e.goal==='obtain-food'),water=base.evaluations.find(e=>e.goal==='obtain-water');
   if(w.feeding&&a.observation.foodSources.some(s=>s.availableKg>=w.feeding.doseKg))t.foodSeen??=w.tick;
   if(w.drinking&&a.observation.waterSources.some(s=>s.availableKg>=w.drinking.doseKg))t.waterSeen??=w.tick;
   if(o.feeding){t.feed++;t.foodRelief+=o.feeding.hungerRelief;t.firstFeed??=w.tick;}
   if(o.drinking){t.drink++;t.waterRelief+=o.drinking.thirstRelief;t.firstDrink??=w.tick;}
   if(food.feasibility==='search-only'&&water.feasibility==='search-only')t.bothUnknown++;
   if(food.feasibility==='requestable'&&food.urgency>=.55&&p.selectedGoal==='obtain-water'&&water.feasibility==='search-only')t.foodMissed++;
   if(water.feasibility==='requestable'&&water.urgency>=.55&&p.selectedGoal==='obtain-food'&&food.feasibility==='search-only')t.waterMissed++;
   for(const [key,e,receipt] of [['food',food,o.feeding],['water',water,o.drinking]]){
    if(e.urgency>=.55&&e.feasibility!=='blocked'&&!(receipt&&(receipt.hungerRelief??receipt.thirstRelief)>0))t[key+'Neglected']++;
    if(e.feasibility==='blocked')t[key+'Blocked']++;
    if(p.selectedGoal===e.goal&&o.kind==='move')t[key+(e.feasibility==='search-only'?'Search':'Approach')]++;
   }
   if(p.selectedGoal==='obtain-food'||p.selectedGoal==='obtain-water'){
    if(t.lastNeed!==null&&t.lastNeed!==p.selectedGoal)t.switches++;
    t.lastNeed=p.selectedGoal;
   }
  }
 },report(){
  const summary={};for(const k of ['foodMissed','waterMissed','bothUnknown','switches','foodNeglected','waterNeglected','foodBlocked','waterBlocked'])summary[k]=individuals.reduce((n,t)=>n+t[k],0);
  summary.bothConsumers=individuals.filter(t=>t.feed&&t.drink).length;
  summary.foodDiscoverers=individuals.filter(t=>t.foodSeen!==null).length;
  summary.waterDiscoverers=individuals.filter(t=>t.waterSeen!==null).length;
  return {...summary,individuals};
 }};
}
const originalMixed=[
 ['food-only',{...mixed,drinking:false,biology:{initial:{hunger:.95,thirst:0,fatigue:0,condition:1}}}],
 ['co-located',mixed],
 ['separated',{...mixed,feeding:{...food,sources:[{...food.sources[0],x:24,y:18}]},drinking:{...water,sources:[distant(42,20)]}}]
];
test('Sprint010 full World baseline and missed known-resource opportunities',()=>{
 for(const [label,c] of originalMixed)for(const [mode,flags] of modes){
  const w=make(c,flags),obs=observer(w),r=measure(w,c.ticks,w=>{stepWorld(w);obs.step();});
  if(label==='separated')assert.deepEqual([r.feeders,r.drinkers,r.delivered,Number(r.meanCondition.toFixed(6))],{
   O:[0,0,0,.823125],D:[2,2,9,.839439],AD:[14,0,95,.850125],R:[1,2,0,.838968]}[mode]);
  else assert.equal(r.feeders,14);
  if(label==='co-located')assert.equal(r.drinkers,14);
  console.log('GAIA_MIXED_FULL '+JSON.stringify({label,mode,...r,...obs.report()}));
 }
});

import {completeAgentTick} from '../.sim-test/world-biology.js';
import {observeAgent} from '../.sim-test/perception/index.js';
import {createMixedRecoveryState,decideMixedRecovery,resolveMixedRecoveryFeedback,restoreMixedRecoveryState,createMixedTuning} from '../.sim-test/agents/motivations/mixed-needs-recovery.js';
const inputFor=(w,a)=>{
 const observation=observeAgent(w,a.id,{range:w.perceptionRange});a.observation=observation;
 return {observation,memory:a.memory.update(observation),own:{energy:a.energy,resting:a.resting,cargo:{...a.cargo}},
 biology:a.biology,biologyConfig:w.biology.config,policy:{width:w.width,height:w.height,cargoLimit:3},
 ...(w.drinking?{drinking:individualDrinking(w,a)}:{}),...(w.feeding?{feeding:individualFeeding(w,a)}:{})};
};
const project=(a,action,o)=>{
 assert.equal(o.agentId,a.id);assert.equal(o.requested,action.kind);
 if(o.feeding){assert.equal(action.kind,'feed');assert.equal(o.feeding.agentId,a.id);assert.equal(o.feeding.sourceOwnerId,'deposit:'+action.targetId);assert.equal(o.feeding.sequence,action.sequence);assert.equal(o.feeding.foodProfileId,action.foodProfileId);}
 if(o.drinking){assert.equal(action.kind,'drink');assert.equal(o.drinking.agentId,a.id);assert.equal(o.drinking.sourceOwnerId,'deposit:'+action.targetId);assert.equal(o.drinking.sequence,action.sequence);}
 return {agentId:a.id,tick:o.tick,requested:o.requested,actual:o.kind,status:o.status,
 ...(o.feeding?{feed:{targetId:action.targetId,sequence:o.feeding.sequence,relief:o.feeding.hungerRelief}}:{}),
 ...(o.drinking?{drink:{targetId:action.targetId,sequence:o.drinking.sequence,relief:o.drinking.thirstRelief}}:{}),
 ...(o.kind==='move'?{movedTo:{x:a.x,y:a.y}}:{})};
};
function controller(c,mode,options={}){
 const w=make(c,{adaptive:false,discovery:false,searchRecovery:false,thermal:false,waterTurnover:false});
 const useMixed=mode==='M',states=w.agents.map(a=>useMixed?createMixedRecoveryState(a.id):createSearchRecoveryState(a.id));
 const ds=w.agents.map(a=>createDiscoveryState(a.id,w)),obs=observer(w);
 const r=measure(w,c.ticks,()=>{
  w.tick++;
  const plans=w.agents.map((a,i)=>{
   const input=inputFor(w,a);ds[i]=observeDiscovery(ds[i],input.observation);
   const p=useMixed?decideMixedRecovery(input,states[i],ds[i],{},{},options):decideSearchRecovery(input,states[i],ds[i]);
   if(useMixed){
    if(input.feeding&&input.feeding.freeCapacityKg<input.feeding.doseKg)assert.notEqual(p.selectedGoal,'obtain-food');
    if(input.drinking&&input.drinking.freeCapacityKg<input.drinking.doseKg)assert.notEqual(p.selectedGoal,'obtain-water');
   }
   ds[i]=p.discoveryState;return p;
  });
  for(const [i,a] of w.agents.entries()){
   const p=plans[i],f=w.feeding?w.consumption.getNutrition(a.id).lastFeedingSequence:null,
    d=w.drinking?w.consumption.getBody(a.id).lastSequence:null;
   a.decision=p.decision;const o=executeAgentAction(w,a,p.decision.action);completeAgentTick(w,a,o);
   const feedback=project(a,p.decision.action,o);
   states[i]=useMixed?resolveMixedRecoveryFeedback(p.nextState,feedback):resolveSearchRecoveryFeedback(p.nextState,feedback);
   if(f!==null)assert.equal(w.consumption.getNutrition(a.id).lastFeedingSequence,f+Number(o.kind==='feed'));
   if(d!==null)assert.equal(w.consumption.getBody(a.id).lastSequence,d+Number(o.kind==='drink'));
  }
  w.deposits=w.deposits.filter(d=>d.amount>0);obs.step(plans);return plans;
 });
 return {...r,...obs.report(),digest:createHash('sha256').update(JSON.stringify({world:snapshot(w),states,ds})).digest('hex')};
}
function near(seed){const w=createWorld(seed);return {x:w.agents[0].x,y:w.agents[0].y};}
function additional(){
 const out=[];
 for(const seed of [7,12345,99,2026,31415]){
  const p=near(seed),far=distant(seed,20);
  const base={...mixed,seed,ticks:200,feeding:{...food,sources:[{...food.sources[0],...p}]},
   drinking:{...water,sources:[far]}};
  out.push(['separated-'+seed,base]);
  if(seed===99||seed===31415)out.push(['reversed-'+seed,{...base,feeding:{...food,sources:[{...food.sources[0],x:far.x,y:far.y}]},drinking:{...water,sources:[{...water.sources[0],...p}]}}]);
  if(seed===7)out.push(['distant-both-'+seed,{...base,feeding:{...food,sources:[{...food.sources[0],x:far.x,y:far.y}]}}]);
 }
 const p=near(42);
 out.push(['finite',{...mixed,feeding:{...food,digestiveCapacityKg:.125,sources:[{...food.sources[0],...p,massKg:.375}]},
  drinking:{...water,bodyCapacityKg:.5,sources:[{...water.sources[0],...p,massKg:1}]}}]);
 out.push(['unavailable-food',{...mixed,feeding:false}]);
 out.push(['unavailable-water',{...mixed,drinking:false}]);
 out.push(['unavailable-both',{...mixed,feeding:false,drinking:false}]);
 return out;
}
const concise=({individuals,...r})=>r;
test('paired candidate matrix, water preservation and held-out scenarios',()=>{
 for(const [label,c] of [...originalMixed,...additional(),...scenarios().filter(([l])=>['seed7-finite-near','seed7-finite-distant','distant'].includes(l))]){
  const old=controller(c,'R'),candidate=controller(c,'M');
  console.log('GAIA_MIXED_PAIR '+JSON.stringify({label,seed:c.seed,ticks:c.ticks,old,candidate}));
  if(!c.feeding||!c.drinking){const {digest:a,...o}=old,{digest:b,...n}=candidate;assert.deepEqual(n,o);}
  if(label==='finite'){assert.ok(candidate.feeds<=3&&candidate.drinks<=2);}
  if(label==='co-located')assert.equal(candidate.feeders,14);
  if(label==='separated')assert.deepEqual(candidate,controller(c,'M'));
 }
});
test('mixed opportunity, neglect, pause work and shared survey reset sensitivity',()=>{
 const [label,c]=originalMixed.find(([l])=>l==='separated');
 for(const [variant,options] of [
  ['no-opportunity',{knownBonus:0}],['no-neglect',{neglectBonus:0}],
  ['no-pause-work',{pauseWork:false}],['reset-on-either',{preserveOtherSurvey:false}],
  ['lower-bonus',{knownBonus:.15}],['higher-bonus',{knownBonus:.45}]
 ]){
  const r=controller(c,'M',options);console.log('GAIA_MIXED_SENSITIVITY '+JSON.stringify({label,variant,...concise(r)}));
 }
});
const place=(a,p)=>Object.assign(a,{x:p.x,y:p.y,energy:100,resting:false});
function fixture(config={}){
 const w=make({...mixed,...config}),a=w.agents[0];
 return {w,a,state:createMixedRecoveryState(a.id),d:createDiscoveryState(a.id,w)};
}
function plan(f,options={}){
 f.w.tick++;const input=inputFor(f.w,f.a);f.d=observeDiscovery(f.d,input.observation);
 const p=decideMixedRecovery(input,f.state,f.d,{},{},options);f.d=p.discoveryState;return p;
}
function finish(f,p){
 const o=executeAgentAction(f.w,f.a,p.decision.action);completeAgentTick(f.w,f.a,o);
 const feedback=project(f.a,p.decision.action,o);f.state=resolveMixedRecoveryFeedback(p.nextState,feedback);return {o,feedback};
}
const ev=(s,g)=>s.needs.find(e=>e.goal===g);
test('known urgent food can interrupt unknown water search without changing raw desire or shared survey progress',()=>{
 const f=fixture({drinking:{...water,sources:[distant(42,20)]}});
 place(f.a,{x:24,y:16});const first=plan(f);
 assert.equal(first.selectedGoal,'obtain-water');assert.equal(finish(f,first).o.kind,'move');
 assert.equal(ev(f.state,'obtain-water').surveyAttempts,1);
 assert.equal(f.state.recovery.surveyMoves,1);
 place(f.a,f.w.foodSources[0]);const p=plan(f);
 assert.equal(p.desiredGoal,'obtain-water');assert.equal(p.decision.action.kind,'feed');
 assert.equal(p.nextState.recovery.adaptive.pending.sequence,1);assert.equal(p.nextState.pending.preserveSurvey,true);
 const {o,feedback}=finish(f,p);assert.equal(o.kind,'feed');assert.ok(o.feeding.hungerRelief>0);
 assert.equal(ev(f.state,'obtain-food').positiveCommits,1);assert.equal(ev(f.state,'obtain-water').positiveCommits,0);
 assert.equal(ev(f.state,'obtain-food').neglected,0);assert.ok(ev(f.state,'obtain-water').neglected>0);
 assert.equal(f.state.recovery.surveyMoves,1);assert.throws(()=>resolveMixedRecoveryFeedback(f.state,feedback));
 assert.deepEqual(restoreMixedRecoveryState(JSON.parse(JSON.stringify(f.state))),f.state);
});
test('zero relief and rejected feeding do not clear neglect or create biological success',()=>{
 const f=fixture({feeding:{...food,hungerReliefPerKg:0,digestiveCapacityKg:.125},
  drinking:{...water,sources:[distant(42,20)]}});
 place(f.a,f.w.foodSources[0]);const p=plan(f);assert.equal(p.decision.action.kind,'feed');
 const {o}=finish(f,p);assert.equal(o.feeding.hungerRelief,0);assert.equal(ev(f.state,'obtain-food').zeroCommits,1);
 assert.equal(ev(f.state,'obtain-food').positiveCommits,0);assert.ok(ev(f.state,'obtain-food').neglected>0);
 const next=plan(f);assert.equal(next.base.evaluations.find(e=>e.goal==='obtain-food').feasibility,'blocked');
 assert.notEqual(next.selectedGoal,'obtain-food');
 const g=fixture({drinking:{...water,sources:[distant(42,20)]}});place(g.a,g.w.foodSources[0]);
 const q=plan(g);assert.equal(q.decision.action.kind,'feed');place(g.a,{x:g.a.x-1,y:g.a.y});
 const reject=finish(g,q).o;assert.equal(reject.kind,'rejected');assert.equal(ev(g.state,'obtain-food').rejected,1);
 assert.equal(g.w.consumption.getNutrition(g.a.id).lastFeedingSequence,0);
 place(g.a,g.w.foodSources[0]);const retry=plan(g);assert.notEqual(retry.decision.action.kind,'feed');
});
test('mandatory rest and validated bounded state; invalid mixed feedback cannot advance',()=>{
 const f=fixture();place(f.a,f.w.foodSources[0]);f.a.energy=12;
 const p=plan(f);assert.equal(p.reason,'mandatory-rest');assert.equal(p.decision.action.kind,'rest');
 assert.throws(()=>resolveMixedRecoveryFeedback(p.nextState,{agentId:f.a.id+1,tick:1,requested:'rest',actual:'rest',status:'succeeded'}));
 assert.equal(finish(f,p).o.kind,'rest');
 assert.throws(()=>restoreMixedRecoveryState({...f.state,needs:[...f.state.needs,...f.state.needs]}));
 assert.throws(()=>restoreMixedRecoveryState({...f.state,needs:f.state.needs.map(e=>({...e,neglected:33}))}));
 assert.throws(()=>createMixedTuning({knownBonus:.51}));
});

// Reproduce the original failing input, then use a distinct fixture whose
// raw water urgency actually qualifies for the documented opportunity bonus.
function waterApproachFixture(thirst){
 const far=distant(42,20),f=fixture({biology:{initial:{hunger:.95,thirst,fatigue:0,condition:1}},
 feeding:{...food,sources:[{...food.sources[0],x:far.x,y:far.y}]}});
 place(f.a,{x:24,y:16});const first=plan(f);
 assert.equal(first.selectedGoal,'obtain-food');assert.equal(first.nextState.recovery.adaptive.pending.search,true);
 assert.equal(finish(f,first).o.kind,'move');
 assert.equal(ev(f.state,'obtain-food').surveyAttempts,1);
 assert.equal(f.state.recovery.surveyMoves,1);
 // Deliberate completed-boundary relocation, as in the original fixture.
 // Neither relocation nor the following sight is credited as a survey move.
 place(f.a,{x:26,y:16});return f;
}
function approachEvidence(f,p,label){
 const base=g=>p.base.evaluations.find(e=>e.goal===g),adjusted=g=>p.evaluations.find(e=>e.goal===g);
 const evidence={label,tick:f.w.tick,position:{x:f.a.x,y:f.a.y},biology:f.a.biology,
  waterSources:f.a.observation.waterSources,foodSources:f.a.observation.foodSources,
  priorCommitment:f.state.recovery.adaptive.commitment,priorNeeds:f.state.needs,
  food:base('obtain-food'),water:base('obtain-water'),foodAdjusted:adjusted('obtain-food'),
  waterAdjusted:adjusted('obtain-water'),nextNeeds:p.nextState.needs,selected:p.selectedGoal,
  desired:p.desiredGoal,reason:p.reason,decision:p.decision};
 console.log('GAIA_MIXED_APPROACH '+JSON.stringify(evidence));return evidence;
}
test('original subthreshold thirst legitimately retains unknown food search despite known water approach',()=>{
 const f=waterApproachFixture(.7),p=plan(f),e=approachEvidence(f,p,'original');
 assert.equal(e.waterSources.length,1);assert.equal(e.foodSources.length,0);
 assert.equal(e.water.feasibility,'requestable');assert.equal(e.water.decision.action.kind,'move');
 assert.equal(e.water.targetId,f.w.waterSources[0].id);
 assert.equal(e.food.feasibility,'search-only');assert.ok(e.water.urgency<.55);
 assert.equal(e.waterAdjusted.opportunityBonus,0);assert.equal(e.waterAdjusted.neglectBonus,0);
 assert.ok(e.foodAdjusted.score>e.waterAdjusted.score);
 assert.equal(e.priorCommitment.goal,'obtain-food');assert.equal(p.selectedGoal,'obtain-food');
 assert.equal(p.desiredGoal,'obtain-food');assert.equal(finish(f,p).o.kind,'move');
 assert.equal(ev(f.state,'obtain-water').approachMoves,0);
 assert.equal(ev(f.state,'obtain-food').surveyAttempts,2);
});
test('known water approach and actual drinking preserve separate food neglect and survey evidence',()=>{
 const f=waterApproachFixture(.75),approach=plan(f),e=approachEvidence(f,approach,'corrected');
 assert.equal(e.waterSources.length,1);assert.equal(e.foodSources.length,0);
 assert.equal(e.water.feasibility,'requestable');assert.equal(e.water.targetId,f.w.waterSources[0].id);
 assert.equal(e.food.feasibility,'search-only');assert.ok(e.water.urgency>=.55);
 assert.equal(e.waterAdjusted.opportunityBonus,.30);assert.ok(e.waterAdjusted.neglectBonus>0);
 assert.equal(e.priorCommitment.goal,'obtain-food');assert.ok(e.waterAdjusted.score-e.foodAdjusted.score>.08);
 assert.equal(approach.desiredGoal,'obtain-food');assert.equal(approach.selectedGoal,'obtain-water');
 assert.equal(approach.decision.action.kind,'move');assert.deepEqual(approach.decision,e.water.decision);
 const source=f.w.waterSources[0],beforeKg=source.availableKg;
 assert.deepEqual(approach.decision.action.to,{x:source.x,y:source.y});
 assert.equal(finish(f,approach).o.kind,'move');
 assert.deepEqual({x:f.a.x,y:f.a.y},{x:source.x,y:source.y});
 assert.equal(ev(f.state,'obtain-water').approachMoves,1);assert.equal(ev(f.state,'obtain-water').positiveCommits,0);
 const priorFood=ev(f.state,'obtain-food'),priorSurvey=f.state.recovery.surveyMoves;
 const p=plan(f);assert.equal(p.decision.action.kind,'drink');assert.equal(p.decision.action.targetId,source.id);
 assert.equal(p.decision.action.sequence,1);assert.equal(p.nextState.pending.preserveSurvey,true);
 const {o,feedback}=finish(f,p);assert.equal(o.kind,'drink');assert.ok(o.drinking.thirstRelief>0);
 assert.equal(o.drinking.sequence,1);assert.equal(source.availableKg,beforeKg-.5);
 assert.equal(f.w.consumption.reservoirMassKg(f.a.id),.5);
 assert.equal(f.w.consumption.getBody(f.a.id).lastSequence,1);
 assert.equal(f.w.consumption.getNutrition(f.a.id).lastFeedingSequence,0);
 assert.equal(ev(f.state,'obtain-water').positiveCommits,1);assert.equal(ev(f.state,'obtain-water').neglected,0);
 assert.equal(ev(f.state,'obtain-food').surveyAttempts,priorFood.surveyAttempts);
 assert.ok(ev(f.state,'obtain-food').neglected>=priorFood.neglected);
 assert.equal(ev(f.state,'obtain-food').positiveCommits,0);
 assert.equal(f.state.recovery.surveyMoves,priorSurvey);assert.equal(priorSurvey,1);
 assert.throws(()=>resolveMixedRecoveryFeedback(f.state,feedback));
 assert.deepEqual(restoreMixedRecoveryState(JSON.parse(JSON.stringify(f.state))),f.state);
 console.log('GAIA_MIXED_APPROACH_COMMIT '+JSON.stringify({relief:o.drinking.thirstRelief,sequence:o.drinking.sequence,
  sourceKg:source.availableKg,bodyKg:f.w.consumption.reservoirMassKg(f.a.id),needs:f.state.needs,surveyMoves:f.state.recovery.surveyMoves}));
});
