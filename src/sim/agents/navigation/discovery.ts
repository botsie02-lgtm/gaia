/** Opt-in local survey policy. No World, cargo, source coordinates or route cache. */
import type { Position, Terrain } from '../../model.js';
import type { Observation } from '../../perception/index.js';
import type { MemorySnapshot } from '../../memory/index.js';
import type { Decision } from '../index.js';

const WORDS = 256; // 8192-bit approximate observation membership
const SECTORS = 64;
const VISITS = 256;
type Point = Readonly<Position>;
export interface DiscoveryGeometry { readonly width: number; readonly height: number }
export interface DiscoveryState {
  readonly version: 1;
  readonly observerId: number;
  readonly width: number;
  readonly height: number;
  readonly tick: number | null;
  readonly lastPosition: Point | null;
  readonly seen: readonly number[];
  readonly coverage: readonly number[];
  readonly attempts: readonly number[];
  readonly visits: readonly number[];
  readonly target: number | null;
  readonly targetAge: number;
  readonly bestDistance: number;
  readonly stagnant: number;
}
export interface DiscoveryPlan {
  readonly decision: Decision | null;
  readonly nextState: DiscoveryState;
  readonly estimatedNewEdges: number;
}
function integer(n: unknown, min: number, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < min || n > max)
    throw new RangeError('Invalid discovery integer');
  return n;
}
const point = (p: Point): Point => Object.freeze({x:p.x,y:p.y});
const key = (p: Point): string => p.x+':'+p.y;
const distance = (a: Point,b: Point): number => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const neighbors = (p: Point): Point[] => [{x:p.x+1,y:p.y},{x:p.x,y:p.y+1},{x:p.x-1,y:p.y},{x:p.x,y:p.y-1}];
function inside(p: Point,g: DiscoveryGeometry): boolean {
  return Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<g.width&&p.y<g.height;
}
function mix(n: number): number {
  n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}
function hash(p: Point): number {
  return mix(Math.imul(p.x,0x9e3779b1)^Math.imul(p.y,0x85ebca6b));
}
function indices(p: Point): readonly number[] {
  const h=hash(p); return [h%8192,mix(h^0x517cc1b7)%8192];
}
function likelySeen(bits: readonly number[],p: Point): boolean {
  return indices(p).every(i=>((bits[i>>>5]! >>> (i&31))&1)!==0);
}
function sector(p: Point,g: DiscoveryGeometry): number {
  return Math.min(7,Math.floor(p.y/g.height*8))*8+Math.min(7,Math.floor(p.x/g.width*8));
}
/** Uniform survey lattice spans the full public geometry, including edges.
 * This is not a passability map and its points do not imply resources. */
