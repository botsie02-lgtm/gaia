import './style.css';
import { createWorld, stepWorld } from './sim/world.js';
import { drawWorld, TILE } from './ui/draw.js';
import type { World, WorldAgentMode } from './sim/model.js';
import { rankMotivations } from './sim/biology/index.js';
import { resourceOwnerId } from './sim/resource-actions/index.js';
import type { OwnerKind } from './sim/resource-actions/index.js';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('App root not found');

app.innerHTML = `
  <header class="topbar"><div><p class="eyebrow">GAIA / EXPERIMENT 001</p>
    <h1>A world that runs itself.</h1><p class="subhead">Seeded agents · finite resources · emergent construction</p></div>
    <div class="state-pill" id="mode">RUNNING</div></header>
  <main class="shell"><section class="world-panel">
    <div class="panel-head"><strong>World view</strong><span id="readout">Tick 0</span></div>
    <canvas id="world" aria-label="Top-down simulated world"></canvas>
    <div class="controls">
      <button id="pause">Pause</button><button id="step">Step +1</button>
      <label>Ticks / second <select id="speed"><option value="5">5</option><option value="10" selected>10</option><option value="30">30</option><option value="60">60</option></select></label>
      <label>World seed <input id="seed" type="number" value="12345" /></label>
      <label>Agent policy <select id="agent-policy"><option value="knowledge" selected>Knowledge-limited</option><option value="motivated">Motivated (requires biology)</option><option value="legacy">Legacy</option></select></label>
      <label>Resources <select id="resource-mode"><option value="physical" selected>Physical matter</option><option value="legacy">Legacy units</option></select></label>
      <label><input id="thermal" type="checkbox" /> Thermal contacts (physical)</label>
      <label>Biology <select id="biology"><option value="off" selected>Disabled</option><option value="on">Needs</option></select></label>
      <label><input id="drinking" type="checkbox" /> Finite drinking scenario</label>
      <label><input id="feeding" type="checkbox" /> Finite feeding scenario</label>
      <label><input id="turnover" type="checkbox" disabled /> Physical water turnover</label>
      <label><input id="waste-maintenance" type="checkbox" disabled /> Isolated waste maintenance</label>
      <label>Maintenance cadence (ticks) <input id="maintenance-cadence" type="number" min="1" step="1" value="4" /></label>
      <label>Waste fragments threshold <input id="maintenance-threshold" type="number" min="2" step="1" value="4" /></label>
      <label>Loss (mg/hour) <input id="loss-rate" type="number" min="0" step="1" value="500000" /></label>
      <label><input id="adaptive" type="checkbox" /> Adaptive motivation</label>
      <label><input id="discovery" type="checkbox" /> Bounded resource discovery</label>
      <label><input id="search-recovery" type="checkbox" /> Geographic search recovery (requires adaptive + discovery)</label>
      <label>Modeled seconds / tick <select id="tick-duration"><option value="1" selected>1</option><option value="60">60 (accelerated)</option><option value="300">300 (accelerated)</option><option value="3600">3600 (test)</option></select></label>
      <label><input id="visibility" type="checkbox" /> Selected agent sight</label>
      <button id="reset" class="secondary">Regenerate</button>
    </div>
  </section><aside class="sidebar">
    <section class="panel"><div class="section-label">SIMULATION</div><div id="stats" class="stats"></div></section>
    <section class="panel"><div class="section-label">INSPECTOR</div><div id="inspector" class="inspector">Click a tile to inspect its terrain and entities.</div></section>
    <section class="panel"><div class="section-label">RECENT EVENTS</div><div id="recent-events" class="inspector">No events yet.</div><p class="small" id="history-count"></p></section>
    <section class="panel"><div class="section-label">RULES IN EFFECT</div><p>Agents choose resources, gather finite deposits, return cargo to the hub, rest when tired, and construct a hearth from wood and stone.</p><p id="hearth-rule"></p><p id="biology-rule" class="small"></p><p class="small">This is an abstract material process, not atomic physics or a learned intelligence system yet.</p></section>
    <section class="panel legend"><div class="section-label">LEGEND</div><div><span class="mark wood"></span>Wood <span class="mark stone"></span>Stone <span class="mark agent"></span>Agent <span class="mark hearth"></span>Hearth</div></section>
  </aside></main>
  <footer>GAIA simulation prototype 0.2 · deterministic fixed-step core · browser is a viewer</footer>`;

