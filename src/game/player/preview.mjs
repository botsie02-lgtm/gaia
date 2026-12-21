// @ts-check
import {ACTOR,STONE,SIZE,VIEW,TILE,DELTA,FixtureTransport,worldToScreen,screenToWorld,clientToScreen,panCamera,zoomCamera,trackCamera,aimDirection,selectAt,cycleTarget,walkable} from './core.mjs';
import {InputState,blocksGameInput} from './input.mjs';
/** @typedef {import('./core.mjs').Point} Point */
/** @typedef {import('./core.mjs').Camera} Camera */
/** @typedef {import('./input.mjs').Binding} Binding */
/** @param {string} id */
function get(id){const e=document.getElementById(id);if(!e)throw Error('Missing '+id);return e;}
const canvas=/** @type {HTMLCanvasElement} */(get('scene'));
const context=canvas.getContext('2d');if(!context)throw Error('Canvas unavailable');
const ctx=context;
const transport=new FixtureTransport(),input=new InputState();
/** @type {Camera} */ let camera={x:12,y:11,zoom:2};
/** @type {string|null} */ let selected=STONE;
/** @type {string|null} */ let tracking=null;
/** @type {Point} */ let aim=DELTA.east;
let notice='Ready. Select a stone or use E to pick up the nearby stone.';
const actor=()=>transport.snapshot.objects.find(o=>o.id===ACTOR);
const held=()=>transport.snapshot.objects.find(o=>o.carried);
/** @param {Point} p */ const center=p=>({x:p.x+.5,y:p.y+.5});
/** @param {import('./core.mjs').Command} command */
function issue(command){const o=transport.issue(command);notice=o.status+' — '+o.reason;refresh();}
function cancel(){input.aiming=false;notice='Aim cancelled — no throw requested.';refresh();}
function clearInput(){const wasAiming=input.aiming;input.clear();if(wasAiming)notice='Aim cancelled on focus loss — no throw requested.';refresh();}
function reset(){const rejected=transport.reset();input.clear();selected=STONE;tracking=null;camera={x:12,y:11,zoom:2};aim=DELTA.east;notice='Fixture reset; '+rejected.length+' pending requests invalidated.';refresh();}
function release(){const h=held();if(!input.aiming||!h)return;input.aiming=false;input.discardPulse();issue({kind:'throw',targetId:h.id,direction:aim});}
/** @param {Binding} a */
function action(a){
  if(a==='cycle')selected=cycleTarget(transport.snapshot.objects,selected);
  else if(a==='pickup'){if(selected)issue({kind:'pickup',targetId:selected});else notice='Select an object first.';}
  else if(a==='drop'){const h=held();if(h){input.aiming=false;issue({kind:'drop',targetId:h.id});}else notice='Nothing carried.';}
  else if(a==='interact'){if(selected)issue({kind:'interact',targetId:selected});else notice='Select an object first.';}
  else if(a==='aim'){if(input.aiming)release();else if(held()){input.aiming=true;aim=DELTA.east;notice='Aiming — move pointer or use direction keys; F or click to release; Esc to cancel.';}else notice='Pick up a stone before aiming.';}
  else if(a==='cancel')cancel();
  else if(a==='track'){tracking=tracking===selected?null:selected;notice=tracking?'Camera tracking '+tracking:'Tracking off.';}
  else if(a==='center'){tracking=ACTOR;notice='Camera following fixture actor.';}
  else if(a==='zoom-in'||a==='zoom-out')camera=zoomCamera(camera,camera.zoom+(a==='zoom-in'?1:-1),{x:VIEW.width/2,y:VIEW.height/2});
  else if(a==='reset')reset();
  refresh();
}
/** @param {PointerEvent|WheelEvent} e */
function pointer(e){return clientToScreen({x:e.clientX,y:e.clientY},canvas.getBoundingClientRect());}
/** @param {Point} p */
function updateAim(p){const a=actor();if(a&&input.aiming)aim=aimDirection(center(a.position),screenToWorld(p,camera))??aim;}
canvas.addEventListener('keydown',e=>{
  const target=e.target;if(!(target instanceof HTMLElement)||blocksGameInput(target.tagName,target.isContentEditable,target.getAttribute('role'))||e.ctrlKey||e.metaKey||e.altKey||!input.handles(e.code))return;
  e.preventDefault();const a=input.keyDown(e.code,e.repeat);if(a)action(a);
});
window.addEventListener('keyup',e=>input.keyUp(e.code));
canvas.addEventListener('blur',clearInput);window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.button!==1&&e.button!==2)return;
  e.preventDefault();canvas.focus();if(input.pointerDown(e.pointerId,e.button===0&&!e.shiftKey?'select':'pan',pointer(e)))canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{const p=pointer(e),delta=input.pointerMove(e.pointerId,p);if(delta){tracking=null;camera=panCamera(camera,delta);}else updateAim(p);});