function waypoint(s: number,g: DiscoveryGeometry): Point {
  return {x:Math.round((s%8)*(g.width-1)/7),
    y:Math.round(Math.floor(s/8)*(g.height-1)/7)};
}
function sectorArea(s: number,g: DiscoveryGeometry): number {
  const x=s%8,y=Math.floor(s/8);
  return Math.max(1,(Math.ceil((x+1)*g.width/8)-Math.ceil(x*g.width/8))*
    (Math.ceil((y+1)*g.height/8)-Math.ceil(y*g.height/8)));
}
const freezeArray=(a:number[]):readonly number[]=>Object.freeze(a);
const zeros=(n:number):readonly number[]=>freezeArray(Array(n).fill(0));
export function createDiscoveryState(observerId:number,g:DiscoveryGeometry): DiscoveryState {
  integer(observerId,1);integer(g.width,1,0x7fffffff);integer(g.height,1,0x7fffffff);
  return Object.freeze({version:1,observerId,width:g.width,height:g.height,tick:null,lastPosition:null,
    seen:zeros(WORDS),coverage:zeros(SECTORS),attempts:zeros(SECTORS),visits:zeros(VISITS),
    target:null,targetAge:0,bestDistance:0,stagnant:0});
}
function validateState(value: unknown): DiscoveryState {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new TypeError('Invalid discovery state');
  const v=value as DiscoveryState;
  if(v.version!==1)throw new RangeError('Unknown discovery version');
  integer(v.observerId,1);integer(v.width,1,0x7fffffff);integer(v.height,1,0x7fffffff);
  if(v.tick!==null)integer(v.tick,0);
  if((v.tick===null)!==(v.lastPosition===null)||v.lastPosition!==null&&!inside(v.lastPosition,v))
    throw new RangeError('Invalid observation position');
  for(const [a,n,max] of [[v.seen,WORDS,0xffffffff],[v.coverage,SECTORS,65535],[v.attempts,SECTORS,255],[v.visits,VISITS,255]] as const){
    if(!Array.isArray(a)||a.length!==n)throw new RangeError('Invalid discovery state bound');
    for(const x of a)integer(x,0,max);
  }
  if(v.target!==null)integer(v.target,0,63);
  integer(v.targetAge,0,64);integer(v.bestDistance,0);integer(v.stagnant,0,16);
  if(v.target===null&&(v.targetAge!==0||v.bestDistance!==0||v.stagnant!==0))
    throw new RangeError('Invalid inactive survey target');
  if(v.tick===null&&(v.target!==null||[v.seen,v.coverage,v.attempts,v.visits].some(a=>a.some(x=>x!==0))))
    throw new RangeError('Unobserved state contains evidence');
  return v;
}
export function restoreDiscoveryState(value: unknown): DiscoveryState {
  const v=validateState(value);
  return Object.freeze({version:1,observerId:v.observerId,width:v.width,height:v.height,tick:v.tick,
    lastPosition:v.lastPosition===null?null:point(v.lastPosition),
    seen:freezeArray([...v.seen]),coverage:freezeArray([...v.coverage]),attempts:freezeArray([...v.attempts]),
    visits:freezeArray([...v.visits]),target:v.target,targetAge:v.targetAge,bestDistance:v.bestDistance,stagnant:v.stagnant});
}
/** Ingest actual local perception once per tick, including while other goals act.
 * No movement request itself counts as progress. The bitset never supplies terrain. */
export function observeDiscovery(previous: DiscoveryState,o: Observation): DiscoveryState {
  const s=validateState(previous);
  if(s.observerId!==o.observer.id||!inside(o.observer,s)||!Number.isSafeInteger(o.tick)||o.tick<0||
    s.tick!==null&&o.tick<=s.tick)throw new RangeError('Mismatched discovery observation');
  const seen=[...s.seen],coverage=[...s.coverage];
  for(const t of o.terrain){
    if(!inside(t,s))throw new RangeError('Observed tile outside geometry');
    if(!likelySeen(seen,t)){
      const i=sector(t,s);coverage[i]=Math.min(65535,coverage[i]!+1);
    }
    for(const i of indices(t))seen[i>>>5]=(seen[i>>>5]!|(1<<(i&31)))>>>0;
  }
  const epochs=s.tick===null?0:Math.min(8,Math.floor(o.tick/256)-Math.floor(s.tick/256));
  const visits=s.visits.map(v=>v>>epochs),attempts=s.attempts.map(v=>v>>epochs);
  const moved=s.lastPosition===null||key(s.lastPosition)!==key(o.observer);
  if(moved){const i=hash(o.observer)%VISITS;visits[i]=Math.min(255,visits[i]!+1);}
  let target=s.target,targetAge=s.targetAge,bestDistance=s.bestDistance,stagnant=s.stagnant;
  if(target!==null&&moved){
    targetAge=Math.min(64,targetAge+1);
    const d=distance(o.observer,waypoint(target,s));
    if(d<bestDistance){bestDistance=d;stagnant=0;}else stagnant=Math.min(16,stagnant+1);
  }
  if(target!==null&&(o.terrain.some(p=>key(p)===key(waypoint(target!,s)))||targetAge>=64||stagnant>=16)){
    target=null;targetAge=0;bestDistance=0;stagnant=0;
  }
  return Object.freeze({...s,tick:o.tick,lastPosition:point(o.observer),seen:freezeArray(seen),
    coverage:freezeArray(coverage),attempts:freezeArray(attempts),visits:freezeArray(visits),
    target,targetAge,bestDistance,stagnant});
}
interface Route {readonly p:Point;readonly first:Point|null;readonly length:number}
/** Call only for an eligible unknown-resource search alternative.
 * A geometric waypoint expresses a survey intention, never a resource sighting.
 * Return null when there is no safe known move. Controller owns arbitration. */
