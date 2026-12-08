// Evaluator-only arithmetic and evidence fixtures. Not an ICCC agent/policy.
// The exact Q/L/count choices here are a proposed review vector, not approval.
import assert from 'node:assert/strict';
export const Q=1024n,L=1024n,COUNT_CAP=4096n;
const sum=a=>a.reduce((x,y)=>x+y,0n);
export function distribution(counts){
 assert.ok(counts.length>=2&&counts.length<=4&&counts.every(n=>typeof n==='bigint'&&n>=0n)&&sum(counts)<=COUNT_CAP);
 const weights=counts.map(n=>n+1n),den=sum(weights),numerators=weights.map(n=>n*Q);
 const out=numerators.map(n=>n/den);
 const order=weights.map((_,i)=>i).sort((a,b)=>{const x=numerators[a]%den,y=numerators[b]%den;return x>y?-1:x<y?1:a-b;});
 const left=Number(Q-sum(out));for(let j=0;j<left;j++)out[order[j]]++;
 return out;
}
export function brier(p,label){
 assert.ok(Number.isInteger(label)&&label>=0&&label<p.length&&sum(p)===Q&&p.every(x=>x>=0n));
 const numerator=sum(p.map((x,i)=>(x-(i===label?Q:0n))**2n)),denominator=2n*Q*Q;
 return {numerator,denominator,lossQ:(2n*numerator*L+denominator)/(2n*denominator)};
}
// Pure retrospective label-sequence oracle. It does not choose labels/actions,
// maintain agent state, generate evidence or expose a production API.
export function referenceTrace(labels,K){
 assert.ok(Number.isInteger(K)&&K>=2&&K<=4);let counts=Array(K).fill(0n),rows=[];
 for(const y of labels){
  if(y===null){rows.push({censored:true,counts:[...counts]});continue;}
  const pre=[...counts],p=distribution(pre),loss=brier(p,y);
  if(sum(counts)===COUNT_CAP)counts=counts.map(n=>n/2n); // explicit proposed ordering: score pre-update then halve, then increment
  counts[y]++;
  rows.push({censored:false,pre,p,loss,post:[...counts]});
 }
 return rows;
}
export function progress(losses){
 assert.ok(losses.length===16&&losses.every(x=>typeof x==='bigint'&&x>=0n&&x<=L));
 const numerator=sum(losses.slice(0,8))-sum(losses.slice(8)),denominator=8n*L;
 return {signedNumerator:numerator,denominator,nonnegativeNumerator:numerator>0n?numerator:0n};
}
// Independently reconcile a fabricated evaluator ticket. Match actual legal
// executor outcome and later permitted observation, never absence by occlusion.
export function classifyTicket(ticket,outcome,observation,context){
 if(ticket.owner!==context.owner||outcome.owner!==context.owner||(observation&&observation.owner!==context.owner)||
    ticket.scope!==context.scope||outcome.scope!==context.scope||(observation&&observation.scope!==context.scope))return 'foreign';
 if(outcome.sequence!==ticket.sequence||outcome.tick!==ticket.tick||outcome.request!==ticket.request||
    outcome.originEvidence!==ticket.originEvidence)return 'unmatched';
 if(outcome.actual!==ticket.request)return 'censored';
 if(ticket.family==='local-move'){
  if(outcome.status==='committed'&&outcome.endpoint===ticket.endpoint)return 0;
  if(outcome.status==='rejected'&&outcome.actualExecutor===true)return 1;
  return 'censored';
 }
 if(ticket.family!=='source-recheck')return 'censored';
 if(outcome.status!=='committed'||outcome.endpoint!==ticket.endpoint||!observation)return 'censored';
 if(observation.tick!==ticket.expectedTick)return 'unmatched';
 if(observation.target!==ticket.target||!observation.visible||!observation.kindIncluded)return 'censored';
 if(observation.present===false)return 2;
 if(observation.present!==true||observation.eligible!==true||observation.profile!==ticket.profile||
    typeof observation.stockQ!=='bigint'||observation.stockQ<0n||typeof ticket.doseQ!=='bigint'||ticket.doseQ<=0n)return 'censored';
 return observation.stockQ>=ticket.doseQ?0:1;
}
// Evaluator retains complete semantic facts outside policy; temporal samples
// can train without duplicating a discovery. Not a bounded agent store.
export function evaluateEvidence(records,owner,scope){
 const seenStamps=new Set(),seenFacts=new Set();let last=-1,accepted=0,novel=0,duplicates=0;
 for(const r of records){
  assert.equal(r.owner,owner);assert.equal(r.scope,scope);
  assert.ok(Number.isSafeInteger(r.tick)&&r.tick>=last,'out-of-order');last=r.tick;
  assert.ok(r.visible&&['present','absent'].includes(r.value),'unverified fact');
  const stamp=JSON.stringify([r.tick,r.index,r.target,r.value]),fact=JSON.stringify([r.target,r.value]);
  if(seenStamps.has(stamp)){duplicates++;continue;}seenStamps.add(stamp);accepted++;
  if(!seenFacts.has(fact)){seenFacts.add(fact);novel++;}
 }
 return {accepted,novel,duplicates};
}
