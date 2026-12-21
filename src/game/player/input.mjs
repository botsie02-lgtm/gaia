// @ts-check
/** @typedef {import('./core.mjs').Direction} Direction */
/** @typedef {import('./core.mjs').Point} Point */
/** @typedef {Direction|'pan-north'|'pan-south'|'pan-west'|'pan-east'|'cycle'|'pickup'|'drop'|'aim'|'cancel'|'track'|'center'|'zoom-in'|'zoom-out'|'interact'|'reset'} Binding */
/** @type {Readonly<Record<string,Binding>>} */
export const DEFAULT_BINDINGS=Object.freeze({KeyW:'north',ArrowUp:'north',KeyS:'south',ArrowDown:'south',KeyA:'west',ArrowLeft:'west',KeyD:'east',ArrowRight:'east',KeyI:'pan-north',KeyK:'pan-south',KeyJ:'pan-west',KeyL:'pan-east',KeyQ:'cycle',KeyE:'pickup',KeyG:'drop',KeyF:'aim',Escape:'cancel',KeyT:'track',KeyC:'center',Equal:'zoom-in',NumpadAdd:'zoom-in',Minus:'zoom-out',NumpadSubtract:'zoom-out',KeyX:'interact',KeyR:'reset'});
/** @param {Binding} a */
const continuous=a=>['north','south','west','east','pan-north','pan-south','pan-west','pan-east'].includes(a);
/** @param {Binding} a @returns {a is Direction} */
const movement=a=>['north','south','west','east'].includes(a);
/** @param {string} tag @param {boolean} editable @param {string|null} [role] */
export function blocksGameInput(tag,editable,role=null){return editable||['INPUT','TEXTAREA','SELECT','BUTTON'].includes(tag.toUpperCase())||role==='textbox';}
/** Ordered physical key state; aliases collapse to one sampled direction. */
export class InputState {
  /** @type {Map<string,Binding>} */ #held=new Map();
  /** @type {Readonly<Record<string,Binding>>} */ #bindings;
  /** @type {{id:number,mode:'select'|'pan',start:Point,last:Point,dragged:boolean}|null} */ #pointer=null;
  /** @type {Direction|null} */ #pulse=null;
  aiming=false;
  /** @param {Readonly<Record<string,Binding>>} [bindings] */
  constructor(bindings=DEFAULT_BINDINGS){this.#bindings=Object.freeze({...bindings});}
  /** @param {Readonly<Record<string,Binding>>} bindings */
  rebind(bindings){this.clear();this.#bindings=Object.freeze({...bindings});}
  /** @param {string} code */
  handles(code){return Object.hasOwn(this.#bindings,code);}
  /** @param {string} code @param {boolean} repeat @param {boolean} blocked @returns {Binding|null} */
  keyDown(code,repeat=false,blocked=false){const a=this.#bindings[code];if(blocked||!a||repeat||this.#held.has(code))return null;
    const already=[...this.#held.values()].includes(a);this.#held.set(code,a);if(movement(a)&&!already)this.#pulse=a;return !continuous(a)&&!already?a:null;}
  /** @param {string} code */
  keyUp(code){this.#held.delete(code);}
  get direction(){return [...this.#held.values()].reverse().find(movement)??null;}
  sampleDirection(){const d=this.direction??this.#pulse;this.#pulse=null;return d;}
  discardPulse(){this.#pulse=null;}
  get pan(){const a=[...this.#held.values()];return {x:Number(a.includes('pan-east'))-Number(a.includes('pan-west')),y:Number(a.includes('pan-south'))-Number(a.includes('pan-north'))};}
  clear(){this.#held.clear();this.#pulse=null;this.#pointer=null;this.aiming=false;}
  /** @param {number} id @param {'select'|'pan'} mode @param {Point} p */
  pointerDown(id,mode,p){if(this.#pointer)return false;this.#pointer={id,mode,start:{...p},last:{...p},dragged:false};return true;}
  /** @param {number} id @param {Point} p */
  pointerMove(id,p){const g=this.#pointer;if(!g||g.id!==id)return null;const delta={x:p.x-g.last.x,y:p.y-g.last.y};g.last={...p};g.dragged ||= Math.hypot(p.x-g.start.x,p.y-g.start.y)>4;return g.mode==='pan'?delta:null;}
  /** @param {number} id @param {Point} p */
  pointerUp(id,p){const g=this.#pointer;if(!g||g.id!==id)return false;this.pointerMove(id,p);this.#pointer=null;return g.mode==='select'&&!g.dragged;}
  /** @param {number} id */
  pointerCancel(id){if(this.#pointer?.id!==id)return false;this.#pointer=null;this.aiming=false;return true;}
}
