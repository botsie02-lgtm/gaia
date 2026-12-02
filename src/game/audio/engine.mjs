// Presentation only: no simulation dependency, clocks, RNG, or event publication.
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const unit = v => {
  if (!Number.isFinite(v)) throw new RangeError('Volume must be finite');
  return clamp(v, 0, 1);
};
const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
export function spatial(source, listener, radius = 12) {
  if (!point(source) || !point(listener) || !Number.isFinite(radius) || radius <= 0)
    throw new RangeError('Invalid audio position or radius');
  const dx = source.x - listener.x, dy = source.y - listener.y;
  const distance = Math.hypot(dx, dy);
  return { gain: Math.max(0, 1 - distance / radius) ** 2, pan: clamp(dx / radius, -1, 1) };
}
export function validateManifest(manifest) {
  if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.sounds) || !manifest.sounds.length ||
      manifest.sounds.length > 128) throw new TypeError('Invalid sound manifest');
  const sounds = new Map();
  for (const s of manifest.sounds) {
    if (!s || !/^audio\/[a-z0-9-]+$/.test(s.id) || s.file !== s.id.slice(6) + '.wav' ||
        sounds.has(s.id) || s.format !== 'WAV PCM16' ||
        !Number.isSafeInteger(s.sampleRateHz) || s.sampleRateHz < 8000 || s.sampleRateHz > 48000 ||
        s.channels !== 1 || !Number.isFinite(s.durationSeconds) || s.durationSeconds <= 0 || s.durationSeconds > 30 ||
        !['effects','ambience'].includes(s.bus) || !s.label || !s.usage ||
        !s.provenance?.source || !s.provenance?.generator || !s.provenance?.license ||
        !Number.isSafeInteger(s.provenance.seed))
      throw new TypeError('Invalid or duplicate sound metadata');
    const frames = s.durationSeconds * s.sampleRateHz;
    if (!Number.isSafeInteger(frames) || (s.bus === 'ambience' ?
        (!s.loop || !Number.isSafeInteger(s.loop.startFrame) || !Number.isSafeInteger(s.loop.endFrame) ||
         s.loop.startFrame < 0 || s.loop.endFrame > frames || s.loop.startFrame >= s.loop.endFrame) : s.loop !== null))
      throw new TypeError('Invalid loop metadata');
    sounds.set(s.id, Object.freeze({ ...s, loop: s.loop && Object.freeze({...s.loop}),
      provenance: Object.freeze({...s.provenance}) }));
  }
  return sounds;
}

/** Backend contract: activate(), running(), volumes(settings), load(sound, signal),
 * start(sound, buffer, spatial, ended) -> {stop()}, close(). */
export class AudioEngine {
  #backend; #sounds; #voices = new Map(); #next = 1; #disposed = false; #activation;
  #settings = { master: .65, effects: .8, ambience: .45, muted: false };
  #max; #maxAmbience; #ready = false;
  constructor(manifest, backend, { maxVoices = 12, maxAmbience = 3 } = {}) {
    if (!Number.isSafeInteger(maxVoices) || maxVoices < 1 || maxVoices > 64 ||
        !Number.isSafeInteger(maxAmbience) || maxAmbience < 0 || maxAmbience > maxVoices)
      throw new RangeError('Invalid voice limits');
    this.#sounds = validateManifest(manifest);
    this.#backend = backend;
    this.#max = maxVoices; this.#maxAmbience = maxAmbience;
  }
  get settings() { return Object.freeze({...this.#settings}); }
  get voiceCount() { return this.#voices.size; }
  hasVoice(key) { return this.#voices.has(key); }
  get ready() { return !this.#disposed && this.#ready && this.#backend.running(); }
  get disposed() { return this.#disposed; }
  async activate() {
    if (this.#disposed) return false;
    if (this.#activation) return this.#activation;
    // Call activate synchronously within the user's click stack, before any await.
    this.#activation = (async () => {
      try {
        await this.#backend.activate();
        if (this.#disposed) return false;
        this.#backend.volumes(this.#settings);
        this.#ready = this.#backend.running();
        return this.#ready;
      } catch { this.#ready = false; return false; }
    })();
    try { return await this.#activation; } finally { this.#activation = undefined; }
  }
  setVolume(bus, value) {
    if (!['master','effects','ambience'].includes(bus)) throw new TypeError('Unknown audio bus');
    this.#settings = {...this.#settings, [bus]: unit(value)};
    if (!this.#disposed) this.#backend.volumes(this.#settings);
  }
  setMuted(muted) {
    if (typeof muted !== 'boolean') throw new TypeError('Mute must be boolean');
    this.#settings = {...this.#settings, muted};
    if (!this.#disposed) this.#backend.volumes(this.#settings);
    if (muted) this.reset();
  }
  // Returns voice ID synchronously on admission, or null. No queued locked playback.
  play(id, { source, listener, radius = 12 } = {}) {
    const sound = this.#sounds.get(id);
    if (!sound || !this.ready || this.#settings.muted || this.#voices.size >= this.#max) return null;
    if (sound.bus === 'ambience' && [...this.#voices.values()].filter(v => v.sound.bus === 'ambience').length >= this.#maxAmbience) return null;
    if (sound.loop && [...this.#voices.values()].some(v => v.sound.id === id)) return null;
    let location = {gain: 1, pan: 0};
    if (source !== undefined || listener !== undefined) {
      try { location = spatial(source, listener, radius); } catch { return null; }
    }
    if (!location.gain || this.#next >= Number.MAX_SAFE_INTEGER) return null;
    const key = this.#next++;
    const voice = { sound, controller: new AbortController(), handle: undefined };
    this.#voices.set(key, voice); // Reserve before loading; pending voices count.
    void this.#start(key, voice, location);
    return key;
  }
  async #start(key, voice, location) {
    try {
      const buffer = await this.#backend.load(voice.sound, voice.controller.signal);
      if (this.#voices.get(key) !== voice) return;
      if (!this.ready || this.#settings.muted) { this.stop(key); return; }
      const handle = this.#backend.start(voice.sound, buffer, location, () => this.stop(key));
      if (this.#voices.get(key) === voice) voice.handle = handle;
      else handle.stop();
    } catch { this.stop(key); }
  }
  stop(key) {
    const voice = this.#voices.get(key);
    if (!voice) return false;
    this.#voices.delete(key);
    voice.controller.abort();
    try { voice.handle?.stop(); } catch { /* already ended */ }
    return true;
  }
  reset() { for (const key of this.#voices.keys()) this.stop(key); }
  async dispose() {
    if (this.#disposed) return;
    this.#disposed = true; this.#ready = false; this.reset();
    try { await this.#backend.close(); } catch { /* already closed */ }
  }
}
