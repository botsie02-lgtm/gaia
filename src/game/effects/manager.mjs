// Original GAIA presentation primitives. No simulation dependencies.
export const KINDS = Object.freeze(['water','splash','dust','rain','fire','ember','smoke',
  'projectile','impact','light','shadow','field','distortion']);
export const LIMITS = Object.freeze({low:96, medium:256, high:512});
const specs = {
  water:[8,900,8,0], splash:[18,650,32,48], dust:[12,620,18,0],
  rain:[48,700,16,0], fire:[16,700,9,0], ember:[10,1100,14,0],
  smoke:[12,1500,8,0], projectile:[1,600,0,0], impact:[20,450,48,0],
  light:[1,900,0,0], shadow:[1,900,0,0], field:[24,1100,16,0],
  distortion:[12,850,12,0],
};
const finite = (n, max=1e6) => typeof n==='number' && Number.isFinite(n) && Math.abs(n)<=max;
const point = p => p && finite(p.x) && finite(p.y);
const id = n => Number.isSafeInteger(n) && n>=0;
const session = s => typeof s==='string' && s.length>0 && s.length<=128;
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
export function interpolatePoint(a,b,t) {
  if (!point(a)||!point(b)||!finite(t)) throw new RangeError('Invalid interpolation');
  t=clamp(t,0,1);
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}
export class EffectManager {
  #particles=[]; #seed=1; #now=0; #last=0; #session=''; #quality='medium';
  #density=1; #reduced=false; #budget=0;
  constructor(settings={}) { this.configure(settings); }
  configure({quality=this.#quality,density=this.#density,reducedMotion=this.#reduced}={}) {
    if (typeof quality!=='string'||!Object.hasOwn(LIMITS,quality)||!finite(density,1)||density<0||
        typeof reducedMotion!=='boolean') throw new RangeError('Invalid effect settings');
    const changed = reducedMotion!==this.#reduced;
    this.#quality=quality; this.#density=density; this.#reduced=reducedMotion;
    if (changed||density===0) this.#particles=[];
    this.#particles.length=Math.min(this.#particles.length,this.capacity);
    this.#budget=Math.min(this.#budget,this.capacity);
  }
  get capacity() { return this.#reduced?Math.min(32,LIMITS[this.#quality]):LIMITS[this.#quality]; }
  get size() { return this.#particles.length; }
  get cursor() { return this.#last; }
  get now() { return this.#now; }
  reset(worldSessionId,lastEventId=0) {
    if (!session(worldSessionId)||!id(lastEventId)) throw new RangeError('Invalid session/cursor');
    this.#session=worldSessionId; this.#last=lastEventId; this.#now=0;
    this.#particles=[]; this.#seed=1; this.#budget=this.capacity;
  }
  advance(nowMs) {
    if (!Number.isFinite(nowMs)||nowMs<this.#now||nowMs>Number.MAX_SAFE_INTEGER)
      throw new RangeError('Invalid presentation time');
    if (nowMs>this.#now) this.#budget=this.capacity;
    this.#now=nowMs;
    this.#particles=this.#particles.filter(p=>nowMs-p.born<p.life);
  }
  #random() {
    this.#seed=(Math.imul(this.#seed,1664525)+1013904223)>>>0;
    return this.#seed/4294967296;
  }
  // Preview-only callers may emit any visual kind. Explicit reset required.
  emit(kind,origin,end) {
    if (!this.#session||!KINDS.includes(kind)||!point(origin)||
        (kind==='projectile'&&!point(end))) return 0;
    if (this.#density===0) return 0;
    const [count,life,speed,gravity]=specs[kind];
    const staticOnly=this.#reduced;
    // No moving rain, trails or smoke in reduced motion; a static marker
    // represents transient actions, including projectiles, without travel.
    if (staticOnly && ['rain','smoke','ember','water'].includes(kind)) return 0;
    const n=Math.min(staticOnly?1:Math.max(1,Math.floor(count*this.#density)),
      this.capacity-this.size,this.#budget);
    for (let i=0;i<n;i++) {
      const angle=this.#random()*Math.PI*2, v=speed*(.35+.65*this.#random());
      const x=origin.x+(kind==='rain'?(this.#random()-.5)*104:kind==='water'?(this.#random()-.5)*72:0);
      const y=origin.y+(kind==='rain'?(this.#random()-.5)*36:0);
      const p={kind,x,y,ex:kind==='projectile'?end.x:x,ey:kind==='projectile'?end.y:y,
        vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,gravity,
        born:this.#now,life:staticOnly?250:life*(.7+.3*this.#random()),
        variant:this.#random(),staticOnly};
      this.#particles.push(p);
    }
    this.#budget-=n;
    return n;
  }
  // All ledger IDs, including unsupported/rejected events, must be delivered in
  // order. The controller supplies detached event-time positions, never live World.
  ingest(e) {
    if (!e||e.worldSessionId!==this.#session||!session(e.worldSessionId)||
        !id(e.eventId)||e.eventId===0) return 'invalid';
    if (e.eventId<=this.#last) return 'duplicate';
    if (e.eventId!==this.#last+1) {
      this.#last=e.eventId; this.#particles=[]; return 'gap';
    }
    this.#last=e.eventId;
    if (!Number.isFinite(e.observedAtMs)||e.observedAtMs<0||e.observedAtMs>this.#now)
      return 'invalid';
    if (this.#now-e.observedAtMs>1000) return 'expired';
    if (e.outcome!=='committed') return 'ignored';
    // Existing ledger success kinds only. No inferred weather, combustion,
    // projectile or magic events; those require future authority contracts.
    if (!['resource.harvested','stockpile.delivered','structure.built'].includes(e.kind))
      return 'unsupported';
    if (!point(e.position)) return 'invalid';
    return this.emit('dust',e.position)>0?'emitted':'budget';
  }
  // Returns detached drawing values. No coordinate writeback, collision or
  // damage callback. Interpolation uses the presentation clock only.
  frame() {
    return this.#particles.map(p=>{
      const age=this.#now-p.born, t=clamp(age/p.life,0,1), s=age/1000;
      let x=p.x,y=p.y;
      if (!p.staticOnly) {
        if (p.kind==='projectile') {
          x=p.x+(p.ex-p.x)*t; y=p.y+(p.ey-p.y)*t-12*Math.sin(Math.PI*t);
        } else {
          x+=p.vx*s; y+=p.vy*s+.5*p.gravity*s*s;
          if (['fire','ember','smoke'].includes(p.kind)) y-=s*18;
          if (p.kind==='rain') {x+=s*5;y+=s*65;}
        }
      }
      return {kind:p.kind,x,y,t,alpha:p.staticOnly?.7:1-t,variant:p.variant,
        staticOnly:p.staticOnly};
    });
  }
}
