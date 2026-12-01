import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { createWorld, nextStep } from '../.sim-test/world.js';
import { runDrinkingAudit } from '../.sim-test/diagnostics/drinking-audit.js';
import { runMotivatedAudit } from '../.sim-test/diagnostics/motivated-audit.js';
export const thirsty={initial:{hunger:0,thirst:.95,fatigue:0,condition:1}};
export const near={x:27,y:16,massKg:20,temperatureC:20};
export const dose=(sources,capacity=1)=>({sources,doseKg:.5,bodyCapacityKg:capacity,thirstReliefPerKg:1.6});
export const demo={seed:42,ticks:40,biology:thirsty,perceptionRange:2,tickDurationSeconds:60,thermal:true,drinking:dose([near]),eventCapacity:4096};
const hub=(seed,massKg)=>{const w=createWorld(seed);return {x:w.hub.x,y:w.hub.y,massKg,temperatureC:20};};
// Scenario design only: pick distant reachable land by descending Manhattan
// distance from hub, tie by row-major coordinate. Never passed to policy.
export function distant(seed,massKg){
 const w=createWorld(seed), tiles=[];
 for(let y=0;y<w.height;y++)for(let x=0;x<w.width;x++)if(w.terrain[y*w.width+x]!=='water')tiles.push({x,y});
 tiles.sort((a,b)=>(Math.abs(b.x-w.hub.x)+Math.abs(b.y-w.hub.y))-(Math.abs(a.x-w.hub.x)+Math.abs(a.y-w.hub.y))||a.y-b.y||a.x-b.x);
 const p=tiles.find(p=>nextStep(w,w.hub,p));if(!p)throw Error('No distant tile');
 return {...p,massKg,temperatureC:30};
}
const base={seed:7,ticks:1000,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300,thermal:false};
export const shortScenarios=()=>[
 ['accessible',{...demo,ticks:200,thermal:false,eventCapacity:256}],
 ['distant',{seed:12345,ticks:200,biology:thirsty,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300,drinking:dose([distant(12345,20)])}],
 ['exhaustion',{seed:42,ticks:200,biology:thirsty,perceptionRange:6,memoryCapacity:64,tickDurationSeconds:300,drinking:dose([{...near,massKg:1.25}])}],
 ['capacity',{seed:2026,ticks:200,biology:thirsty,perceptionRange:6,memoryCapacity:512,tickDurationSeconds:3600,drinking:dose([hub(2026,20)],.5)}],
 ['zero-sight',{seed:42,ticks:200,biology:thirsty,perceptionRange:0,memoryCapacity:32,tickDurationSeconds:300,drinking:dose([near])}]
];
export const extendedScenarios=()=>[
 ['seed7-deprivation-3',{...base,agentCount:3,resourceMode:'physical',drinking:false}],
 ['seed7-deprivation-14',{...base,agentCount:14,resourceMode:'physical',drinking:false}],
 ['seed7-finite-near',{...base,drinking:dose([hub(7,7)])}],
 ['seed7-finite-distant',{...base,drinking:dose([distant(7,7)])}]
];
export function measure(label,config){
 const start=performance.now(),result=config.drinking===false?runMotivatedAudit(config):runDrinkingAudit(config);
 const elapsedMs=performance.now()-start;
 const r=result.report;
 const row={label,...r,sha256:createHash('sha256').update(result.finalSnapshot).digest('hex')};
 console.log('GAIA_DRINKING_RELIABILITY '+JSON.stringify(row));
 console.log('GAIA_DRINKING_TIMING '+JSON.stringify({label,elapsedMs,heapUsedAfter:process.memoryUsage().heapUsed}));
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const arg=process.argv[2];
 const matrix=arg==='--extended'?extendedScenarios():arg==='--longer'?[['seed7-2000',{...base,ticks:2000,drinking:dose([hub(7,7)])}]]:arg?[['custom',JSON.parse(arg)]]:shortScenarios();
 for(const [label,config] of matrix)measure(label,config);
}
