/** Independent headless motivated-world observer. No writes during ticks. */
import { createWorld, stepWorld, snapshot, AGENT_COUNT } from '../world.js';
import type { WorldOptions } from '../world.js';
import type { Goal } from '../agents/motivations/index.js';
import { advanceBiology } from '../biology/index.js';
import type { ActivityOutcome } from '../biology/index.js';
export interface MotivatedAuditConfig extends Pick<WorldOptions,'biology'|'motivations'|'thermal'|'resourceMode'|'tickDurationSeconds'|'perceptionRange'|'memoryCapacity'> {
  readonly wasteMaintenance?:false;
  readonly seed:number; readonly ticks:number; readonly agentCount?:number;
  /** This baseline auditor asserts no consumption or relief. */
  readonly drinking?:false;
  readonly adaptive?:false;
  readonly waterTurnover?:false;
}
const goals=()=>({'obtain-water':0,'obtain-food':0,rest:0,gather:0,explore:0});
const actions=()=>({move:0,harvest:0,deliver:0,rest:0,idle:0,rejected:0});
const check=(ok:unknown,message:string)=>{if(!ok)throw new Error('Motivated audit: '+message);};
export function runMotivatedAudit(input:MotivatedAuditConfig) {
  if(input.wasteMaintenance!==undefined&&input.wasteMaintenance!==false)throw new RangeError('Motivated audit excludes waste maintenance');
  if(input.drinking!==undefined&&input.drinking!==false)
    throw new RangeError('Motivated audit requires drinking-disabled scenarios');
  if((input.adaptive!==undefined&&input.adaptive!==false)||(input.waterTurnover!==undefined&&input.waterTurnover!==false))
    throw new RangeError('Motivated baseline audit excludes adaptive and turnover modes');
  const {seed,ticks,agentCount=AGENT_COUNT,...options}=input;
  if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(ticks)||ticks<0||!Number.isSafeInteger(agentCount)||agentCount<1||agentCount>AGENT_COUNT)throw new RangeError('Invalid audit scenario');
  const world=createWorld(seed,{...options,agentMode:'motivated',biology:options.biology??true,drinking:false,eventCapacity:1});
  check(world.agents.slice(agentCount).every(a=>a.cargo.wood+a.cargo.stone===0),'loaded removed agent');
  world.agents=world.agents.slice(0,agentCount);
  const desired=goals(), selected={...goals(),none:0}, requested=actions(), actual=actions();
  const rejectedReasons:Record<string,number>={};
  let voluntaryRest=0,mandatoryRest=0,goalMismatch=0,waterSearchMoves=0,foodSearchMoves=0,harvested=0,delivered=0,
    zeroConditionTicks=0,firstZeroConditionTick:number|null=null,fullCargoTicks=0, maxFullRun=0;
  const fullRuns=world.agents.map(()=>0);
  let lastDeliveryTick:number|null=null;
  for(let t=0;t<ticks;t++) {
    const before=world.agents.map(a=>({x:a.x,y:a.y,cargo:a.cargo.wood+a.cargo.stone,energy:a.energy,resting:a.resting,biology:a.biology!}));
    stepWorld(world);
    for(const [j,a] of world.agents.entries()) {
      const prior=before[j]!, o=a.lastOutcome!, m=a.motivation!, bio=a.biology!, g=a.goalState!;
      check(o.tick===world.tick&&o.agentId===a.id&&g.lastTick===world.tick&&g.goal===m.selectedGoal&&a.observation?.tick===world.tick,'missing or stale evidence');
      check(o.requested===a.decision?.action.kind&&(o.status==='failed')===(o.kind==='rejected'),'receipt/request mismatch');
      // Fail closed, rather than silently dropping a newly supported action.
      if(o.requested==='drink'||o.kind==='drink')throw new Error('Motivated audit: drink in drinking-disabled scenario');
      desired[m.desiredGoal]++; selected[m.selectedGoal??'none']++; requested[o.requested as keyof typeof requested]++; actual[o.kind as keyof typeof actual]++;
      if(m.desiredGoal!==m.selectedGoal)goalMismatch++;
      const cargo=a.cargo.wood+a.cargo.stone, delta=cargo-prior.cargo, distance=Math.abs(a.x-prior.x)+Math.abs(a.y-prior.y);
      if(o.kind==='move') {
        check(distance===1&&delta===0,'move state mismatch');
        if(m.selectedGoal==='obtain-water')waterSearchMoves++;
        if(m.selectedGoal==='obtain-food')foodSearchMoves++;
      } else if(o.kind==='harvest') {check(distance===0&&delta===1,'harvest state mismatch');harvested+=delta;}
      else if(o.kind==='deliver') {check(distance===0&&delta<0&&cargo===0,'deliver state mismatch');delivered-=delta;lastDeliveryTick=world.tick;}
      else check(distance===0&&delta===0,'nonwork action changed cargo/position');
      if(o.kind==='rest') {
        const mandatory=prior.resting||prior.energy<=12;
        check(o.reason===(mandatory?'mandatory-rest':'voluntary-rest')&&a.energy===Math.min(100,prior.energy+5),'rest classification mismatch');
        if(mandatory)mandatoryRest++;else {voluntaryRest++;check(!a.resting,'voluntary rest latched');}
      }
      if(o.kind==='rejected') {const reason=o.reason??'unspecified';rejectedReasons[reason]=(rejectedReasons[reason]??0)+1;}
      const activity:ActivityOutcome=o.kind==='move'||o.kind==='harvest'||o.kind==='deliver'?
        {kind:'exertion',status:'succeeded',intensity:world.biology!.exertion[o.kind]}:
        o.kind==='rest'?{kind:'rest',status:'succeeded'}:{kind:'idle',status:o.status};
      check(JSON.stringify(bio)===JSON.stringify(advanceBiology(prior.biology,world.tickDurationSeconds,activity,world.biology!.config)),'biology not advanced from actual receipt');
      check(bio.thirst>=prior.biology.thirst&&bio.hunger>=prior.biology.hunger&&bio.condition<=prior.biology.condition,'unexpected relief/recovery before integration');
      for(const e of m.evaluations.filter(e=>e.goal==='obtain-water'||e.goal==='obtain-food'))check(e.targetId===null&&e.opportunity==='unknown'&&e.decision?.action.kind!=='harvest','invented consumption target');
      if(bio.condition===0){zeroConditionTicks++;firstZeroConditionTick??=world.tick;}
      fullRuns[j]=cargo===3?fullRuns[j]!+1:0;
      if(cargo===3)fullCargoTicks++;
      maxFullRun=Math.max(maxFullRun,fullRuns[j]!);
    }
  }
  const states=world.agents.map(a=>a.biology!);
  const mean=(k:'hunger'|'thirst'|'fatigue'|'condition')=>states.reduce((n,b)=>n+b[k],0)/agentCount;
  return {report:{config:{seed,ticks,agentCount,resourceMode:world.resourceMode,tickDurationSeconds:world.tickDurationSeconds,perceptionRange:world.perceptionRange,memoryCapacity:world.memoryCapacity,biology:world.biology,motivations:world.motivationConfig,thermal:world.thermal?.config??false},
    desired,selected,requested,actual,rejectedReasons,voluntaryRest,mandatoryRest,goalMismatch,waterSearchMoves,foodSearchMoves,
    harvested,delivered,lastDeliveryTick,fullCargoTicks,maxFullRun,zeroConditionTicks,firstZeroConditionTick,
    finalMean:{hunger:mean('hunger'),thirst:mean('thirst'),fatigue:mean('fatigue'),condition:mean('condition')},
    finalMinCondition:Math.min(...states.map(b=>b.condition)),finalZeroCondition:states.filter(b=>b.condition===0).length,
    finalAgents:world.agents.map(a=>({id:a.id,biology:a.biology,energy:a.energy,cargo:{...a.cargo}}))}, finalSnapshot:snapshot(world)};
}
