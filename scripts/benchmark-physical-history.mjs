import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {snapshot,stepWorld} from '../.sim-test/world.js';
import {base,mixed,make,eager,conservative} from './benchmark-integrated-maintenance.mjs';
import {buildStream,openStream,bytes,digest} from './physical-history-chunks.mjs';
import {captureEvidence,buildEvidence,openEvidence} from './physical-history-evidence.mjs';
import {movePhysical} from '../.sim-test/physical-world.js';
import {thermalContacts} from '../.sim-test/environment/index.js';
import {totals} from './integrated-maintenance-audit.mjs';
const time=fn=>{const t=performance.now(),value=fn();return {value,ms:performance.now()-t};};
const hash=s=>createHash('sha256').update(s).digest('hex');
// Verified main CI 46802040542, immutable fixture provenance, not a new
// universal golden for changing World behavior. These exact fixtures are
// deliberately reproduced without altering production policies.
const scenarios=[
 ['thermal-demo',base,40,['6531f508ed9726d8dfc5094522b39af547abb630c1fc775ec7ae20910882cff1','75f4c9316e0a02b198c5b888fec26fedb1419b1aa606fa48e9eaa536b4f6dd03','749ffa0e8def7ed67c6aab0b29f9a790923db5ebc3848a1559e05b5338c8bc9e']],
 ['mixed-recovery',mixed,100,['696fff8af031f6f7ee147d3c70ea5c78b8ec2a0088d7ceb375264707be2cbffe','1efdd905049f0b4da1d4a45129a77ee19616442db8f0c3c47542a3f297b565dd','925b35b87940109957c64c4c9b4e17532bdd10ad550dad22081008c7f0617e41']],
 ['thermal-long',base,400,['e9e3be861fd31aaeb35b00fe82424fac4043bc77b52c5606a0acca69b4e6aa7f','dd882d03c26edb3cc91c1d82bf91ff510cfae39a11a28a30f84f955064bb21bc','bcba269d18c789bcd61ef04ce446cc1041694aac3b29232a5f04f87865828392']],
 ['mixed-long',mixed,600,['fef0b4d05978a109c1e94143b64c85442d667049cdbb127d6fe23cc198bdcd11','755254116e164cfc0d7b18fe2eb7d042fe49b207b056b748520c2c02e137ee65','b86fbf7a0ba653a9d2b1616b4cb523ca963525f482251248bf17d05cc34e1353']]
];
export const budgets=[
 {chunkSize:64,hotCount:64,codec:'gzip-v1'},
 {chunkSize:128,hotCount:128,codec:'tuple-gzip-v1'},
 {chunkSize:512,hotCount:256,codec:'tuple-gzip-v1'},
 {chunkSize:128,hotCount:128,codec:'json-v1'}
];
function captureEvents(options,ticks,policy){
 const w=make(options,policy),events=[...w.history.query()],old=w.history.append;
 const start=totals(w.physicalInventory.snapshot());
 w.history.append=function(q){const r=old.call(this,q);events.push(r);return r;};
 try{for(let i=0;i<ticks;i++)stepWorld(w);}finally{delete w.history.append;}
 assert.deepEqual(w.history.query(),events.slice(-w.history.capacity));
 const end=totals(w.physicalInventory.snapshot());assert.deepEqual(end.mass,start.mass);
 assert.ok(Math.abs(end.energy-start.energy)<=1e-12*start.energy);
 const s=snapshot(w);return {events,digest:hash(s),worldBytes:Buffer.byteLength(s),samples:w.physicalInventory.snapshot().samples.length};
}
export function benchmarkEventArchives(){
 const out=[];
 for(const [label,options,ticks,expected] of scenarios){
  for(const [i,policy] of [false,eager,conservative].entries()){
   const mode=['off','eager','conservative'][i],id=label+':'+mode;
   const capture=captureEvents(options,ticks,policy);
   assert.equal(capture.digest,expected[i],'merged fixture digest changed');
   // Long scenarios receive every budget; short ones one representative.
   for(const settings of ticks>=400?budgets:[budgets[1]]){
    const r=time(()=>buildStream(id,'events',capture.events,settings)),p=r.value;
    const dec=time(()=>openStream(JSON.parse(JSON.stringify(p.archive)),p.root)),opened=dec.value;
    assert.deepEqual(opened.rows,capture.events);
    const filter={fromTick:Math.max(0,ticks-10),toTick:ticks,kind:'biology.water_lost'};
    const expectedQuery=capture.events.filter(e=>e.tick>=filter.fromTick&&e.tick<=filter.toTick&&e.kind===filter.kind);
    const q=time(()=>{let result;for(let n=0;n<20;n++)result=opened.query(filter);return result;});
    assert.deepEqual(q.value.matches,expectedQuery);
    const linear=time(()=>{let result;for(let n=0;n<20;n++)result=capture.events.filter(e=>e.tick>=filter.fromTick&&e.tick<=filter.toTick&&e.kind===filter.kind);return result;});
    assert.deepEqual(linear.value,expectedQuery);
    const row={label,mode,...settings,events:capture.events.length,digest:capture.digest,samples:capture.samples,worldBytes:capture.worldBytes,
     originalBytes:bytes(capture.events),archiveBytes:bytes(p.archive),manifestBytes:bytes(p.archive.manifest),
     coldPayloadBytes:p.archive.chunks.filter(c=>c.header.first<=p.archive.manifest.coldCount).reduce((n,c)=>n+c.header.payloadBytes,0),
     hotPayloadBytes:p.archive.chunks.filter(c=>c.header.first>p.archive.manifest.coldCount).reduce((n,c)=>n+c.header.payloadBytes,0),
     chunks:p.archive.chunks.length,encodeMs:p.encodeMs,compressionMs:p.compressionMs,buildMs:r.ms,
     decompressionMs:opened.decompressionMs,decodeMs:opened.decodeMs,openMs:dec.ms,query20Ms:q.ms,linear20Ms:linear.ms,
     queryChunks:q.value.visited,queryEvents:q.value.matches.length,archiveRoot:p.root};
    out.push(row);console.log('GAIA_PHYSICAL_HISTORY_EVENTS '+JSON.stringify(row));
   }
  }
 }
 return out;
}
export function benchmarkEvidence(captured,settings){
 const p=time(()=>buildEvidence(captured,settings)),r=p.value;
 const d=time(()=>openEvidence(JSON.parse(JSON.stringify(r.archive)),r.root)),v=d.value;
 assert.deepEqual(v.records,captured.records);
 assert.deepEqual(v.reconstructed,captured.end.state.inventory);
 const row={streamId:captured.start.state.streamId,...settings,tick:captured.end.state.tick,
  records:Object.fromEntries(Object.entries(captured.records).map(([k,v])=>[k,v.length])),
  unencodedBytes:bytes(captured),archiveBytes:r.bytes,root:r.root,
  checkpointBytes:bytes([r.archive.start,r.archive.midpoint,r.archive.end]),
  streamBytes:Object.fromEntries(Object.entries(r.archive.streams).map(([k,v])=>[k,bytes(v)])),
  buildMs:p.ms,encodeMs:r.encodeMs,compressionMs:r.compressionMs,openMs:d.ms,
  decodeMs:v.decodeMs,decompressionMs:v.decompressionMs,restoreMs:v.restoreMs,
  referenceMs:v.referenceMs,reconstructionMs:v.reconstructionMs,midpoint:v.midpoint,
  inventoryDigest:digest(v.reconstructed),samples:v.reconstructed.samples.length,revision:v.reconstructed.revision,
  nextSampleId:v.reconstructed.nextSampleId,mass:totals(v.reconstructed).mass,energyErrorJ:v.energyErrorJ,
  retired:v.reference.retired.length,historicalRetired:v.reference.historicalRetired.length,failures:v.reference.failures,
  heatTransactions:v.records.transactions.filter(t=>t.heatOutputs?.length===2).length};
 console.log('GAIA_PHYSICAL_HISTORY_EVIDENCE '+JSON.stringify(row));return row;
}
// Separate controlled initial state: real privileged resource transfers
// into the hub before the initial checkpoint. No artificial heat endpoints.
export function positiveThermalWorld(options,policy){
 const w=make({...options,initialTemperatureC:{wood:10,stone:40}},policy);
 for(const material of ['wood','stone']){
  const d=w.deposits.find(d=>d.material===material&&d.amount>=1);assert.ok(d);
  const r=movePhysical(w,'deposit:'+d.id,'hub:'+w.hub.id,{wood:0,stone:0,[material]:1});assert.ok(r);
 }
 const edges=thermalContacts(w);assert.ok(edges.some(e=>{
  const a=w.physicalInventory.get(e.a),b=w.physicalInventory.get(e.b);
  return a.ownerId==='hub:'+w.hub.id&&a.temperatureC!==b.temperatureC;
 }));
 return w;
}
export function captureWithMidpoint(options,ticks,mid,policy,id,factory=make){
 const w=factory(options,policy),m=factory(options,policy);
 const full=captureEvidence(w,ticks,id),prefix=captureEvidence(m,mid,id);
 for(const k of ['events','transactions','calls','phases'])assert.deepEqual(full.records[k].slice(0,prefix.records[k].length),prefix.records[k]);
 return {...full,midpoint:prefix.end};
}
