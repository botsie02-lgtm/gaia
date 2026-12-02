import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {createWorld} from '../.sim-test/world.js';
import {auditFeedingWorld} from '../.sim-test/diagnostics/integrated-feeding-audit.js';
import {distant} from './benchmark-drinking.mjs';
export const foodAt=(p={x:27,y:16},massKg=8,capacity=.5,relief=6.4)=>({sources:[{x:p.x,y:p.y,materialId:'sucrose',foodProfileId:'sucrose-crystal-v1',massKg,temperatureC:25}],biologicalProfileId:'sucrose-digesting-omnivore-v1',doseKg:.125,digestiveCapacityKg:capacity,hungerReliefPerKg:relief});
export const waterAt=(p={x:27,y:16},massKg=20,capacity=1,relief=1.6)=>({sources:[{x:p.x,y:p.y,massKg,temperatureC:20}],doseKg:.5,bodyCapacityKg:capacity,thirstReliefPerKg:relief});
export const hungry={hunger:.95,thirst:0,fatigue:0,condition:1},mixed={...hungry,thirst:.95};
export const base={seed:42,ticks:40,agentMode:'motivated',resourceMode:'physical',biology:{initial:hungry},feeding:foodAt(),perceptionRange:2,memoryCapacity:32,tickDurationSeconds:60,eventCapacity:4096};
export const turnover={lossMilligramsPerHour:500000};
export const policies=[['O',false,false],['D',false,true],['A',true,false],['AD',true,true]];
const matrix=(label,c)=>policies.map(([mode,adaptive,discovery])=>[label+'-'+mode,{...c,adaptive,discovery}]);
export const shortMatrix=()=>[
 ...matrix('demo',{...base,thermal:true,adjacent:true}),
 ...matrix('colocated',{...base,ticks:100,biology:{initial:mixed},drinking:waterAt(),waterTurnover:turnover,forceRest:true}),
 ...matrix('finite',{...base,ticks:200,tickDurationSeconds:300,biology:{initial:mixed},feeding:foodAt(undefined,.375,.125),drinking:waterAt(undefined,1.25,.5),waterTurnover:turnover,eventCapacity:256}),
];
export const extendedMatrix=()=>[
 ...matrix('separated',{...base,seed:12345,ticks:200,tickDurationSeconds:300,biology:{initial:mixed},feeding:foodAt(distant(12345,7),4,.25),drinking:waterAt({x:24,y:16},7),waterTurnover:turnover,eventCapacity:256}),
 ...matrix('distant',{...base,seed:7,ticks:1000,tickDurationSeconds:300,biology:true,feeding:foodAt(distant(7,7),7,.25),drinking:waterAt(distant(7,7),7),waterTurnover:turnover,eventCapacity:256}),
 ...matrix('saturation',{...base,seed:7,ticks:1000,tickDurationSeconds:300,biology:true,feeding:foodAt({x:26,y:17},7,.25),drinking:waterAt({x:26,y:17},7),waterTurnover:turnover,eventCapacity:256}),
];
export function make(c){const {seed,ticks,adjacent,forceRest,...opts}=c;const w=createWorld(seed,opts);if(forceRest)w.agents.at(-1).energy=12;return w;}
export function measure(label,c){const start=performance.now(),r=auditFeedingWorld(make(c),c.ticks,c.adjacent??false);
 console.log('GAIA_INTEGRATED_FEEDING '+JSON.stringify({label,...r.report,sha256:createHash('sha256').update(r.finalSnapshot).digest('hex')}));
 console.log('GAIA_INTEGRATED_FEEDING_TIME '+JSON.stringify({label,elapsedMs:performance.now()-start}));return r;}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){for(const [label,c] of process.argv[2]==='--extended'?extendedMatrix():shortMatrix())measure(label,c);}
