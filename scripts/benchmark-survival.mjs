import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {runSurvivalAudit} from '../.sim-test/diagnostics/survival-audit.js';
import {demo,extendedScenarios,shortScenarios,dose,thirsty} from './benchmark-drinking.mjs';
export const turnover={lossMilligramsPerHour:500000};
export const modes=[['original',false,false],['turnover',turnover,false],['adaptive',false,true],['both',turnover,true]];
const matrix=(label,config)=>modes.map(([mode,waterTurnover,adaptive])=>[label+'-'+mode,{...config,waterTurnover,adaptive}]);
export const repeat={...demo,ticks:60,thermal:false,perceptionRange:0,tickDurationSeconds:3600,
 drinking:dose([{x:24,y:16,massKg:2,temperatureC:20}],.5),adaptive:true,waterTurnover:turnover,adjacent:true};
export const shortMatrix=()=>[...matrix('demo',{...demo,adjacent:true}),...matrix('12345-distant',shortScenarios().find(([label])=>label==='distant')[1])];
export const extendedMatrix=()=>extendedScenarios().filter(([label])=>label.includes('finite')).flatMap(([label,c])=>matrix(label,c));
export function measure(label,c){
 const start=performance.now(),result=runSurvivalAudit(c);
 console.log('GAIA_INTEGRATED_SURVIVAL '+JSON.stringify({label,...result.report,sha256:createHash('sha256').update(result.finalSnapshot).digest('hex')}));
 console.log('GAIA_INTEGRATED_TIMING '+JSON.stringify({label,elapsedMs:performance.now()-start,heapUsedAfter:process.memoryUsage().heapUsed}));
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const arg=process.argv[2];for(const [label,c] of arg==='--extended'?extendedMatrix():arg==='--repeat'?[['repeat',repeat]]:arg?[['custom',JSON.parse(arg)]]:shortMatrix())measure(label,c);
}
