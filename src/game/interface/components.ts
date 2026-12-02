import { factText, percent, quantityText, sampleText, evidenceLabel, resolveSelection, playback, initialPlayback, FRAME_COUNT, SPEEDS } from './model.js';
import type { Fact, View, Selection, PlaybackAction, Speed } from './model.js';
import { fixtureView } from './fixtures.js';

function el<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string,cls?:string):HTMLElementTagNameMap[K] {
  const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;
}
function line(label:string,value:string):HTMLElement {
  const n=el('div',undefined,'gi-line');n.append(el('span',label),el('strong',value));return n;
}
function note(text:string):HTMLElement{return el('p',text,'gi-note');}
function metric(label:string,value:number,meaning:string):HTMLElement {
  const n=el('div',undefined,'gi-metric'),m=el('meter');
  m.min=0;m.max=1;m.value=value;m.setAttribute('aria-label',label+' — '+meaning);
  n.append(line(label,percent(value)),m,note(meaning));return n;
}
function unavailable<T>(f:Fact<T>):HTMLElement{return note(factText(f,()=>''));}
export function renderHud(host:HTMLElement,v:View):void {
  const s=v.self;host.replaceChildren(el('h3','Agent #'+s.id+' · '+s.faction));
  const b=s.biology;
  if(b.state==='known'){
    host.append(metric('Hunger',b.value.hunger,'Higher = greater unmet need'),
      metric('Thirst',b.value.thirst,'Higher = greater unmet need'),
      metric('Fatigue',b.value.fatigue,'Higher = greater unmet need'),
      metric('Condition',b.value.condition,'Higher = better modeled condition'));
  }else host.append(el('p','Biological needs'),unavailable(b));
  host.append(line('Legacy abstract energy',factText(s.energy,n=>n+' / 100 (abstract score)')),
    line('Physical energy (J)','Unknown — no measured energy supplied'),
    note('Abstract energy is not joules, biological condition or a measure of survival. Condition zero does not mean death.'));
}
export function renderInventory(host:HTMLElement,v:View):void {
  const f=v.self.inventory;
  const oldDetails=host.querySelector('details'), wasOpen=oldDetails?.open??true;
  const restoreFocus=oldDetails?.querySelector('summary')===document.activeElement;
  host.replaceChildren();
  if(f.state!=='known'){host.append(unavailable(f));return;}
  const i=f.value;host.append(note('Owner: '+i.ownerId));
  if(i.kind==='legacy'){
    host.append(note('Legacy quantities; no mass calibration implied.'));
    for(const q of i.quantities)host.append(line(q.materialId,q.amount+' prototype units'));
    if(i.quantities.length===0)host.append(note('No quantity records supplied; not a measured zero.'));
    return;
  }
  host.append(note('Physical samples · mass in kg · temperature in °C'));
  if(i.samples.length===0){host.append(note('Known empty owner · 0 kg · 0 samples'));return;}
  const totals=new Map<string,number>();
  for(const p of i.samples)totals.set(p.materialId,(totals.get(p.materialId)??0)+p.massKg);
  for(const [material,mass] of totals)host.append(line(material,mass+' kg'));
  const details=el('details');details.open=wasOpen;details.append(el('summary','Sample details ('+i.samples.length+')'));
  const list=el('ul',undefined,'gi-samples');
  for(const p of i.samples)list.append(el('li',sampleText(p)));
  details.append(list);host.append(details);
  if(restoreFocus)details.querySelector('summary')?.focus();
  host.append(note('Totals are derived from these samples, not additional holdings.'));
}
export function renderSkills(host:HTMLElement,v:View):void {
  const g=v.self.gathering;host.replaceChildren(el('h3','Gathering'));
  if(g.state==='known'){
    host.append(metric('Proficiency',g.value.proficiency,'Dimensionless skill score; not success chance'),
      line('Resolved attempts',String(g.value.attempts)),line('Successful attempts',String(g.value.successes)),
      line('Experience',g.value.experience+' XP'),line('Reached milestones',g.value.milestones.join(', ')||'None'));
  }else host.append(unavailable(g));
  host.append(note('Practice reflects resolved actions; this interface does not grant XP.'));
  for(const name of ['Throwing','Crafting','Construction'])host.append(line(name,'Unavailable — no live skill record'));
}
export function renderInspector(host:HTMLElement,v:View,s:Selection|null):void {
  const o=resolveSelection(v,s);host.replaceChildren();
  if(!o){host.append(note('No object selected. Choose a known object to inspect its evidence.'));return;}
  host.append(el('h3',o.label+' #'+o.id),line('Kind',o.kind),line(o.evidence==='current'?'Position':'Last seen position',o.x+', '+o.y),
    el('p',evidenceLabel(o,v),'gi-evidence'),line(o.evidence==='current'?'Quantity':'Last seen quantity',factText(o.quantity,quantityText)));
  if(o.evidence==='absent')host.append(note('Absence at this tile is not proof of destruction or global depletion.'));
  if(o.evidence==='remembered')host.append(note('Historical quantity and position are not live availability.'));
  if(o.kind==='agent')host.append(note('Other agents’ internal needs, skills and inventory are not provided.'));
}
export function mountInterface(root:HTMLElement):()=>void {
  root.innerHTML='<header class="gi-header"><div><p class="gi-kicker">GAIA / FIELD TERMINAL · GD-001</p><h1>Field journal</h1><p class="gi-notice">PROTOTYPE — NOT SIMULATION</p></div><div class="gi-controls"><label>Information mode<select data-mode><option value="prototype">Individual knowledge · fixture</option><option value="observer">Scientific observer · fixture</option><option value="player" disabled>Player — unavailable</option></select></label><label>Interface text scale<select data-scale><option value="1">100%</option><option value="1.25">125%</option><option value="1.5">150%</option></select></label></div></header><p data-mode-note class="gi-note"></p><section class="gi-panel" aria-labelledby="gi-play-title"><h2 id="gi-play-title">Fixture playback</h2><div class="gi-controls"><button data-run type="button">Resume replay</button><button data-step type="button">Step +1</button><label>Replay ticks / second<select data-speed></select></label><form data-reset><label>Fixture seed<input data-seed type="number" step="1" required value="12345"></label><button type="submit">Reset fixture</button></form></div><p data-clock></p><p class="gi-note">Four authored frames only. Odd seed: physical cargo and biology; even seed: legacy cargo, biology off. Speed changes presentation cadence, not modeled seconds per tick. No simulation commands.</p><p data-status role="status" class="gi-status"></p></section><div class="gi-grid"><section class="gi-panel gi-hud"><h2>Personal HUD</h2><div data-hud></div></section><section class="gi-panel gi-objects"><h2>Object selection</h2><p class="gi-note">List is limited to the active information mode. Missing is unknown, not zero.</p><div data-objects class="gi-object-list" role="group" aria-label="Selectable objects"></div><button data-clear type="button">Clear selection</button><h2 tabindex="-1" data-inspector-heading>Object / entity inspector</h2><div data-inspector></div></section><section class="gi-panel"><h2>Inventory</h2><div data-inventory></div></section><section class="gi-panel"><h2>Skills &amp; practice</h2><div data-skills></div></section></div><footer class="gi-note">Detached fixture records only · future player mode requires approved authority and knowledge projection.</footer>';
  const get=<T extends HTMLElement>(s:string):T=>{const n=root.querySelector<T>(s);if(!n)throw new Error('Missing '+s);return n;};
  let p=initialPlayback(),mode:View['mode']='prototype',selection:Selection|null=null;
  let view=fixtureView(p,mode),timer:number|undefined;
  const list=get('[data-objects]'),run=get<HTMLButtonElement>('[data-run]'),step=get<HTMLButtonElement>('[data-step]');
  const speed=get<HTMLSelectElement>('[data-speed]'),seed=get<HTMLInputElement>('[data-seed]'),status=get('[data-status]');
  const modeInput=get<HTMLSelectElement>('[data-mode]'),scale=get<HTMLSelectElement>('[data-scale]');
  for(const n of SPEEDS){const o=el('option',String(n));o.value=String(n);speed.append(o);}speed.value=String(p.speed);
  function announce(message:string):void{status.textContent=message;}
  function paint():void{
    view=fixtureView(p,mode);
    const oldFocus=document.activeElement instanceof HTMLButtonElement&&list.contains(document.activeElement)?document.activeElement.dataset.objectId:undefined;
    const wasSelected=selection!==null;
    if(!resolveSelection(view,selection)){selection=null;if(wasSelected)announce('Selection cleared: object is not in the active view.');}
    get('[data-mode-note]').textContent=mode==='prototype'?'Individual knowledge fixture · current, remembered and absent evidence only. Not a live player view.':'Scientific observer fixture · privileged objects; do not treat as individual knowledge.';
    get('[data-clock]').textContent='Fixture tick '+view.tick+' · frame '+(p.frame+1)+' / '+FRAME_COUNT+' · '+(p.running?'Replay running':'Replay paused')+' · seed '+p.seed+(view.observationTick===null?'':' · observation tick '+view.observationTick);
    run.textContent=p.running?'Pause replay':'Resume replay';run.disabled=p.frame===FRAME_COUNT-1;
    step.disabled=p.frame===FRAME_COUNT-1;
    list.replaceChildren();
    for(const o of view.objects){
      const b=el('button',undefined,'gi-object');b.type='button';b.dataset.objectId=String(o.id);
      b.setAttribute('aria-pressed',String(selection?.id===o.id));
      b.append(el('strong',o.label+' #'+o.id),el('span',evidenceLabel(o,view)));
      b.addEventListener('click',()=>{selection={session:view.worldSessionId,mode:view.mode,id:o.id};paint();announce('Selected '+o.label+' #'+o.id);});
      list.append(b);
    }
    if(oldFocus){const b=Array.from(list.querySelectorAll('button')).find(n=>n.dataset.objectId===oldFocus);(b??get('[data-inspector-heading]')).focus();}
    renderHud(get('[data-hud]'),view);renderInventory(get('[data-inventory]'),view);
    renderSkills(get('[data-skills]'),view);renderInspector(get('[data-inspector]'),view,selection);
  }
  function stop():void{if(timer!==undefined){window.clearInterval(timer);timer=undefined;}}
  function schedule():void{stop();if(p.running)timer=window.setInterval(()=>{p=playback(p,{kind:'pulse'});paint();if(!p.running){stop();announce('End of fixture replay. No simulation was advanced.');}},1000/p.speed);}
  function apply(a:PlaybackAction):void{p=playback(p,a);paint();schedule();}
  run.addEventListener('click',()=>{apply({kind:'toggle'});announce(p.running?'Fixture replay running.':'Fixture replay paused.');});
  step.addEventListener('click',()=>{apply({kind:'step'});announce('Advanced one fixture frame; no simulation tick executed.');});
  speed.addEventListener('change',()=>{apply({kind:'speed',value:Number(speed.value) as Speed});announce('Replay speed changed only.');});
  get<HTMLFormElement>('[data-reset]').addEventListener('submit',e=>{e.preventDefault();const n=seed.valueAsNumber;if(!Number.isSafeInteger(n)){announce('Enter a safe integer seed.');return;}selection=null;apply({kind:'reset',seed:n});announce('Fixture reset; selection cleared. No World created.');});
  modeInput.addEventListener('change',()=>{if(modeInput.value!=='prototype'&&modeInput.value!=='observer'){modeInput.value=mode;announce('Player mode unavailable.');return;}mode=modeInput.value;selection=null;paint();announce('Information mode changed; selection cleared.');});
  scale.addEventListener('change',()=>{root.style.setProperty('--gi-scale',scale.value);announce('Interface text scale changed.');});
  get('[data-clear]').addEventListener('click',()=>{selection=null;paint();announce('Selection cleared.');});
  paint();
  return stop;
}