const get = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing ${id}`);
  return element as T;
};
const canvas = get<HTMLCanvasElement>('world');
const context = canvas.getContext('2d');
if (!context) throw new Error('Canvas 2D unavailable');
const pauseButton = get<HTMLButtonElement>('pause');
const mode = get<HTMLDivElement>('mode');
const readout = get<HTMLSpanElement>('readout');
const stats = get<HTMLDivElement>('stats');
const inspector = get<HTMLDivElement>('inspector');
const recentEvents = get<HTMLDivElement>('recent-events');
const historyCount = get<HTMLParagraphElement>('history-count');
const speed = get<HTMLSelectElement>('speed');
const seedInput = get<HTMLInputElement>('seed');
const policySelect = get<HTMLSelectElement>('agent-policy');
const visibility = get<HTMLInputElement>('visibility');
const resourceSelect = get<HTMLSelectElement>('resource-mode');
const chosenResourceMode = () => resourceSelect.value === 'legacy' ? 'legacy' as const : 'physical' as const;
const thermalSelect = get<HTMLInputElement>('thermal');
const chosenThermal = () => chosenResourceMode() === 'physical' && thermalSelect.checked;
const biologySelect = get<HTMLSelectElement>('biology');
const durationSelect = get<HTMLSelectElement>('tick-duration');
const drinkingSelect = get<HTMLInputElement>('drinking');
const feedingSelect = get<HTMLInputElement>('feeding');
const turnoverSelect = get<HTMLInputElement>('turnover');
const maintenanceSelect=get<HTMLInputElement>('waste-maintenance');
const maintenanceCadence=get<HTMLInputElement>('maintenance-cadence');
const maintenanceThreshold=get<HTMLInputElement>('maintenance-threshold');
const adaptiveSelect = get<HTMLInputElement>('adaptive');
const discoverySelect = get<HTMLInputElement>('discovery');
const recoverySelect = get<HTMLInputElement>('search-recovery');
const lossRate = get<HTMLInputElement>('loss-rate');
const survivalOptions = () => ({
  adaptive:adaptiveSelect.checked,
  discovery:discoverySelect.checked,
  searchRecovery:recoverySelect.checked,
  wasteMaintenance:maintenanceSelect.checked?{isolatedWaste:true as const,cadenceTicks:Number(maintenanceCadence.value),
    minFragmentsPerOwner:Number(maintenanceThreshold.value),maxOwners:4,maxPairs:32,maxPairsPerOwner:8,protectedSampleIds:[]}:false as const,
  waterTurnover:turnoverSelect.checked?{lossMilligramsPerHour:Number(lossRate.value)}:false as const,
});
const drinkingOptions = () => drinkingSelect.checked ? {
  sources: [{ x: 30, y: 17, massKg: 16, temperatureC: 20 }],
  doseKg: 0.5, bodyCapacityKg: 1, thirstReliefPerKg: 1.6,
} : false as const;
const feedingOptions=()=>feedingSelect.checked?{
  sources:[{x:27,y:17,massKg:8,temperatureC:20,materialId:'sucrose',foodProfileId:'sucrose-crystal-v1'}],
  biologicalProfileId:'sucrose-digesting-omnivore-v1',doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:6.4,
}:false as const;
const scenarioBiology = () => drinkingSelect.checked || feedingSelect.checked ? {
  initial: { hunger: feedingSelect.checked?.95:0, thirst: drinkingSelect.checked?.95:0, fatigue: 0, condition: 1 },
} : chosenBiology();
const chosenBiology = () => biologySelect.value === 'on';
const chosenMode = (): WorldAgentMode => policySelect.value === 'legacy' ? 'legacy' :
  policySelect.value === 'motivated' ? 'motivated' : 'knowledge';
let world: World = createWorld(12345, { agentMode: chosenMode(), resourceMode: chosenResourceMode(), thermal: chosenThermal(), biology: scenarioBiology(), drinking: drinkingOptions(), feeding:feedingOptions(), ...survivalOptions(), tickDurationSeconds: Number(durationSelect.value) });
let selectedAgentId: number | null = null;
let running = true;
let selected: { x: number; y: number } | null = null;
let lastTime = performance.now();
let accumulatedMs = 0;

let historyWorld: World | undefined;
let historyTick = -1;

function renderRecentEvents(): void {
  // The browser observes history; it never publishes simulation events.
  if (historyWorld === world && historyTick === world.tick) return;
  historyWorld = world;
  historyTick = world.tick;
  const events = world.history.query().slice(-8).reverse();
  recentEvents.textContent = events.length === 0 ? 'No events yet.' : events.map(event => {
    const actor = event.actorId === undefined ? '' : ' actor #' + event.actorId;
    const target = event.targetId === undefined ? '' : ' target #' + event.targetId;
    const details = Object.entries(event.details ?? {}).filter(([key]) => key !== 'unit')
      .map(([key, value]) => key + '=' + (key === 'proficiency' && typeof value === 'number'
        ? (value * 100).toFixed(1) + '%' : typeof value === 'object' ? JSON.stringify(value) : String(value))).join(', ');
    return '#' + event.eventId + ' · tick ' + event.tick + '\n' + event.kind + actor + target +
      (details ? '\n' + details : '');
  }).join('\n\n');
  historyCount.textContent = 'Latest ' + events.length + ' · retained ' + world.history.size +
    ' / ' + world.history.capacity + ' · units and physical transfer receipts where applicable';
}

function physicalLines(kind: OwnerKind, id: number): string[] {
  if (!world.physicalInventory) return [];
  const owner = resourceOwnerId(kind, id);
  const samples = world.physicalInventory.forOwner(owner);
  const mass = samples.reduce((sum, s) => sum + s.massKg, 0);
  return [owner + ': ' + mass.toFixed(3) + ' kg · ' + samples.length + ' samples',
    ...samples.map(s => '  #' + s.sampleId + ' ' + s.materialId + ' ' + s.massKg + ' kg · ' +
      s.temperatureC.toFixed(3) + ' °C · ' + s.phase)];
}

function inspect(): void {
  if (!selected) return;
  const tracked = world.agents.find(a => a.id === selectedAgentId);
  const { x, y } = tracked ?? selected;
  const terrain = world.terrain[y * world.width + x];
  const deposits = world.deposits.filter((p) => p.x === x && p.y === y);
  const agents = world.agents.filter((p) => p.x === x && p.y === y);
  const structures = world.structures.filter((p) => p.x === x && p.y === y);
  const lines = [`Tile (${x}, ${y}) · ${terrain}`];
  for (const s of world.waterSources ?? []) if (s.x === x && s.y === y) {
    lines.push('Water source #' + s.id + ': ' + s.availableKg + ' kg liquid' +
      (s.availableKg === 0 ? ' (exhausted)' : ''));
    lines.push(...physicalLines('deposit', s.id));
  }
  for(const s of world.foodSources??[])if(s.x===x&&s.y===y){
    lines.push('Food source #'+s.id+': '+s.availableKg+' kg '+s.materialId+' · '+s.foodProfileId);
    lines.push(...physicalLines('deposit',s.id));
  }
  for (const deposit of deposits) lines.push(`${deposit.material} deposit #${deposit.id}: ${deposit.amount} remaining`);
  for (const agent of agents) lines.push(`${agent.faction} #${agent.id}: abstract energy ${agent.energy.toFixed(0)}, cargo ${agent.cargo.wood} wood / ${agent.cargo.stone} stone${agent.resting ? ' (resting)' : ''}`);
  for (const agent of agents) {
    const skill = agent.skills.gathering;
    if (world.consumption) {
      const body = world.consumption.getBody(agent.id);
      lines.push('  Body water: ' + world.consumption.reservoirMassKg(agent.id) +
        ' / ' + body.config.capacityKg + ' kg · sequence ' + body.lastSequence);
      if (agent.lastOutcome?.drinking) {
        const r = agent.lastOutcome.drinking;
        lines.push('  Committed drink: ' + r.massKg + ' kg · relief ' + r.thirstRelief.toFixed(4) +
          ' · source ' + r.sourceOwnerId + ' · sequence ' + r.sequence);
      }
      for (const e of agent.memory.query({kind:'water-source'})) {
        if (e.value.kind === 'water-source') lines.push('  Water #' + e.value.id + ' (' + e.value.x + ',' +
          e.value.y + '): ' + e.value.availableKg + ' kg last seen · ' + e.status +
          (e.value.availableKg === 0 ? ' / exhausted at sighting' : '') + ' · tick ' + e.lastObservedTick);
      }
    }
    if(world.feeding&&world.consumption){
      const n=world.consumption.getNutrition(agent.id),r=agent.lastOutcome?.feeding;
      lines.push('  Digestive contents '+world.consumption.digestiveMassKg(agent.id)+' / '+n.capacityKg+' kg · '+n.biologicalProfileId+' · sequence '+n.lastFeedingSequence);
      for(const s of world.physicalInventory!.forOwner(n.digestiveOwnerId)) lines.push('    #'+s.sampleId+' '+s.materialId+' '+s.massKg+' kg · '+s.temperatureC+' °C');
      if(r)lines.push('  Committed feed '+r.massKg+' kg · hunger relief '+r.hungerRelief+' · reference food energy '+r.referenceFoodEnergyJ+' J · metabolic credit '+r.metabolicEnergyCreditedJ+' J');
      for(const e of agent.memory.query({kind:'food-source'}))if(e.value.kind==='food-source')lines.push('  Food #'+e.value.id+' ('+e.value.x+','+e.value.y+') '+e.value.availableKg+' kg last seen · '+e.value.foodProfileId+' · '+e.status+' · tick '+e.lastObservedTick);
    }
    if (agent.lastOutcome) {
      const o = agent.lastOutcome;
      lines.push('  Resolved tick ' + o.tick + ': ' + o.requested + ' → ' + o.kind +
        ' (' + o.status + (o.reason ? '; ' + o.reason : '') + ')');
    }
    if (agent.biology && world.biology) {
      const b = agent.biology;
      const percent = (n: number) => (n * 100).toFixed(2) + '%';
      lines.push('  Hunger ' + percent(b.hunger) + ' · Thirst ' + percent(b.thirst),
        '  Fatigue ' + percent(b.fatigue) + ' · Condition ' + percent(b.condition),
        '  Current biological urgency (post-action): ' + rankMotivations(b, world.biology.config)
          .map(m => m.kind + ' ' + percent(m.urgency)).join(' > '),
        world.feeding ? '  Finite ingestion; no digestion, metabolism or replenishment.' : world.drinking ? (world.waterTurnover?'  Finite retained and waste water; no food or recycling.':'  Finite retained water; no food or waste removal.') :
          '  No feeding/drinking available; condition zero is not death.');
    }
    if(agent.discoveryState){
      const d=agent.discoveryState, sel=agent.surveySelection;
      const target=d.target===null?'none':Math.round((d.target%8)*(d.width-1)/7)+','+Math.round(Math.floor(d.target/8)*(d.height-1)/7);
      const seen=d.coverage.reduce((n,v)=>n+v,0);
      lines.push('  Individual survey waypoint (not a known resource): '+target,
        '  Approximate observed tiles: '+seen+' / '+(d.width*d.height)+' · observation tick '+(d.tick??'none'),
        '  Survey selected: '+(agent.recoveryArbitration?.surveyPlanned?'recovery proposal (see intention)':sel?sel.goal+' → ('+sel.to.x+','+sel.to.y+') · estimated novel edges '+sel.estimatedNewEdges:'no'),
        '  Target age '+d.targetAge+' · stagnant moves '+d.stagnant);
    }
    if(agent.recoveryState&&agent.recoveryArbitration){
      const s=agent.recoveryState,r=agent.recoveryArbitration;
      lines.push('  Recovery desired: '+r.desiredGoal+' · selected: '+(r.selectedGoal??'none')+' · '+r.reason,
        '  Base selection (explanation only): '+(r.base.selectedGoal??'none'),
        '  Survey proposal retained: '+r.surveyPlanned+' · attempts '+s.surveyMoves+' · stagnant '+s.stagnantMoves+' · retry '+s.retryAt,
        '  Observed novel/approaching/repeated surveys '+s.novelSurveys+'/'+s.approachingSurveys+'/'+s.repeatedSurveys,
        '  Cargo return attempts '+s.returnMoves+' · retry '+s.returnRetryAt,
        '  Feedback: '+(agent.adaptiveFeedback?.actual??'none')+' · commitment since '+s.adaptive.commitment.sinceTick);
      for(const e of r.evaluations)lines.push('    '+e.goal+' raw urgency '+r.base.evaluations.find(b=>b.goal===e.goal)?.urgency+
        ' · base '+e.baseScore+' · recovery '+e.score+' · '+e.adjustment+' · blocked until '+(e.blockedUntil??'—'));
      for(const v of [...s.adaptive.sources,...(s.nutrition?.sources??[])])if(v.retryAt>world.tick)
        lines.push('    Source #'+v.id+' excluded until '+v.retryAt);
    }
    if(agent.adaptiveState && agent.adaptiveArbitration){
      const s=agent.adaptiveState, r=agent.adaptiveArbitration;
      lines.push('  Adaptive desired: '+r.desiredGoal+' · actual selected: '+(r.selectedGoal??'none')+' · '+r.reason,
        '  Base selection (explanation only): '+(r.base.selectedGoal??'none'),
        '  Shared search streak '+s.searchStreak+' · retry tick '+s.searchRetryAt,
        '  Commitment since '+s.commitment.sinceTick+' · feedback '+(agent.adaptiveFeedback?.actual??'none'));
      for(const e of r.evaluations) lines.push('    '+e.goal+' base '+e.baseScore+' · adaptive '+e.score+
        ' · penalty '+e.progressPenalty+' · blocked until '+(e.blockedUntil??'—'));
      for(const e of s.evidence) lines.push('    '+e.goal+' attempts without relief/progress '+e.unsuccessful+
        ' · rejected '+e.rejected+' · discoveries '+e.discoveries+' · completed '+e.successes+' · retry '+e.retryAt);
      for(const v of s.sources) if(v.retryAt>world.tick) lines.push('    Source #'+v.id+' excluded until '+v.retryAt);
    }
    if(world.waterTurnover && world.consumption){
      const s=world.consumption.getWaterTurnover(agent.id), r=agent.lastOutcome?.waterTurnover;
      lines.push('  Waste compartment '+s.wasteOwnerId+': '+world.consumption.wasteMassKg(s.wasteOwnerId)+' kg',
        '  Turnover through '+s.throughMs+' ms · fractional numerator '+s.carryNumerator,
        '  Last committed loss '+(r?.massKg??0)+' kg');
      if(world.wasteMaintenanceState){
        const m=world.wasteMaintenanceState;
        lines.push('  Live waste fragments '+world.physicalInventory!.forOwner(s.wasteOwnerId).length,
          '  Last maintenance '+(m.lastReceipt?.tick??'none')+' · '+(m.lastReceipt?.status??'not run'),
          '  Last checked tick '+(m.lastCheckedTick??'none')+' · next owner after '+(m.cursor.lastOwnerId??'start'),
          '  Latest retired IDs '+(m.lastReceipt?.retiredIds.join(', ')||'none')+' · new IDs '+(m.lastReceipt?.createdIds.join(', ')||'none'),
          '  Historical loss receipts retain original sample IDs.');
      }
    }
    if (agent.motivation && agent.goalState) {
      const m = agent.motivation;
      lines.push('  Arbitration at tick ' + agent.goalState.lastTick + ' (pre-action)',
        '  Desired: ' + m.desiredGoal + ' · Selected: ' + (m.selectedGoal ?? 'none'),
        '  Reason: ' + m.reason + ' · Committed since: ' + agent.goalState.sinceTick);
      for (const e of m.evaluations) {
        lines.push('    ' + e.goal + ': urgency ' + e.urgency.toFixed(3) +
          ' · ' + e.feasibility + ' · evidence ' + e.opportunity +
          ' · cost ' + (e.estimatedActionCost?.toFixed(3) ?? '—') +
          ' · uncertainty ' + e.uncertaintyPenalty.toFixed(3) +
          ' · score ' + (e.score?.toFixed(3) ?? '—') +
          ' · target ' + (e.targetId ?? 'none') +
          (e.decision ? ' · ' + e.decision.intention : ''));
      }
    }
    if (world.agentMode !== 'legacy') {
      const obs = agent.observation;
      lines.push('  Intention: ' + (agent.decision?.intention ?? 'Awaiting first tick'));
      lines.push('  Memory: ' + agent.memory.size + ' / ' + agent.memory.capacity);
      lines.push('  Perception: ' + (obs ? 'tick ' + obs.tick + ' · ' + obs.terrain.length +
        ' tiles · ' + obs.deposits.length + ' deposits · ' + obs.agents.length +
        ' other agents · hub ' + (obs.hub ? 'visible' : 'not visible') : 'not yet sampled'));
      for (const m of agent.memory.query({ kind: 'deposit' })) {
        if (m.value.kind === 'deposit') lines.push('    ' + m.value.material + ' #' + m.value.id +
          ' (' + m.value.x + ',' + m.value.y + ') ' + m.value.amount + ' last seen · ' +
          m.status + ' · tick ' + m.lastObservedTick);
      }
    }
    lines.push('  Gathering #' + agent.id + ': ' + (skill.proficiency * 100).toFixed(1) +
      '% · ' + skill.attempts + ' practices · ' + skill.experience + ' XP');
  }
  for (const structure of structures) lines.push(`Hearth #${structure.id}: heat ${structure.heat.toFixed(1)}, fuel ${structure.fuel}`);
  if (world.hub.x === x && world.hub.y === y) {
    lines.push('Hub #' + world.hub.id + ': ' + world.inventory.wood + ' wood / ' + world.inventory.stone + ' stone');
    lines.push(...physicalLines('hub', world.hub.id));
  }
  for (const d of deposits) lines.push(...physicalLines('deposit', d.id));
  for (const a of agents) lines.push(...physicalLines('agent', a.id));
  for (const h of structures) lines.push(...physicalLines('structure', h.id));
  if (lines.length === 1) lines.push('No entities on this tile.');
  inspector.textContent = lines.join('\n');
}

