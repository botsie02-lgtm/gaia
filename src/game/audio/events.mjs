// Read-only adapter for a trusted committed ledger projection. Not an authority.
const positive = v => typeof v === 'number' && Number.isFinite(v) && v > 0;
const cursor = n => Number.isSafeInteger(n) && n >= 1;
const tick = n => Number.isSafeInteger(n) && n >= 0;
export function committedCue(e) {
  if (!e || (e.status !== undefined && e.status !== 'committed') ||
      (e.details?.status !== undefined && e.details.status !== 'committed')) return null;
  const d = e.details;
  if (e.kind === 'resource.harvested' && positive(d?.amount)) {
    if (d.material === 'stone') return 'audio/stone-pickup';
    if (d.material === 'wood') return 'audio/wood-harvest';
  }
  if (e.kind === 'stockpile.delivered' && (positive(d?.wood) || positive(d?.stone)))
    return 'audio/stockpile-delivery';
  return null;
}
/** beginSession must be called by the controller on each new world/reset, with
 * a fresh session ID and current ledger cursor. Existing history is silent.
 * consume receives full retained ledger snapshots, not arbitrary action intents.
 * Only observer mode supported. Player mode fails closed until hearing policy exists. */
export class CommittedAudioAdapter {
  #engine; #session; #next = 1; #lastTick = 0; #maxAge; #maxEvents;
  constructor(engine, {maxAgeTicks = 2, maxEventsPerFrame = 8} = {}) {
    if (!tick(maxAgeTicks) || !cursor(maxEventsPerFrame) || maxEventsPerFrame > 64)
      throw new RangeError('Invalid adapter bounds');
    this.#engine = engine; this.#maxAge = maxAgeTicks; this.#maxEvents = maxEventsPerFrame;
  }
  beginSession(sessionId, nextEventId, currentTick = 0) {
    if (typeof sessionId !== 'string' || !sessionId.trim() || !cursor(nextEventId) || !tick(currentTick) ||
        sessionId === this.#session) throw new TypeError('Use a fresh world session ID and cursor');
    this.#engine.reset(); this.#session = sessionId; this.#next = nextEventId; this.#lastTick = currentTick;
  }
  consume({sessionId, mode, currentTick, ledger, listener, positionFor}) {
    if (this.#session === undefined || sessionId !== this.#session ||
        !tick(currentTick) || currentTick < this.#lastTick ||
        ledger?.version !== 1 || !cursor(ledger.nextEventId) || ledger.nextEventId < this.#next ||
        !Array.isArray(ledger.events) || !cursor(ledger.capacity) ||
        ledger.events.length !== Math.min(ledger.capacity, ledger.nextEventId - 1)) return 0;
    const first = ledger.nextEventId - ledger.events.length;
    // Reject malformed/partial ledger before consuming anything.
    let previousTick = 0;
    for (let i = 0; i < ledger.events.length; i++) {
      const e = ledger.events[i];
      if (e?.eventId !== first+i || !tick(e.tick) || e.tick < previousTick || e.tick > currentTick) return 0;
      previousTick = e.tick;
    }
    const start = Math.max(first, this.#next);
    this.#next = ledger.nextEventId; this.#lastTick = currentTick;
    // Consume watermark even when muted, locked, unsupported or over budget.
    if (mode !== 'observer' || typeof positionFor !== 'function' || !listener) return 0;
    let admitted = 0, considered = 0;
    // Most recent events first when overloaded; never catch up on discarded history.
    for (let id = ledger.nextEventId-1; id >= start && considered < this.#maxEvents; id--) {
      const e = ledger.events[id-first];
      if (currentTick-e.tick > this.#maxAge) break;
      const cue = committedCue(e);
      if (!cue) continue;
      considered++;
      let source;
      try { source = positionFor(e); } catch { continue; }
      if (!source) continue;
      if (this.#engine.play(cue, {source, listener}) !== null) admitted++;
    }
    return admitted;
  }
}