export function planDiscovery(o:Observation,m:MemorySnapshot,state:DiscoveryState):DiscoveryPlan {
  const s=validateState(state);
  if(s.tick!==o.tick||s.observerId!==o.observer.id||s.lastPosition===null||
    key(s.lastPosition)!==key(o.observer)||m.observerId!==s.observerId||
    m.lastObservationTick!==o.tick||m.entries.length>m.capacity)
    throw new RangeError('Discovery requires matching local observation and memory');
  const terrain=new Map<string,Terrain>();
  for(const e of m.entries)if(e.status!=='absent'&&e.value.kind==='terrain'&&inside(e.value,s))
    terrain.set(key(e.value),e.value.terrain);
  for(const p of o.terrain)terrain.set(key(p),p.terrain);
  const start:Route={p:o.observer,first:null,length:0},queue=[start],reachable=new Set([key(start.p)]);
  for(let i=0;i<queue.length;i++){
    const a=queue[i]!;
    for(const p of neighbors(a.p)){
      const k=key(p),t=terrain.get(k);
      if(!inside(p,s)||reachable.has(k)||!t||t==='water')continue;
      reachable.add(k);queue.push({p,first:a.first??p,length:a.length+1});
    }
  }
  if(queue.length===1||o.range===0)return Object.freeze({decision:null,nextState:s,estimatedNewEdges:0});
  let next=s;
  if(s.target===null){
    const visible=new Set(o.terrain.map(key));
    const candidates=Array.from({length:SECTORS},(_,i)=>i).filter(i=>!visible.has(key(waypoint(i,s))));
    if(!candidates.length)return Object.freeze({decision:null,nextState:s,estimatedNewEdges:0});
    // Prefer unsurveyed sectors and diversified long transects. Ties are
    // individual-ID dependent, never derived from source positions or seed.
    const score=(i:number):number=>{
      const p=waypoint(i,s),region=sector(p,s);
      return 100*Math.min(1,s.coverage[region]!/sectorArea(region,s))+
        (likelySeen(s.seen,p)?60:0)+18*s.attempts[i]!-0.45*distance(o.observer,p)+
        24*(mix(Math.imul(s.observerId,0x9e3779b1)^i)%1000)/1000;
    };
    candidates.sort((a,b)=>score(a)-score(b)||a-b);
    const target=candidates[0]!,attempts=[...s.attempts];
    attempts[target]=Math.min(255,attempts[target]!+1);
    next=Object.freeze({...s,target,attempts:freezeArray(attempts),
      targetAge:0,bestDistance:distance(o.observer,waypoint(target,s)),stagnant:0});
  }
  const goal=waypoint(next.target!,s);
  const gain=(p:Point):number=>neighbors(p).filter(n=>inside(n,s)&&!terrain.has(key(n))&&!likelySeen(s.seen,n)).length;
  const visit=(p:Point):number=>Math.min(16,s.visits[hash(p)%VISITS]!);
  const score=(r:Route):number=>3*distance(r.p,goal)+.8*r.length+
    2*visit(r.first!)+.7*visit(r.p)-1.5*gain(r.p);
  const routes=queue.slice(1).sort((a,b)=>score(a)-score(b));
  const chosen=routes[0]!;
  const decision:Decision=Object.freeze({intention:'Explore for unknown resource (survey)',
    action:Object.freeze({kind:'move',to:point(chosen.first!)})});
  return Object.freeze({decision,nextState:next,estimatedNewEdges:gain(chosen.p)});
}
