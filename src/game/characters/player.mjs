// Pure presentation clock. No World, browser, timers or action execution.
export const DIRECTIONS = Object.freeze(['south','west','east','north']);
export const ACTIONS = Object.freeze(['idle','walk','run','sit','rest','eat','drink','pickup','carry','aim','throw']);
const integer = n => Number.isSafeInteger(n);
const fail = message => { throw new RangeError(message); };
const own = (o,k) => Object.hasOwn(o,k);
const deepFreeze = o => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    for (const v of Object.values(o)) deepFreeze(v);
    Object.freeze(o);
  }
  return o;
};
/** Validate a detached v1 manifest; an invalid atlas is never silently used. */
export function validateManifest(input) {
  const m = JSON.parse(JSON.stringify(input));
  if (!m || m.schemaVersion !== 1 || m.frameWidth !== 16 || m.frameHeight !== 24 ||
      m.anchor?.x !== 8 || m.anchor?.y !== 23) fail('Unsupported manifest geometry/version');
  if (!integer(m.sheetWidth) || !integer(m.sheetHeight) ||
      m.sheetWidth <= 0 || m.sheetHeight <= 0 || m.sheetWidth%16 || m.sheetHeight%24 ||
      !integer(m.frameCount) || m.frameCount <= 0 ||
      m.frameCount > (m.sheetWidth/16)*(m.sheetHeight/24)) fail('Invalid sheet size/count');
  if (!Array.isArray(m.directions) || m.directions.length !== 4 ||
      DIRECTIONS.some(d => !m.directions.includes(d))) fail('Invalid directions');
  if (!Array.isArray(m.appearances) || m.appearances.length === 0) fail('Missing appearances');
  const ids=new Set();
  for (const a of m.appearances) {
    if (!a || typeof a.id !== 'string' || !/^characters\/[a-z0-9-]+$/.test(a.id) ||
        ids.has(a.id) || typeof a.label !== 'string' || !a.label.trim() ||
        typeof a.path !== 'string' || !/^\/game\/characters\/[a-z0-9-]+\.png$/.test(a.path) ||
        typeof a.source !== 'string' || !a.source.trim() ||
        typeof a.license !== 'string' || !a.license.trim()) fail('Invalid appearance/provenance');
    ids.add(a.id);
  }
  if (!m.clips || typeof m.clips !== 'object' || !own(m.clips,'idle')) fail('Missing idle fallback');
  const used=new Set();
  for (const [action,c] of Object.entries(m.clips)) {
    if (!ACTIONS.includes(action) || !c || typeof c.loop !== 'boolean' ||
        !['prototype','state-visual','outcome-visual'].includes(c.status) ||
        !c.directions || Object.keys(c.directions).length === 0) fail('Invalid clip');
    if (['run','sit','pickup','aim','throw'].includes(action) && c.status !== 'prototype') fail('Prototype mislabeled');
    for (const [direction,frames] of Object.entries(c.directions)) {
      if (!DIRECTIONS.includes(direction) || !Array.isArray(frames) || !frames.length) fail('Invalid direction/frames');
      let total=0;
      for (const f of frames) {
        if (!f || f.w!==16 || f.h!==24 || !integer(f.x) || !integer(f.y) ||
            f.x<0 || f.y<0 || f.x%16 || f.y%24 || f.x+f.w>m.sheetWidth || f.y+f.h>m.sheetHeight ||
            !integer(f.durationMs) || f.durationMs<=0) fail('Invalid frame bounds/duration');
        total+=f.durationMs;
        if (!integer(total)) fail('Duration overflow');
        const key=f.x+':'+f.y;
        if (used.has(key)) fail('Duplicate atlas frame');
        used.add(key);
      }
    }
  }
  if (used.size!==m.frameCount) fail('Frame count mismatch');
  if (DIRECTIONS.some(d=>!own(m.clips.idle.directions,d))) fail('Idle must have four directions');
  return deepFreeze(m);
}
export function directionFromDelta(dx,dy,previous='south') {
  if (!Number.isFinite(dx)||!Number.isFinite(dy)) fail('Nonfinite direction delta');
  if (!DIRECTIONS.includes(previous)) previous='south';
  if (dx===0&&dy===0) return previous;
  return Math.abs(dx)>Math.abs(dy) ? (dx>0?'east':'west') : (dy>0?'south':'north');
}
/** Read only actual completed outcomes. No decision/intention parameter.
 * Caller must supply current completed tick and detached cargo/position evidence.
 * A committed harvest is NOT generic pickup. Feed/drink require their receipts.
 */
export function selectObservedClip({tick,agentId,outcome,carrying=false}={}) {
  if (!integer(tick)||tick<0||!integer(agentId)||agentId<=0) return 'idle';
  if (!outcome || outcome.tick!==tick || outcome.agentId!==agentId || outcome.status!=='succeeded') return 'idle';
  switch(outcome.kind) {
    case 'move': return carrying===true?'carry':'walk';
    case 'rest': return 'rest';
    case 'feed': return outcome.feeding?'eat':'idle';
    case 'drink': return outcome.drinking?'drink':'idle';
    case 'idle': return 'idle';
    default: return 'idle';
  }
}
export class AnimationPlayer {
  #m; #appearance; #action; #direction; #requested; #elapsed=0;
  constructor(manifest) { this.#m=validateManifest(manifest); this.reset(); }
  reset() {
    this.#appearance=this.#m.appearances[0].id;
    this.#action='idle';this.#direction='south';this.#requested='idle';this.#elapsed=0;
    return this.frame();
  }
  /** Selecting the same resolved clip preserves playback; restart is explicit. */
  select({appearance=this.#appearance,action=this.#requested,direction=this.#direction,restart=false}={}) {
    const app=this.#m.appearances.find(a=>a.id===appearance)??this.#m.appearances[0];
    const dir=DIRECTIONS.includes(direction)?direction:'south';
    const requested=typeof action==='string'?action:'idle';
    const resolved=own(this.#m.clips,requested)&&own(this.#m.clips[requested].directions,dir)?requested:'idle';
    if (restart||app.id!==this.#appearance||resolved!==this.#action||dir!==this.#direction) this.#elapsed=0;
    this.#appearance=app.id;this.#action=resolved;this.#direction=dir;this.#requested=requested;
    return this.frame();
  }
  /** A caller-supplied display delta; never a simulation time step. */
  advance(deltaMs) {
    if (!Number.isFinite(deltaMs)||deltaMs<0) fail('Invalid elapsed milliseconds');
    const c=this.#m.clips[this.#action];
    const total=c.directions[this.#direction].reduce((a,f)=>a+f.durationMs,0);
    this.#elapsed=c.loop ? (this.#elapsed+deltaMs%total)%total : Math.min(total,this.#elapsed+deltaMs);
    return this.frame();
  }
  frame() {
    const c=this.#m.clips[this.#action], frames=c.directions[this.#direction];
    let remaining=this.#elapsed,index=0;
    while(index<frames.length-1&&remaining>=frames[index].durationMs) remaining-=frames[index++].durationMs;
    const total=frames.reduce((a,f)=>a+f.durationMs,0);
    return Object.freeze({appearance:this.#appearance, action:this.#action, requested:this.#requested,
      fallback:this.#action!==this.#requested, direction:this.#direction, status:c.status,
      rect:frames[index], index, elapsedMs:this.#elapsed, durationMs:total, loop:c.loop,
      finished:!c.loop&&this.#elapsed>=total, anchor:this.#m.anchor,
      path:this.#m.appearances.find(a=>a.id===this.#appearance).path});
  }
}
