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
import {createReliabilityState,decideReliability,resolveReliabilityFeedback,restoreReliabilityState,createReliabilityTuning} from '../.sim-test/agents/motivations/mixed-needs-reliability.js';
import {decideAgent} from '../.sim-test/agents/index.js';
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
function controller(c,mode,options={},experiment=null){
 const w=make(c,{adaptive:false,discovery:false,searchRecovery:false,thermal:false,waterTurnover:false});
 const useMixed=mode==='M',useReliability=mode==='L',states=w.agents.map(a=>useReliability?createReliabilityState(a.id):useMixed?createMixedRecoveryState(a.id):createSearchRecoveryState(a.id));
 const ds=w.agents.map(a=>createDiscoveryState(a.id,w)),obs=observer(w),trace=w.agents.map(a=>({id:a.id,knownFood:0,knownWater:0,seenNoRouteFood:0,seenNoRouteWater:0,knownCoolingFood:0,knownCoolingWater:0,neglectDecisive:0,contextAwards:0,deliveryOffers:0,deliveryChosen:0,collectionDuringPause:0,returnMoves:0,loadedDisconnected:0,loadedRest:0,loadedTicks:0,fullTicks:0,harvests:0,delivered:0,landmarks:[],lastFood:null,lastWater:null}));
 const r=measure(w,c.ticks,()=>{
  w.tick++;
  const plans=w.agents.map((a,i)=>{
   const input=inputFor(w,a);ds[i]=observeDiscovery(ds[i],input.observation);
   const p=useReliability?decideReliability(input,states[i],ds[i],{},experiment?.recovery??{},options):useMixed?decideMixedRecovery(input,states[i],ds[i],{},{},options):decideSearchRecovery(input,states[i],ds[i]);
   if(useMixed||useReliability){
    if(input.feeding&&input.feeding.freeCapacityKg<input.feeding.doseKg)assert.notEqual(p.selectedGoal,'obtain-food');
    if(input.drinking&&input.drinking.freeCapacityKg<input.drinking.doseKg)assert.notEqual(p.selectedGoal,'obtain-water');
   }
   const t=trace[i],state=useReliability?states[i].mixed:states[i],rec=useReliability?p.nextState.mixed.recovery:p.nextState.recovery;
   if(useMixed||useReliability){
    const prior=state.recovery.adaptive.commitment,available=p.evaluations.filter(e=>e.score!==null&&e.score>0);
    const without=available.map(e=>({...e,score:e.score-e.neglectBonus})).filter(e=>e.score>0).sort((a,b)=>b.score-a.score);
    let counter=without[0]?.goal??null,committed=without.find(e=>e.goal===prior.goal);
    if(p.reason==='mandatory-rest')counter='rest';
    else if(counter&&committed&&counter!==committed.goal&&w.tick-prior.sinceTick<6&&without[0].score-committed.score<=.08)counter=committed.goal;
    t.neglectDecisive+=Number(counter!==p.selectedGoal);
    t.contextAwards+=Number(p.evaluations.some(e=>e.contextBonus>0));
    t.deliveryOffers+=Number(!!p.delivery);t.deliveryChosen+=Number(!!p.delivery&&p.selectedGoal==='gather');
    const cargo=a.cargo.wood+a.cargo.stone;
    const gather=p.base.evaluations.find(e=>e.goal==='gather');
    t.collectionDuringPause+=Number(p.selectedGoal==='gather'&&rec.retryAt>w.tick&&(p.decision.action.kind==='harvest'||p.decision.intention.startsWith('Gather ')));
    if(cargo>0){
     if(p.reason==='mandatory-rest')t.loadedRest++;
     else {
      const ret=decideAgent({...input.observation,deposits:[]},{...input.memory,
       entries:input.memory.entries.filter(e=>e.value.kind!=='deposit')},input.own,input.policy);
      t.loadedDisconnected+=Number(!(ret.action.kind==='deliver'||ret.intention.startsWith('Return to hub #')));
     }
    }
    for(const [key,goal,sources,cap] of [['Food','obtain-food',input.observation.foodSources,input.feeding],['Water','obtain-water',input.observation.waterSources,input.drinking]]){
     const base=p.base.evaluations.find(e=>e.goal===goal),adj=p.evaluations.find(e=>e.goal===goal);
     const seen=!!cap&&!!sources?.some(v=>v.availableKg>=cap.doseKg),isKnown=base.feasibility==='requestable';
     t['known'+key]+=Number(isKnown);t['seenNoRoute'+key]+=Number(seen&&!isKnown&&cap.freeCapacityKg>=cap.doseKg&&p.reason!=='mandatory-rest');
     t['knownCooling'+key]+=Number(isKnown&&adj.score===null);
     const sig=seen+':'+base.feasibility+':'+(adj.score===null)+':'+p.selectedGoal+':'+p.reason;
     if(seen&&t['last'+key]!==sig&&t.landmarks.length<100)t.landmarks.push({tick:w.tick,kind:key,position:{x:a.x,y:a.y},cargo,
      seen:sources,urgency:base.urgency,feasibility:base.feasibility,opportunity:base.opportunity,target:base.targetId,baseScore:base.score,
      score:adj.score,neglectBonus:adj.neglectBonus,contextBonus:adj.contextBonus??0,blockedUntil:adj.blockedUntil,
      prior:prior.goal,since:prior.sinceTick,selected:p.selectedGoal,reason:p.reason,decision:p.decision,capacity:cap.freeCapacityKg});
     t['last'+key]=sig;
    }
   }
   experiment?.before(w,a,input,p,i);ds[i]=p.discoveryState;return p;
  });
  for(const [i,a] of w.agents.entries()){
   const p=plans[i],f=w.feeding?w.consumption.getNutrition(a.id).lastFeedingSequence:null,
    d=w.drinking?w.consumption.getBody(a.id).lastSequence:null;
   a.decision=p.decision;const o=executeAgentAction(w,a,p.decision.action);completeAgentTick(w,a,o);
   const feedback=project(a,p.decision.action,o);
   const t=trace[i],cargo=a.cargo.wood+a.cargo.stone;
   if(o.kind==='move'&&p.decision.intention.startsWith('Return to hub #'))t.returnMoves++;
   if(o.kind==='harvest')t.harvests++;
   if(o.kind==='deliver')t.delivered++;
   t.loadedTicks+=Number(cargo>0);t.fullTicks+=Number(cargo===3);
   states[i]=useReliability?resolveReliabilityFeedback(p.nextState,feedback):useMixed?resolveMixedRecoveryFeedback(p.nextState,feedback):resolveSearchRecoveryFeedback(p.nextState,feedback);
   if(useReliability){assert.equal(states[i].mixed.pending,null);assert.equal(states[i].mixed.recovery.adaptive.lastTick,w.tick);}
   if(f!==null)assert.equal(w.consumption.getNutrition(a.id).lastFeedingSequence,f+Number(o.kind==='feed'));
   if(d!==null)assert.equal(w.consumption.getBody(a.id).lastSequence,d+Number(o.kind==='drink'));
  }
  w.deposits=w.deposits.filter(d=>d.amount>0);obs.step(plans);experiment?.after(w,plans,obs,states);return plans;
 });
 return {...r,...obs.report(),trace,progress:states.reduce((p,state)=>{const v=useReliability?state.mixed.recovery:useMixed?state.recovery:state;return {novel:p.novel+v.novelSurveys,approach:p.approach+v.approachingSurveys,repeated:p.repeated+v.repeatedSurveys};},{novel:0,approach:0,repeated:0}),digest:createHash('sha256').update(JSON.stringify({world:snapshot(w),states,ds})).digest('hex')};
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

function validation(){
 const out=[];
 for(const seed of [73,8080,2027]){
  const p=near(seed),far=distant(seed,20);
  const base={...mixed,seed,feeding:{...food,sources:[{...food.sources[0],...p}]},drinking:{...water,sources:[far]}};
  out.push(['validation-separated-'+seed,base]);
  out.push(['validation-reversed-'+seed,{...base,feeding:{...food,sources:[{...food.sources[0],x:far.x,y:far.y}]},drinking:{...water,sources:[{...water.sources[0],...p}]}}]);
  if(seed===73)out.push(['validation-distant-both-73',{...base,feeding:{...food,sources:[{...food.sources[0],x:far.x,y:far.y}]}}]);
 }
 return out;
}
const summary=({individuals,trace,digest,...r})=>({...r,traceTotals:Object.fromEntries(['knownFood','knownWater','seenNoRouteFood','seenNoRouteWater','knownCoolingFood','knownCoolingWater','neglectDecisive','contextAwards','deliveryOffers','deliveryChosen','collectionDuringPause','returnMoves','loadedDisconnected','loadedRest','loadedTicks','fullTicks','harvests','delivered'].map(k=>[k,trace.reduce((n,t)=>n+t[k],0)]))});
const comparable=({trace,digest,...r})=>r;
const matrix=[...originalMixed,...additional(),...scenarios().filter(([l])=>['seed7-finite-near','seed7-finite-distant','distant'].includes(l)),...validation()];
test('Sprint011 reliability matrix with preregistered development, regression and new validation workloads',()=>{
 for(const [label,c] of matrix){
  const merged=controller(c,'M'),candidate=controller(c,'L');
  console.log('GAIA_RELIABILITY_PAIR '+JSON.stringify({label,seed:c.seed,ticks:c.ticks,merged:summary(merged),candidate:summary(candidate)}));
  console.log('GAIA_RELIABILITY_INDIVIDUAL '+JSON.stringify({label,merged:merged.individuals,candidate:candidate.individuals}));
  if(label.includes('31415'))console.log('GAIA_RELIABILITY_TRACE '+JSON.stringify({label,merged:merged.trace,candidate:candidate.trace}));
  if(!c.feeding||!c.drinking)assert.deepEqual(comparable(candidate),comparable(merged));
  if(label==='seed7-finite-distant')assert.equal(candidate.drinkers,9);
  if(label==='finite')assert.ok(candidate.feeds<=3&&candidate.drinks<=2);
  if(label==='separated')assert.deepEqual(candidate,controller(c,'L'));
 }
});
test('development sensitivity, no validation tuning',()=>{
 for(const [label,c] of matrix.filter(([l])=>['separated','separated-31415','reversed-31415'].includes(l))){
  for(const [variant,mode,options] of [
   ['merged-no-neglect','M',{neglectBonus:0}],['merged-no-pause','M',{pauseWork:false}],
   ['no-context','L',{contextBonus:0}],['no-delivery','L',{work:'none'}],
   ['no-neglect','L',{neglectBonus:0}],['restore-collection','L',{work:'merged'}]]){
   const v=controller(c,mode,options);console.log('GAIA_RELIABILITY_SENSITIVITY '+JSON.stringify({label,variant,...summary(v)}));
  }
 }
});
const place=(a,p)=>Object.assign(a,{x:p.x,y:p.y,energy:100,resting:false});
function fixture(config={}){
 const w=make({...mixed,...config}),a=w.agents[0];
 return {w,a,state:createReliabilityState(a.id),d:createDiscoveryState(a.id,w)};
}
function plan(f,options={},recoveryOptions={}){
 f.w.tick++;const input=inputFor(f.w,f.a);f.d=observeDiscovery(f.d,input.observation);
 const p=decideReliability(input,f.state,f.d,{},recoveryOptions,options);f.d=p.discoveryState;return p;
}
function finish(f,p){
 const o=executeAgentAction(f.w,f.a,p.decision.action);completeAgentTick(f.w,f.a,o);
 const feedback=project(f.a,p.decision.action,o);f.state=resolveReliabilityFeedback(p.nextState,feedback);return {o,feedback};
}
test('context continuity follows genuine known-water approach and actual committed relief only',()=>{
 const f=fixture({biology:{initial:{hunger:.95,thirst:.75,fatigue:0,condition:1}},
  feeding:{...food,sources:[{...food.sources[0],...distant(42,8),temperatureC:25}]}});
 place(f.a,{x:24,y:16});const first=plan(f);assert.equal(first.selectedGoal,'obtain-food');
 assert.equal(finish(f,first).o.kind,'move');
 place(f.a,{x:26,y:16});const p=plan(f);assert.equal(p.selectedGoal,'obtain-water');
 assert.equal(p.decision.action.kind,'move');assert.equal(p.evaluations.find(e=>e.goal==='obtain-water').contextBonus,0);
 const moved=finish(f,p);assert.equal(moved.o.kind,'move');assert.equal(f.state.approach.targetId,f.w.waterSources[0].id);
 const q=plan(f);assert.equal(q.decision.action.kind,'drink');assert.equal(q.evaluations.find(e=>e.goal==='obtain-water').contextBonus,.08);
 const result=finish(f,q);assert.ok(result.o.drinking.thirstRelief>0);assert.equal(f.state.approach,null);
 assert.equal(f.state.mixed.recovery.surveyMoves,1);assert.equal(f.state.mixed.needs.find(e=>e.goal==='obtain-food').positiveCommits,0);
 assert.throws(()=>resolveReliabilityFeedback(f.state,result.feedback));
 assert.deepEqual(restoreReliabilityState(JSON.parse(JSON.stringify(f.state))),f.state);
 assert.throws(()=>createReliabilityTuning({contextBonus:.17}));
});
test('actual bounded unloading during shared pause, no harvest or survival override',()=>{
 const f=fixture({feeding:{...food,sources:[{...food.sources[0],...distant(42,8),temperatureC:25}]},
  drinking:{...water,sources:[distant(42,20)]}});
 // Actual harvest creates legitimate cargo; direct calls consume no time.
 const d=f.w.deposits.find(v=>v.amount>0);
 place(f.a,d);const h=executeAgentAction(f.w,f.a,{kind:'harvest',targetId:d.id});assert.equal(h.kind,'harvest');
 const carry=f.a.cargo.wood+f.a.cargo.stone;assert.ok(carry>0);
 place(f.a,{x:24,y:16});const p=plan(f,{}, {maxSurveyMoves:1});assert.equal(finish(f,p).o.kind,'move');
 const hub=f.w.hub,adj=[{x:hub.x+1,y:hub.y},{x:hub.x,y:hub.y+1},{x:hub.x-1,y:hub.y},{x:hub.x,y:hub.y-1}]
  .find(v=>v.x>=0&&v.y>=0&&v.x<f.w.width&&v.y<f.w.height&&f.w.terrain[v.y*f.w.width+v.x]!=='water');
 assert.ok(adj);place(f.a,adj);
 const q=plan(f,{}, {maxSurveyMoves:1});assert.ok(q.nextState.mixed.recovery.retryAt>f.w.tick);
 assert.equal(q.decision.action.kind,'move');assert.ok(q.delivery);assert.deepEqual(q.decision.action.to,{x:hub.x,y:hub.y});
 assert.equal(finish(f,q).o.kind,'move');
 const unload=plan(f,{}, {maxSurveyMoves:1});assert.equal(unload.decision.action.kind,'deliver');
 assert.ok(unload.delivery);assert.equal(finish(f,unload).o.kind,'deliver');
 assert.equal(f.a.cargo.wood+f.a.cargo.stone,0);
 const r=plan(f,{}, {maxSurveyMoves:1});assert.notEqual(r.decision.action.kind,'harvest');assert.ok(!r.decision.intention.startsWith('Gather '));
});
test('mandatory rest and blocked capacity cannot be bypassed',()=>{
 const f=fixture();place(f.a,f.w.foodSources[0]);f.a.energy=12;
 const p=plan(f);assert.equal(p.reason,'mandatory-rest');assert.equal(p.decision.action.kind,'rest');assert.equal(p.delivery,null);
 assert.equal(finish(f,p).o.kind,'rest');
 const g=fixture({feeding:{...food,digestiveCapacityKg:.125},drinking:{...water,bodyCapacityKg:.5}});
 place(g.a,g.w.foodSources[0]);
 const q=plan(g);assert.equal(q.decision.action.kind,'drink');assert.equal(finish(g,q).o.kind,'drink');
 const z=plan(g);assert.equal(z.decision.action.kind,'feed');assert.equal(finish(g,z).o.kind,'feed');
 const blocked=plan(g);assert.equal(blocked.base.evaluations.find(e=>e.goal==='obtain-food').feasibility,'blocked');
 assert.equal(blocked.base.evaluations.find(e=>e.goal==='obtain-water').feasibility,'blocked');
 assert.ok(!['obtain-food','obtain-water'].includes(blocked.selectedGoal));
});

test('registered sub-dose resources do not invent availability and survey pauses stay bounded',()=>{
 const f=fixture({feeding:{...food,sources:[{...food.sources[0],massKg:.0625}]},
  drinking:{...water,sources:[{...water.sources[0],massKg:.25}]}});
 place(f.a,f.w.foodSources[0]);const initial=totals(f.w);let pauses=0;
 for(let i=0;i<30;i++){
  const p=plan(f,{}, {maxSurveyMoves:4,pauseTicks:3});
  assert.ok(!['feed','drink'].includes(p.decision.action.kind));
  assert.ok(p.nextState.mixed.recovery.surveyMoves<=4);
  if(p.nextState.mixed.recovery.retryAt>f.w.tick){pauses++;assert.notEqual(p.nextState.mixed.recovery.adaptive.pending.search,true);}
  finish(f,p);assert.deepEqual(totals(f.w),initial);
 }
 assert.ok(pauses>0);
 assert.equal(f.w.foodSources[0].availableKg,.0625);assert.equal(f.w.waterSources[0].availableKg,.25);
});


// Sprint 012: read-only observers and existing bounded tuning, no new World mode.
// Global stocks are privileged diagnostic evidence only; never passed to a policy.
function longObserver(c,recovery={}){
 const individuals=new Map(),checkpoints=[];
 const keys=['capacity','scarce','rest','unseen','seenNoRoute','cooling','notSelected','selected'];
 function need(){return {urgent:0,counts:Object.fromEntries(keys.map(k=>[k,0])),positive:0,commits:0,zeroRelief:0,relief:0,kg:0,first:null,last:null,maxGap:0,gap:0,firstSight:null};}
 function track(a){if(!individuals.has(a.id))individuals.set(a.id,{id:a.id,food:need(),water:need(),moves:0,searchMoves:0,repeatedSearch:0,seen:new Set(),visited:new Set([a.x+':'+a.y]),rejected:0,harvests:0,deliveries:0,deliveredUnits:0,fullTicks:0,loadedTicks:0,zeroTicks:0,priorCargo:0,forcedRest:0,deliveryOffers:0,deliveryChosen:0});return individuals.get(a.id);}
 return {recovery,checkpoints,before(w,a,input,p){
  const t=track(a);t.priorCargo=a.cargo.wood+a.cargo.stone;
  t.deliveryOffers+=Number(!!p.delivery);t.deliveryChosen+=Number(!!p.delivery&&p.selectedGoal==='gather');
  for(const [key,goal,contract,local,global] of [
   ['food','obtain-food',input.feeding,input.observation.foodSources,w.foodSources],
   ['water','obtain-water',input.drinking,input.observation.waterSources,w.waterSources]]){
   if(!contract)continue;
   const n=t[key],base=p.base.evaluations.find(e=>e.goal===goal),adj=p.evaluations.find(e=>e.goal===goal);
   const sight=!!local?.some(v=>v.availableKg>=contract.doseKg);
   if(sight)n.firstSight??=w.tick;
   if(base.urgency<.55)continue;
   n.urgent++;
   // Mutually exclusive attribution, ordered by physical feasibility first.
   // A dose somewhere does not establish reachability. A remembered requestable
   // route need not be currently visible. Unknown is not global absence.
   let reason=contract.freeCapacityKg<contract.doseKg?'capacity':
    !global?.some(v=>v.availableKg>=contract.doseKg)?'scarce':
    p.reason==='mandatory-rest'?'rest':
    base.feasibility!=='requestable'?(sight?'seenNoRoute':'unseen'):
    adj.score===null?'cooling':p.selectedGoal!==goal?'notSelected':'selected';
   n.counts[reason]++;
  }
 },after(w,plans,obs,states){
  for(const [i,a] of w.agents.entries()){
   const t=track(a),o=a.lastOutcome,p=plans[i],base=p.base.evaluations.find(e=>e.goal===p.selectedGoal);
   for(const tile of a.observation.terrain)t.seen.add(tile.x+':'+tile.y);
   if(o.kind==='move'){t.moves++;if(base?.feasibility==='search-only'){t.searchMoves++;t.repeatedSearch+=Number(t.visited.has(a.x+':'+a.y));}}
   t.visited.add(a.x+':'+a.y);
   t.rejected+=Number(o.kind==='rejected');t.harvests+=Number(o.kind==='harvest');t.deliveries+=Number(o.kind==='deliver');
   if(o.kind==='deliver')t.deliveredUnits+=t.priorCargo;
   const cargo=a.cargo.wood+a.cargo.stone;t.loadedTicks+=Number(cargo>0);t.fullTicks+=Number(cargo===3);
   t.zeroTicks+=Number(a.biology.condition===0);t.forcedRest+=Number(o.kind==='rest'&&o.reason==='mandatory-rest');
   for(const [key,receipt,contract,relief] of [
    ['food',o.feeding,w.feeding,o.feeding?.hungerRelief],
    ['water',o.drinking,w.drinking,o.drinking?.thirstRelief]]){
    if(!contract)continue;
    const n=t[key];
    if(receipt){n.commits++;n.kg+=receipt.massKg;n.relief+=relief;n.zeroRelief+=Number(relief===0);}
    if(relief>0){n.positive++;n.first??=w.tick;n.last=w.tick;n.gap=0;}
    else {n.gap++;n.maxGap=Math.max(n.maxGap,n.gap);}
   }
  }
  if(![200,600,1000].includes(w.tick)&&w.tick!==c.ticks)return;
  const rows=w.agents.map((a,i)=>{
   const {seen,visited,priorCargo,...t}=track(a),state=states[i].mixed?.recovery??states[i].recovery??states[i];
   for(const n of [t.food,t.water])assert.equal(Object.values(n.counts).reduce((a,b)=>a+b,0),n.urgent);
   return {...t,food:{...t.food,counts:{...t.food.counts}},water:{...t.water,counts:{...t.water.counts}},
    seen:seen.size,visited:visited.size,condition:a.biology.condition,hunger:a.biology.hunger,thirst:a.biology.thirst,
    fatigue:a.biology.fatigue,cargo:a.cargo.wood+a.cargo.stone,
    foodHeldKg:w.feeding?w.consumption.digestiveMassKg(a.id):null,
    waterHeldKg:w.drinking?w.consumption.reservoirMassKg(a.id):null,
    survey:{novel:state.novelSurveys,approach:state.approachingSurveys,repeated:state.repeatedSurveys}};
  });
  const sum=fn=>rows.reduce((n,a)=>n+fn(a),0),stock=sources=>sources?.map(s=>({id:s.id,kg:s.availableKg}))??[];
  checkpoints.push({tick:w.tick,seconds:w.tick*w.tickDurationSeconds,
   foodSources:stock(w.foodSources),waterSources:stock(w.waterSources),
   bothPositive:rows.filter(a=>a.food.positive&&a.water.positive).length,
   repeatBoth:rows.filter(a=>a.food.positive>1&&a.water.positive>1).length,
   feedPositive:sum(a=>a.food.positive),drinkPositive:sum(a=>a.water.positive),
   meanCondition:sum(a=>a.condition)/rows.length,minCondition:Math.min(...rows.map(a=>a.condition)),
   zeroCondition:rows.filter(a=>a.condition===0).length,fullTicks:sum(a=>a.fullTicks),
   deliveredUnits:sum(a=>a.deliveredUnits),rejected:sum(a=>a.rejected),individuals:rows});
 }};
}
function longLayout(seed,layout,ticks=1000){
 const p=near(seed),far=distant(seed,40),fp=layout==='reversed'||layout==='distant-both'?far:p,
  wp=layout==='near-both'||layout==='reversed'?p:far;
 // Larger but finite scenario capacities permit repeated ingestion; no
 // modeled metabolism, turnover, automatic replenishment or arbitrary relief.
 return {...mixed,seed,ticks,feeding:{...food,digestiveCapacityKg:1,sources:[{...food.sources[0],x:fp.x,y:fp.y,massKg:16}]},
  drinking:{...water,bodyCapacityKg:2,sources:[{...water.sources[0],x:wp.x,y:wp.y,massKg:40}]}};
}
const longCases=[
 ['development-31415-separated',longLayout(31415,'separated')],
 ['development-31415-reversed',longLayout(31415,'reversed')],
 ['development-near-both-42',longLayout(42,'near-both')],
 ['regression-8080-separated',longLayout(8080,'separated')],
 ['regression-8080-reversed',longLayout(8080,'reversed')],
 ['regression-73-distant-both',longLayout(73,'distant-both',600)],
 ['validation-1777-separated',longLayout(1777,'separated',600)],
 ['validation-27183-reversed',longLayout(27183,'reversed',600)],
];
test('Sprint012 long-duration matched diagnostic and bounded survey-budget experiment',()=>{
 for(const [label,c] of longCases){
  const runs={};
  // Fixed before observing new validation. Change only existing hard survey
  // horizon 48 -> 72; retain stall limit, pause, authority and reliability defaults.
  for(const [name,mode,recovery] of [['M','M',{}],['L','L',{}],['L72','L',{maxSurveyMoves:72}]]){
   const observer=longObserver(c,recovery),r=controller(c,mode,{},observer);
   assert.equal(observer.checkpoints.at(-1).tick,c.ticks);
   const final=observer.checkpoints.at(-1);
   assert.equal(final.individuals.reduce((n,a)=>n+a.food.commits,0),r.feeds);
   assert.equal(final.individuals.reduce((n,a)=>n+a.water.commits,0),r.drinks);
   assert.equal(final.fullTicks,r.fullTicks);assert.equal(final.deliveredUnits,r.delivered);
   assert.equal(final.zeroCondition,r.zeroCondition);assert.equal(final.rejected,r.rejected);
   runs[name]={checkpoints:observer.checkpoints,summary:summary(r),digest:r.digest};
   for(const checkpoint of observer.checkpoints)
    console.log('GAIA_LONG_SURVIVAL '+JSON.stringify({label,seed:c.seed,mode:name,...checkpoint}));
  }
  console.log('GAIA_LONG_COMPARISON '+JSON.stringify({label,seed:c.seed,ticks:c.ticks,runs:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,{summary:v.summary,digest:v.digest}]))}));
 }
});
test('Sprint012 scarce stock and saturated capacity remain distinct diagnostic categories',()=>{
 const p=near(42),c={...longLayout(42,'near-both',200),
  feeding:{...food,digestiveCapacityKg:.125,sources:[{...food.sources[0],...p,massKg:.125}]},
  drinking:{...water,bodyCapacityKg:.5,sources:[{...water.sources[0],...p,massKg:.5}]}};
 const obs=longObserver(c,{maxSurveyMoves:72}),r=controller(c,'L',{},obs);
 assert.ok(r.feeds<=1&&r.drinks<=1);
 const final=obs.checkpoints.at(-1);
 assert.ok(final.individuals.some(a=>a.food.counts.scarce>0||a.water.counts.scarce>0));
 console.log('GAIA_LONG_SCARCITY '+JSON.stringify(final));
});