function render(): void {
  canvas.width = world.width * TILE;
  canvas.height = world.height * TILE;
  drawWorld(context!, world, visibility.checked ?
    world.agents.find(a => a.id === selectedAgentId)?.observation : undefined);
  for (const s of world.waterSources ?? []) {
    context!.strokeStyle = s.availableKg > 0 ? '#48c9ff' : '#778899';
    context!.lineWidth = 2;
    context!.strokeRect(s.x * TILE + 1, s.y * TILE + 1, TILE - 2, TILE - 2);
  }
  for(const s of world.foodSources??[]){
    context!.strokeStyle=s.availableKg>0?'#eab45c':'#778899';context!.lineWidth=2;
    context!.strokeRect(s.x*TILE+3,s.y*TILE+3,TILE-6,TILE-6);
  }
  readout.textContent = `Tick ${world.tick.toLocaleString()} · ${world.width} × ${world.height}`;
  mode.textContent = running ? 'RUNNING' : 'PAUSED';
  mode.classList.toggle('paused', !running);
  pauseButton.textContent = running ? 'Pause' : 'Resume';
  const average = world.agents.reduce((sum, agent) => sum + agent.energy, 0) / world.agents.length;
  get<HTMLParagraphElement>('hearth-rule').textContent = world.resourceMode === 'physical' ?
    'Physical hearth retains fuel; combustion and abstract heat are disabled.' :
    'Once built, the hearth burns wood to generate and lose abstract heat over time.';
  get<HTMLParagraphElement>('biology-rule').textContent = world.biology ?
    (world.feeding ? 'Finite physical feeding: gold outline = food. Ingestion retains matter, without digestion or metabolic energy.' : world.drinking ? 'Finite physical drinking: blue outline = source, gray = exhausted. Waste is never potable. No food, replenishment or death.' :
    world.agentMode === 'motivated' ?
      'Incomplete deprivation scenario: motivated search cannot discover food or water yet. Voluntary rest is enabled; mandatory abstract-energy recovery takes priority. No consumption or death.' :
      'Incomplete deprivation scenario: no food or water consumption, death or motivation-driven actions. Abstract energy controls rest.') : '';
  stats.innerHTML = [
    ['Agent policy', world.agentMode],
    ['Adaptive motivation',world.adaptive?'Enabled':'Disabled'],
    ['Bounded resource discovery',world.discovery?'Enabled':'Disabled'],
    ['Geographic recovery',world.searchRecovery?'Enabled':'Disabled'],
    ['Water turnover',world.waterTurnover?world.waterTurnover.lossMilligramsPerHour+' mg/hour':'Disabled'],
    ['Waste maintenance',world.wasteMaintenance?'Every '+world.wasteMaintenance.cadenceTicks+' ticks, threshold '+world.wasteMaintenance.minFragmentsPerOwner:'Disabled'],
    ...(world.wasteMaintenanceState?[['Waste fragments',world.agents.reduce((n,a)=>n+world.physicalInventory!.forOwner(world.consumption!.getWaterTurnover(a.id).wasteOwnerId).length,0)],
      ['Maintenance last check',world.wasteMaintenanceState.lastCheckedTick??'none'],
      ['Maintenance last result',world.wasteMaintenanceState.lastReceipt?.status??'none'],
      ['Latest combinations',world.wasteMaintenanceState.lastReceipt?.combinations??0],
      ['Protected IDs',world.wasteMaintenanceState.protectedSampleIds.length]]:[]),
    ...(world.waterTurnover ? [['Waste water (kg)',world.agents.reduce((n,a)=>n+world.consumption!.wasteMassKg(world.consumption!.getWaterTurnover(a.id).wasteOwnerId),0)]]:[]),
    ...(world.enhancedTick ? [['Completed tick',world.enhancedTick.completedTick],['Tick status',world.enhancedTick.phase]]:[]),
    ['Biological needs', world.biology ? 'Enabled' : 'Disabled'],
    ...(world.drinking ? [
      ['Source water (kg)', world.waterSources!.reduce((n,s)=>n+s.availableKg,0)],
      ['Retained body water (kg)', world.agents.reduce((n,a)=>n+world.consumption!.reservoirMassKg(a.id),0)],
    ] : []),
    ...(world.feeding?[['Food source (kg)',world.foodSources!.reduce((n,s)=>n+s.availableKg,0)],
      ['Retained food (kg)',world.agents.reduce((n,a)=>n+world.consumption!.digestiveMassKg(a.id),0)]]:[]),
    ['Modeled seconds / tick', world.tickDurationSeconds],
    ['Modeled elapsed seconds', world.tick * world.tickDurationSeconds],
    ['Resource mode', world.resourceMode],
    ['Thermal contacts', world.thermal ? 'Enabled' : 'Disabled'],
    ...(world.thermal ? [
      ['Contact conductance (W/K)', world.thermal.config.conductanceWPerK],
      ['Contacts / tick budget', world.thermal.config.maxContactsPerTick],
      ['Event threshold (J)', world.thermal.config.eventThresholdJ],
    ] : []),
    ['Agents', world.agents.length], ['Average abstract energy', `${average.toFixed(0)} / 100`],
    ['Wood stored', world.inventory.wood], ['Stone stored', world.inventory.stone],
    ['Wood harvested', world.stats.woodHarvested], ['Stone harvested', world.stats.stoneHarvested],
    ['Hearths', world.stats.hearthsBuilt],
    ['Hearth heat', world.structures[0] ? world.structures[0].heat.toFixed(1) : '—'],
  ].map(([label, value]) => `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`).join('');
  inspect();
  renderRecentEvents();
}

