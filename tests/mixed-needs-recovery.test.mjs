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
