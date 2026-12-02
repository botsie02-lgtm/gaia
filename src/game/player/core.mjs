// @ts-check
/** @typedef {Readonly<{x:number,y:number}>} Point */
/** @typedef {Readonly<{x:number,y:number,zoom:number}>} Camera */
/** @typedef {Readonly<{width:number,height:number}>} Size */
/** @typedef {'north'|'south'|'west'|'east'} Direction */
/** @typedef {{kind:'move',direction:Direction}|{kind:'pickup'|'drop'|'interact',targetId:string}|{kind:'throw',targetId:string,direction:Point}} Command */
/** @typedef {Readonly<{schemaVersion:1,sessionId:string,actorId:string,requestId:string,sequence:number,command:Command}>} Intent */
/** @typedef {Readonly<{sessionId:string,requestId:string,sequence:number,status:'pending'|'rejected'|'unsupported'|'fixture-applied',authority:'none',reason:string}>} FixtureOutcome */
/** @typedef {Readonly<{sessionId:string,requestId:string,sequence:number,status:'committed',authority:'simulation',tick:number,eventId:number}>} AuthoritativeCommit */
/** @typedef {FixtureOutcome|AuthoritativeCommit} Outcome */
/** @typedef {Readonly<{id:string,kind:'actor'|'entity'|'stone'|'tree',position:Point,carried:boolean}>} FixtureObject */
export const TILE = 16;
export const SIZE = Object.freeze({width:40,height:26});
export const ACTOR = 'fixture:actor';
export const STONE = 'fixture:stone-a';
export const VIEW = Object.freeze({width:640,height:416});
/** @param {Point} p */
const point = p => Object.freeze({x:p.x,y:p.y});
/** @param {Point} p */
const finitePoint = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
/** @param {number} n @param {number} lo @param {number} hi */
const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
/** @param {Camera} c */
function scale(c) { if(![1,2,3,4].includes(c.zoom)||!finitePoint(c)) throw new RangeError('Invalid camera'); return TILE*c.zoom; }
/** @param {Point} p @param {Camera} c @param {Size} [view] */
export function worldToScreen(p,c,view=VIEW) { const s=scale(c); return {x:(p.x-c.x)*s+view.width/2,y:(p.y-c.y)*s+view.height/2}; }
/** @param {Point} p @param {Camera} c @param {Size} [view] */
export function screenToWorld(p,c,view=VIEW) { const s=scale(c); return {x:(p.x-view.width/2)/s+c.x,y:(p.y-view.height/2)/s+c.y}; }
/** @param {Point} client @param {{left:number,top:number,width:number,height:number}} rect @param {Size} [view] */
export function clientToScreen(client,rect,view=VIEW) {
  if(!(rect.width>0&&rect.height>0)) throw new RangeError('Empty canvas');
  return {x:(client.x-rect.left)*view.width/rect.width,y:(client.y-rect.top)*view.height/rect.height};
}
/** @param {Camera} c @param {Point} delta */
export function panCamera(c,delta) { const s=scale(c); return {x:c.x-delta.x/s,y:c.y-delta.y/s,zoom:c.zoom}; }
/** @param {Camera} c @param {number} zoom @param {Point} anchor @param {Size} [view] */
export function zoomCamera(c,zoom,anchor,view=VIEW) {
  const before=screenToWorld(anchor,c,view); const next={...c,zoom:clamp(Math.round(zoom),1,4)};
  const after=screenToWorld(anchor,next,view); return {...next,x:next.x+before.x-after.x,y:next.y+before.y-after.y};
}
/** @param {Camera} c @param {Point} target */
export function trackCamera(c,target) { return {...c,x:target.x,y:target.y}; }
/** @param {Point} origin @param {Point} target @returns {Point|null} */
export function aimDirection(origin,target) {
  const x=target.x-origin.x,y=target.y-origin.y,n=Math.hypot(x,y);
  return n>0&&Number.isFinite(n)?point({x:x/n,y:y/n}):null;
}
/** @param {readonly FixtureObject[]} objects @param {Point} world */
export function selectAt(objects,world) {
  return objects.filter(o=>!o.carried&&Math.floor(o.position.x)===Math.floor(world.x)&&Math.floor(o.position.y)===Math.floor(world.y))
    .sort((a,b)=>Number(a.kind==='actor')-Number(b.kind==='actor')||(a.id<b.id?-1:a.id>b.id?1:0))[0]?.id??null;
}
/** @param {readonly FixtureObject[]} objects @param {string|null} current */
export function cycleTarget(objects,current) {
  const ids=objects.filter(o=>!o.carried).map(o=>o.id).sort();
  return ids.length?ids[(ids.indexOf(current??'')+1)%ids.length]??null:null;
}
/** @type {Readonly<Record<Direction,Point>>} */
export const DELTA=Object.freeze({north:point({x:0,y:-1}),south:point({x:0,y:1}),west:point({x:-1,y:0}),east:point({x:1,y:0})});
/** @param {Point} p */
export function walkable(p) { return p.x>=0&&p.x<SIZE.width&&p.y>=0&&p.y<SIZE.height&&!(p.x>=29&&p.y>=3&&p.y<=16); }
/** @param {string} id @param {FixtureObject['kind']} kind @param {Point} p @param {boolean} [carried] @returns {FixtureObject} */
const object=(id,kind,p,carried=false)=>Object.freeze({id,kind,position:point(p),carried});
/** @returns {FixtureObject[]} */
function initialObjects(){return [object(ACTOR,'actor',{x:9,y:10}),object(STONE,'stone',{x:10,y:10}),object('fixture:stone-b','stone',{x:15,y:13}),object('fixture:tree','tree',{x:13,y:7}),object('fixture:visitor','entity',{x:17,y:9})];}
/** @param {Point} a @param {Point} b */
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
/** @param {Intent} i @param {FixtureOutcome['status']} status @param {string} reason @returns {FixtureOutcome} */
const result=(i,status,reason)=>Object.freeze({sessionId:i.sessionId,requestId:i.requestId,sequence:i.sequence,status,authority:'none',reason});
/** @param {Command} c @returns {boolean} */
function validCommand(c){
  if(!c||typeof c!=='object')return false;
  if(c.kind==='move')return Object.hasOwn(DELTA,c.direction);
  if(!['pickup','drop','throw','interact'].includes(c.kind)||typeof c.targetId!=='string'||!c.targetId)return false;
  return c.kind!=='throw'||(finitePoint(c.direction)&&Math.abs(Math.hypot(c.direction.x,c.direction.y)-1)<1e-9);
}
/** @param {Command} c @returns {Command} */
function copyCommand(c){return Object.freeze(c.kind==='move'?{kind:c.kind,direction:c.direction}:c.kind==='throw'?{kind:c.kind,targetId:c.targetId,direction:point(c.direction)}:{kind:c.kind,targetId:c.targetId});}
/** A closed, non-authoritative transport. No World, executor, ledger, inventory or skill reference. */
export class FixtureTransport {
  #generation=1; #high=0;
  /** @type {Intent[]} */ #queue=[];
  /** @type {FixtureOutcome[]} */ #log=[];
  /** @type {Intent[]} */ #intents=[];
  #objects=initialObjects();
  /** @type {{from:Point,to:Point}|null} */ #lastThrow=null;
  get sessionId(){return 'fixture:session:'+this.#generation;}
  get snapshot(){return Object.freeze({mode:'prototype',sessionId:this.sessionId,objects:Object.freeze([...this.#objects]),lastThrow:this.#lastThrow});}
  get outcomes(){return Object.freeze([...this.#log]);}
  get intents(){return Object.freeze([...this.#intents]);}
  get pendingCount(){return this.#queue.length;}
  /** @param {FixtureOutcome} o */
  #record(o){this.#log.push(o);if(this.#log.length>256)this.#log.shift();return o;}
  /** @param {Command} command @returns {FixtureOutcome} */
  issue(command){const sequence=this.#high+1;return this.submit({schemaVersion:1,sessionId:this.sessionId,actorId:ACTOR,requestId:this.sessionId+':'+sequence,sequence,command});}
  /** @param {Intent} i @returns {FixtureOutcome} */
  submit(i){
    if(i.sessionId!==this.sessionId)return this.#record(result(i,'rejected','stale session'));
    if(i.schemaVersion!==1||i.actorId!==ACTOR||!Number.isSafeInteger(i.sequence)||i.sequence<1||i.requestId!==i.sessionId+':'+i.sequence)return this.#record(result(i,'rejected','invalid envelope'));
    if(i.sequence<=this.#high)return this.#record(result(i,'rejected','duplicate or out-of-order request'));
    if(!validCommand(i.command))return this.#record(result(i,'rejected','invalid command'));
    if(this.#queue.length>=128)return this.#record(result(i,'rejected','queue full'));
    const copy=Object.freeze({schemaVersion:/** @type {const} */(1),sessionId:i.sessionId,actorId:i.actorId,requestId:i.requestId,sequence:i.sequence,command:copyCommand(i.command)});this.#high=i.sequence;this.#queue.push(copy);this.#intents.push(copy);if(this.#intents.length>256)this.#intents.shift();
    return this.#record(result(copy,'pending','queued in fixture'));
  }
  /** @returns {readonly FixtureOutcome[]} */
  drain(){const queue=this.#queue;this.#queue=[];return Object.freeze(queue.map(i=>this.#record(this.#apply(i))));}
  /** @returns {readonly FixtureOutcome[]} */
  reset(){const rejected=this.#queue.map(i=>result(i,'rejected','session reset'));this.#generation++;this.#high=0;this.#queue=[];this.#intents=[];this.#log=[];this.#objects=initialObjects();this.#lastThrow=null;return Object.freeze(rejected);}
  /** @param {FixtureObject} next */
  #replace(next){this.#objects=this.#objects.map(o=>o.id===next.id?next:o);}
  /** @param {Intent} i @returns {FixtureOutcome} */
  #apply(i){
    const c=i.command,actor=this.#objects.find(o=>o.id===ACTOR);if(!actor)throw new Error('Missing fixture actor');
    const reject=(/** @type {string} */ why)=>result(i,'rejected',why);
    const done=(/** @type {string} */ why)=>result(i,'fixture-applied',why);
    if(c.kind==='move'){
      const d=DELTA[c.direction],p={x:actor.position.x+d.x,y:actor.position.y+d.y};if(!walkable(p))return reject('blocked fixture tile');
      this.#replace(object(ACTOR,'actor',p));for(const o of this.#objects)if(o.carried)this.#replace(object(o.id,o.kind,p,true));return done('fixture movement');
    }
    if(c.kind==='interact')return result(i,'unsupported','real interaction authority unavailable');
    const target=this.#objects.find(o=>o.id===c.targetId);
    if(!target||target.kind!=='stone')return reject('target is not a fixture stone');
    if(c.kind==='pickup'){
      if(target.carried||this.#objects.some(o=>o.carried)||distance(actor.position,target.position)>1)return reject('stone unavailable, hands full or out of reach');
      this.#replace(object(target.id,'stone',actor.position,true));return done('fixture pickup');
    }
    if(!target.carried)return reject('stone is not carried');
    if(c.kind==='drop'){this.#replace(object(target.id,'stone',actor.position));return done('fixture drop');}
    if(c.kind==='throw'){
      // Illustrative endpoint only. No physical velocity, energy, collision, damage or practice.
      const from=actor.position;let to=from;
      for(let n=1;n<=5;n++){const p={x:from.x+Math.round(c.direction.x*n),y:from.y+Math.round(c.direction.y*n)};if(!walkable(p))break;to=point(p);}
      if(distance(from,to)===0)return reject('no fixture landing tile');
      this.#replace(object(target.id,'stone',to));this.#lastThrow=Object.freeze({from,to});return done('fixture throw endpoint');
    }
    return result(i,'unsupported','unsupported fixture command');
  }
}