function advanceBrowserTick(): void {
  try { stepWorld(world); }
  catch(error) { running=false; accumulatedMs=0; inspector.textContent='Simulation halted: '+String(error); }
}
function frame(now: number): void {
  const dt = Math.min(now - lastTime, 200);
  lastTime = now;
  if (running) {
    accumulatedMs += dt;
    const tickMs = 1000 / Number(speed.value);
    let steps = 0;
    while (accumulatedMs >= tickMs && steps < 10) {
      advanceBrowserTick();
      if(!running)break;
      accumulatedMs -= tickMs;
      steps++;
    }
    if (steps === 10) accumulatedMs = 0; // Never spiral when the tab is inactive.
  }
  render();
  requestAnimationFrame(frame);
}

pauseButton.addEventListener('click', () => { running = !running; accumulatedMs = 0; });
get<HTMLButtonElement>('step').addEventListener('click', () => {
  running = false;
  accumulatedMs = 0;
  advanceBrowserTick();
  render();
});
function regenerate(): void {
  // The UI makes the required dependency visible rather than silently falling back.
  if(!drinkingSelect.checked)turnoverSelect.checked=false;
  turnoverSelect.disabled=!drinkingSelect.checked;
  if(!turnoverSelect.checked)maintenanceSelect.checked=false;
  maintenanceSelect.disabled=!turnoverSelect.checked;
  if(recoverySelect.checked){adaptiveSelect.checked=true;discoverySelect.checked=true;}
  adaptiveSelect.disabled=recoverySelect.checked;discoverySelect.disabled=recoverySelect.checked;
  if(adaptiveSelect.checked||discoverySelect.checked)policySelect.value='motivated';
  if (drinkingSelect.checked||feedingSelect.checked) { policySelect.value = 'motivated'; resourceSelect.value = 'physical'; }
  policySelect.disabled = drinkingSelect.checked||feedingSelect.checked||adaptiveSelect.checked||discoverySelect.checked;
  resourceSelect.disabled = drinkingSelect.checked||feedingSelect.checked;
  thermalSelect.disabled = chosenResourceMode() === 'legacy';
  if (chosenMode() === 'motivated') biologySelect.value = 'on';
  biologySelect.disabled = chosenMode() === 'motivated';
  const seed = Number(seedInput.value);
  if (!Number.isFinite(seed)) { seedInput.value = '12345'; return; }
  world = createWorld(Math.trunc(seed), { agentMode: chosenMode(), resourceMode: chosenResourceMode(), thermal: chosenThermal(), biology: scenarioBiology(), drinking: drinkingOptions(), feeding:feedingOptions(), ...survivalOptions(), tickDurationSeconds: Number(durationSelect.value) });
  selectedAgentId = null;
  selected = null;
  inspector.textContent = 'Click a tile to inspect its terrain and entities.';
  accumulatedMs = 0;
  render();
 }
