import { AudioEngine, spatial } from './engine.mjs';
import { BrowserAudioBackend } from './browser.mjs';
const get = id => document.getElementById(id);
const status = get('status');
const buttons = new Map(), loops = new Map();
let engine;
const location = () => ({source:{x:Number(get('x').value),y:Number(get('y').value)},listener:{x:0,y:0}});
function updatePosition() {
  const p = location(), s = spatial(p.source,p.listener);
  get('x-value').value = p.source.x; get('y-value').value = p.source.y;
  get('marker').style.left = (50+p.source.x*3.8)+'%';
  get('marker').style.top = (50+p.source.y*3.5)+'%';
  get('spatial').textContent = 'Gain '+Math.round(s.gain*100)+'% · Pan '+s.pan.toFixed(2);
}
function refresh() {
  for (const [id,button] of buttons) {
    button.disabled = !engine.ready || engine.settings.muted;
    if (button.dataset.loop === 'true') {
      button.setAttribute('aria-pressed', String(loops.has(id)));
      button.textContent = loops.has(id) ? 'Stop loop' : 'Start loop';
    }
  }
}
function stopAll() { engine.reset(); loops.clear(); refresh(); status.textContent='Stopped · 0 voices'; }
try {
  const response = await fetch('/game/audio/manifest.json');
  if (!response.ok) throw new Error('Manifest unavailable');
  const manifest = await response.json();
  engine = new AudioEngine(manifest,new BrowserAudioBackend());
  for (const s of manifest.sounds) {
    const card = document.createElement('article'); card.className='cue';
    const title = document.createElement('strong'); title.textContent=s.label;
    const tag=document.createElement('span'); tag.className='tag'; tag.textContent=s.usage==='prototype'?'Prototype only':'Ledger mapping: '+s.usage;
    const meta=document.createElement('small');meta.textContent=s.durationSeconds+' s · '+(s.loop?'Loop':'One-shot');
    const button=document.createElement('button');button.textContent=s.loop?'Start loop':'Play cue';
    button.dataset.loop=String(!!s.loop); if(s.loop)button.setAttribute('aria-pressed','false');
    button.addEventListener('click',()=>{
      if (loops.has(s.id)) {engine.stop(loops.get(s.id));loops.delete(s.id);status.textContent='Loop stopped';}
      else {
        const key=engine.play(s.id,location());
        if(key!==null&&s.loop)loops.set(s.id,key);
        status.textContent=key===null?'Not admitted: out of range, locked or voice limit':'Requested '+s.label;
      }
      refresh();
    });
    buttons.set(s.id,button); card.append(title,tag,meta,button);get(s.bus+'-list').append(card);
  }
  get('enable').disabled=false;get('mute').disabled=false;get('stop').disabled=false;
  get('enable').addEventListener('click',async()=>{
    const ok=await engine.activate();status.textContent=ok?'Audio enabled':'Audio unavailable or blocked; try again';refresh();
  });
  get('mute').addEventListener('click',()=>{
    engine.setMuted(!engine.settings.muted);loops.clear();
    get('mute').setAttribute('aria-pressed',String(engine.settings.muted));get('mute').textContent=engine.settings.muted?'Unmute':'Mute';
    status.textContent=engine.settings.muted?'Muted · 0 voices':'Unmuted · play a new cue';refresh();
  });
  get('stop').addEventListener('click',stopAll);
  for(const bus of ['master','effects','ambience'])get(bus).addEventListener('input',()=>{
    engine.setVolume(bus,Number(get(bus).value)/100);get(bus+'-value').value=get(bus).value+'%';
  });
  for(const axis of ['x','y'])get(axis).addEventListener('input',updatePosition);
  updatePosition();refresh();status.textContent='Ready · enable audio to audition';
  // Keep loop buttons honest after failed loading or context suspension.
  const timer=setInterval(()=>{
    for(const [id,key] of loops)if(!engine.hasVoice(key))loops.delete(id);
    refresh();
  },250);
  addEventListener('pagehide',()=>{clearInterval(timer);void engine.dispose();},{once:true});
  addEventListener('pageshow',e=>{if(e.persisted)globalThis.location.reload();});
} catch(error) {status.textContent='Audio gallery unavailable: '+error.message;}
