import {EffectManager} from './manager.mjs';
import {drawEffects} from './canvas.mjs';
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const quality=document.querySelector('#quality'),density=document.querySelector('#density');
const reduced=document.querySelector('#reduced'),pause=document.querySelector('#pause');
const status=document.querySelector('#status'),perf=document.querySelector('#perf');
const media=matchMedia('(prefers-reduced-motion: reduce)');
reduced.checked=media.matches;
const manager=new EffectManager();
let clock=0,lastReal=null,next=0,session=0,paused=false,frames=0,work=0,peak=0;
const panels=[
  ['01 / WATER','surface + splash',80,65],['02 / RAIN','decorative precipitation',240,65],
  ['03 / DUST','footfall + movement',400,65],['04 / FIRE','flame + embers + smoke',560,65],
  ['05 / STONE','illustrative arc only',80,225],['06 / IMPACT','independent contact cue',240,225],
  ['07 / LIGHT','stepped tint + shadow',400,225],['08 / UNKNOWN','field + distortion study',560,225]
];
function settings(){manager.configure({quality:quality.value,density:Number(density.value),reducedMotion:reduced.checked});}
function reset(){manager.reset('prototype:effects:'+ ++session);clock=0;next=0;lastReal=null;frames=0;work=0;peak=0;perf.textContent='Collecting presentation timing…';}
function emit(){
  for(const [k,x,y] of [['water',80,82],['splash',80,82],['rain',240,58],
    ['dust',400,87],['fire',560,90],['ember',560,87],['smoke',560,71],
    ['impact',240,247],['light',400,242],['shadow',407,248],
    ['field',560,236],['distortion',560,236]]) manager.emit(k,{x,y});
  manager.emit('projectile',{x:34,y:250},{x:125,y:230});
}
function base(){
  ctx.imageSmoothingEnabled=false;ctx.fillStyle='#182728';ctx.fillRect(0,0,640,320);
  for(const [name,sub,x,y] of panels){
    const left=x-76,top=y-61;
    ctx.fillStyle='#263b37';ctx.fillRect(left,top,152,152);
    ctx.fillStyle='#315a43';ctx.fillRect(left+4,top+37,144,87);
    for(let i=0;i<12;i++){
      ctx.fillStyle=i%2?'#3e7552':'#4a8a54';ctx.fillRect(left+8+(i*37)%138,top+43+(i*17)%76,3,2);
    }
    ctx.fillStyle='#d8e4d7';ctx.font='bold 9px monospace';ctx.fillText(name,left+8,top+15);
    ctx.fillStyle='#a9beb5';ctx.font='8px monospace';ctx.fillText(sub,left+8,top+27);
  }
  ctx.fillStyle='#1f6170';ctx.fillRect(8,53,144,65);
  ctx.fillStyle='#48a0b1';for(let x=12;x<148;x+=21)ctx.fillRect(x,107,13,1);
  ctx.fillStyle='#6f6549';ctx.fillRect(328,80,144,23);
  ctx.fillStyle='#6c777a';ctx.fillRect(550,90,20,8);
  ctx.fillStyle='#3d3835';ctx.fillRect(554,89,12,5);
  ctx.fillStyle='#a3adb1';ctx.fillRect(232,247,16,7);
  ctx.fillStyle='#6c777a';ctx.fillRect(395,233,11,14);
  ctx.fillStyle='#cbd3cc';ctx.fillRect(395,233,8,3);
}
function loop(real){
  const start=performance.now();
  if(lastReal!==null&&!paused) clock+=Math.min(100,real-lastReal);
  lastReal=real;
  manager.advance(clock);
  if(!paused&&clock>=next){emit();next=clock+650;}
  base();drawEffects(ctx,manager.frame());
  peak=Math.max(peak,manager.size);work+=performance.now()-start;frames++;
  status.textContent=manager.size+' / '+manager.capacity+' active marks · '+(paused?'paused':'running');
  if(frames%30===0) perf.textContent='Gallery CPU submit mean '+(work/frames).toFixed(2)+' ms · '+frames+' frames · peak '+peak+' (not GPU timing)';
  requestAnimationFrame(loop);
}
for(const e of [quality,density,reduced])e.addEventListener('input',settings);
media.addEventListener('change',e=>{reduced.checked=e.matches;settings();});
pause.addEventListener('click',()=>{paused=!paused;pause.textContent=paused?'Resume':'Pause';});
document.querySelector('#reset').addEventListener('click',reset);
settings();reset();requestAnimationFrame(loop);