get<HTMLButtonElement>('reset').addEventListener('click', regenerate);
policySelect.addEventListener('change', regenerate);
resourceSelect.addEventListener('change', () => {
  thermalSelect.disabled = chosenResourceMode() === 'legacy';
  regenerate();
});
thermalSelect.addEventListener('change', regenerate);
biologySelect.addEventListener('change', regenerate);
drinkingSelect.addEventListener('change', regenerate);
feedingSelect.addEventListener('change',regenerate);
turnoverSelect.addEventListener('change', regenerate);
maintenanceSelect.addEventListener('change',regenerate);
maintenanceCadence.addEventListener('change',regenerate);
maintenanceThreshold.addEventListener('change',regenerate);
adaptiveSelect.addEventListener('change', regenerate);
discoverySelect.addEventListener('change', regenerate);
recoverySelect.addEventListener('change', regenerate);
lossRate.addEventListener('change', regenerate);
durationSelect.addEventListener('change', regenerate);
visibility.addEventListener('change', render);
canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) * canvas.width / rect.width / TILE);
  const y = Math.floor((event.clientY - rect.top) * canvas.height / rect.height / TILE);
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return;
  selected = { x, y };
  selectedAgentId = world.agents.filter(a => a.x === x && a.y === y)
    .sort((a,b) => a.id-b.id)[0]?.id ?? null;
  inspect();
});
render();
requestAnimationFrame(frame);
