// Native Web Audio backend. Context construction/resume must be called by user gesture.
export class BrowserAudioBackend {
  #context; #master; #effects; #ambience; #cache = new Map(); #base; #closed = false;
  constructor(base = '/game/audio/') { this.#base = base; }
  async activate() {
    if (this.#closed) throw new Error('Audio backend disposed');
    if (!this.#context) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) throw new Error('Web Audio unavailable');
      const c = this.#context = new Context();
      this.#master = c.createGain(); this.#effects = c.createGain(); this.#ambience = c.createGain();
      this.#effects.connect(this.#master); this.#ambience.connect(this.#master);
      this.#master.connect(c.destination);
    }
    await this.#context.resume();
  }
  running() { return this.#context?.state === 'running' && !this.#closed; }
  volumes(s) {
    if (!this.#context || this.#closed) return;
    this.#master.gain.value = s.muted ? 0 : s.master;
    this.#effects.gain.value = s.effects;
    this.#ambience.gain.value = s.ambience;
  }
  async load(sound, signal) {
    if (this.#closed || signal.aborted) throw new Error('Audio load cancelled');
    if (this.#cache.has(sound.id)) return this.#cache.get(sound.id);
    const response = await fetch(this.#base + sound.file, {signal});
    if (!response.ok) throw new Error('Audio asset missing');
    const bytes = await response.arrayBuffer();
    const buffer = await this.#context.decodeAudioData(bytes);
    if (this.#closed || signal.aborted) throw new Error('Audio load cancelled');
    // decodeAudioData resamples to context sample rate; loop points are seconds.
    if (buffer.numberOfChannels !== sound.channels || Math.abs(buffer.duration - sound.durationSeconds) > .002)
      throw new Error('Decoded audio does not match manifest');
    this.#cache.set(sound.id, buffer);
    return buffer;
  }
  start(sound, buffer, position, ended) {
    if (!this.running()) throw new Error('Audio context not running');
    const c = this.#context, source = c.createBufferSource(), gain = c.createGain();
    const pan = typeof c.createStereoPanner === 'function' ? c.createStereoPanner() : null;
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true; source.onended = null;
      try { source.stop(); } catch { /* source not started or already ended */ }
      source.disconnect(); gain.disconnect(); pan?.disconnect();
    };
    try {
      source.buffer = buffer;
      if (sound.loop) {
        source.loop = true;
        source.loopStart = sound.loop.startFrame / sound.sampleRateHz;
        source.loopEnd = sound.loop.endFrame / sound.sampleRateHz;
      }
      gain.gain.value = position.gain;
      source.connect(gain);
      const bus = sound.bus === 'effects' ? this.#effects : this.#ambience;
      if (pan) { pan.pan.value = position.pan; gain.connect(pan); pan.connect(bus); }
      else gain.connect(bus);
      source.onended = () => { stop(); ended(); };
      source.start();
      return {stop};
    } catch (error) { stop(); throw error; }
  }
  async close() {
    if (this.#closed) return;
    this.#closed = true; this.#cache.clear();
    this.#master?.disconnect(); this.#effects?.disconnect(); this.#ambience?.disconnect();
    if (this.#context && this.#context.state !== 'closed') await this.#context.close();
  }
}