canvas.addEventListener('pointerup',e=>{const p=pointer(e),click=input.pointerUp(e.pointerId,p);if(click&&p.x>=0&&p.y>=0&&p.x<VIEW.width&&p.y<VIEW.height){if(input.aiming){updateAim(p);release();}else selected=selectAt(transport.snapshot.objects,screenToWorld(p,camera));}if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);refresh();});
canvas.addEventListener('pointercancel',e=>{if(input.pointerCancel(e.pointerId)){notice='Pointer cancelled — no throw requested.';refresh();}});
canvas.addEventListener('lostpointercapture',e=>{if(input.pointerCancel(e.pointerId)){notice='Pointer capture lost — no throw requested.';refresh();}});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();tracking=null;camera=zoomCamera(camera,camera.zoom+(e.deltaY<0?1:-1),pointer(e));refresh();},{passive:false});
for(const button of Array.from(document.querySelectorAll('button[data-action]'))){
  button.addEventListener('blur',clearInput);
  button.addEventListener('pointerdown',e=>{if(document.activeElement===canvas)e.preventDefault();});
  button.addEventListener('click',()=>{if(button instanceof HTMLButtonElement){const a=button.dataset.action;if(a)action(/** @type {Binding} */(a));}});
}
// Explicit logical input sampler. Rendering never submits or resolves a request.
function inputStep(){
  if(document.hidden)return;
  const d=input.sampleDirection();if(d){if(input.aiming)aim=DELTA[d];else transport.issue({kind:'move',direction:d});}
  const pan=input.pan;if(pan.x||pan.y){tracking=null;camera=panCamera(camera,{x:-pan.x*24,y:-pan.y*24});}
  const outcomes=transport.drain();if(outcomes.length){const last=outcomes.at(-1);if(last)notice=last.status+' — '+last.reason;}
  if(!held())input.aiming=false;
  if(tracking){const o=transport.snapshot.objects.find(o=>o.id===tracking);if(o)camera=trackCamera(camera,center(o.position));else tracking=null;}
  refresh();
}
function refresh(){
  const s=transport.snapshot,a=actor(),h=held(),target=s.objects.find(o=>o.id===selected);
  get('session').textContent=s.sessionId;get('position').textContent=a?`${a.position.x}, ${a.position.y}`:'—';
  get('target').textContent=target?target.id.replace('fixture:','')+' ('+target.kind+')':'None';
  get('carry').textContent=h?h.id.replace('fixture:',''):'Empty';get('aiming').textContent=input.aiming?'Aiming':'Inactive';
  get('camera').textContent=`${camera.zoom}× · ${tracking?'tracking '+tracking.replace('fixture:',''):'free'}`;
  get('prompt').textContent=input.aiming?'Aim with direction keys or pointer; F / click to throw; Esc cancels.':h?'G drops the carried stone; F starts aim.':target?.kind==='stone'?'E requests pickup (within one tile).':'Q cycles targets; click an object; X requests unsupported interaction.';
  const status=get('status');if(status.textContent!==notice)status.textContent=notice;
  get('pending').textContent=String(transport.pendingCount);
  get('history').textContent=transport.outcomes.slice(-7).map(o=>`${o.sequence} · ${o.status} · ${o.reason}`).join('\n');
}
function draw(){
  const s=transport.snapshot,px=TILE*camera.zoom;ctx.imageSmoothingEnabled=false;ctx.fillStyle='#182b26';ctx.fillRect(0,0,VIEW.width,VIEW.height);
  for(let y=0;y<SIZE.height;y++)for(let x=0;x<SIZE.width;x++){
    const p=worldToScreen({x,y},camera);if(p.x+px<0||p.y+px<0||p.x>VIEW.width||p.y>VIEW.height)continue;
    ctx.fillStyle=!walkable({x,y})?'#1f6170':(x*13+y*7)%17===0?'#6f6549':(x+y)%2?'#315a43':'#355f47';ctx.fillRect(Math.round(p.x),Math.round(p.y),px,px);
    if(walkable({x,y})&&(x*11+y*13)%9===0){ctx.fillStyle='#4a8a54';ctx.fillRect(Math.round(p.x+px*.3),Math.round(p.y+px*.5),Math.max(2,px/8),Math.max(2,px/6));}
  }
  if(s.lastThrow){const a=worldToScreen(center(s.lastThrow.from),camera),b=worldToScreen(center(s.lastThrow.to),camera);ctx.strokeStyle='#bfcac2';ctx.setLineDash([3,6]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);}
  for(const o of [...s.objects].filter(o=>!o.carried).sort((a,b)=>a.position.y-b.position.y||(a.id<b.id?-1:1))){
    const p=worldToScreen(o.position,camera),x=Math.round(p.x),y=Math.round(p.y),z=camera.zoom;
    if(o.kind==='stone'){ctx.fillStyle='#6c777a';ctx.fillRect(x+3*z,y+7*z,10*z,6*z);ctx.fillStyle='#cbd3cc';ctx.fillRect(x+5*z,y+5*z,5*z,4*z);}
    else if(o.kind==='tree'){ctx.fillStyle='#ac8a67';ctx.fillRect(x+7*z,y+7*z,3*z,8*z);ctx.fillStyle='#77b56d';ctx.fillRect(x+2*z,y+1*z,12*z,9*z);ctx.fillStyle='#4a8a54';ctx.fillRect(x+4*z,y+5*z,10*z,5*z);}
    else{ctx.fillStyle='#1c2426';ctx.fillRect(x+4*z,y+2*z,8*z,13*z);ctx.fillStyle=o.kind==='actor'?'#f5d77b':'#92bfcb';ctx.fillRect(x+5*z,y+3*z,6*z,10*z);if(o.kind==='actor'&&held()){ctx.fillStyle='#cbd3cc';ctx.fillRect(x+10*z,y+6*z,5*z,5*z);}}
    if(o.id===selected){ctx.strokeStyle='#f5d77b';ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,px-2,px-2);}
  }
  const a=actor();if(a&&input.aiming){const p=worldToScreen(center(a.position),camera);ctx.strokeStyle='#f5d77b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+aim.x*px*5,p.y+aim.y*px*5);ctx.stroke();}
  requestAnimationFrame(draw);
}
refresh();setInterval(inputStep,125);requestAnimationFrame(draw);
