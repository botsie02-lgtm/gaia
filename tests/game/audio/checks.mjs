// Portable test definitions; Node's test runner registers these in audio.test.mjs.
export function registerChecks({test, AudioEngine, spatial, validateManifest, CommittedAudioAdapter,
  committedCue, BrowserAudioBackend, synthesize, manifest, readAsset}) {
  const equal = (a,b) => { if (!Object.is(a,b)) throw Error('Expected '+JSON.stringify(b)+', got '+JSON.stringify(a)); };
  const ok = (v, msg='Assertion failed') => { if (!v) throw Error(msg); };
  const throws = fn => { let failed=false;try{fn();}catch{failed=true;}ok(failed,'Expected throw'); };
  const flush = async () => { for(let i=0;i<8;i++) await Promise.resolve(); };
  class Fake {
    runningFlag=false; starts=[]; stops=0; closes=0; gains; fail=false; pending=[];
    async activate(){if(this.fail)throw Error('autoplay');this.runningFlag=true;}
    running(){return this.runningFlag;}
    volumes(s){this.gains={...s};}
    async load(sound,signal){if(this.defer)return new Promise(resolve=>this.pending.push({resolve,signal}));if(this.missing)throw Error('missing');return sound.id;}
    start(sound,buffer,position,ended){const v={sound,buffer,position,ended};this.starts.push(v);let stopped=false;return{stop:()=>{if(!stopped){stopped=true;this.stops++;}}};}
    async close(){this.closes++;this.runningFlag=false;}
  }
  const make=async opts=>{const backend=new Fake(),engine=new AudioEngine(manifest,backend,opts);await engine.activate();return {backend,engine};};
  const id='audio/stone-pickup', water='audio/water', wind='audio/wind';
  const event=(eventId,tick=1,patch={})=>({eventId,tick,kind:'resource.harvested',details:{material:'stone',amount:1},...patch});
  const ledger=(events,nextEventId=events.length+1,capacity=4096)=>({version:1,capacity,nextEventId,events});
  const frame=(events,more={})=>({sessionId:'world-A',mode:'observer',currentTick:1,ledger:ledger(events),listener:{x:0,y:0},positionFor:()=>({x:1,y:0}),...more});
  test('manifest is valid, contains distinct cues and rejects invalid paths or loop bounds',()=>{
    equal(validateManifest(manifest).size,11);
    for(const patch of [{file:'../bad.wav'},{sampleRateHz:0},{channels:2},{loop:{startFrame:0,endFrame:5}},{durationSeconds:Infinity}])
      throws(()=>validateManifest({...manifest,sounds:[{...manifest.sounds[0],...patch}]}));
    throws(()=>validateManifest({...manifest,sounds:[manifest.sounds[0],manifest.sounds[0]]}));
  });
  test('all eleven committed WAVs match manifest, PCM headers and reproducible synthesis',async()=>{
    for(const s of manifest.sounds){
      const bytes=await readAsset(s.file),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
      const ascii=(off,n)=>String.fromCharCode(...bytes.slice(off,off+n));
      equal(ascii(0,4),'RIFF');equal(ascii(8,4),'WAVE');equal(ascii(36,4),'data');
      equal(v.getUint32(4,true),bytes.length-8);equal(v.getUint16(20,true),1);
      equal(v.getUint16(22,true),s.channels);equal(v.getUint32(24,true),s.sampleRateHz);
      equal(v.getUint16(34,true),16);equal(v.getUint32(40,true),bytes.length-44);
      equal(bytes.length,44+s.durationSeconds*s.sampleRateHz*2);
      const generated=synthesize(s.id.slice(6),s.durationSeconds,s.provenance.seed);
      equal(bytes.length,generated.length);ok(bytes.every((b,i)=>b===generated[i]),'Non-reproducible '+s.file);
      let peak=0;for(let i=44;i<bytes.length;i+=2)peak=Math.max(peak,Math.abs(v.getInt16(i,true)));
      ok(peak>100&&peak<32767,'Silent or clipped '+s.file);
    }
  });
  test('spatial attenuation, direction and invalid coordinates',()=>{
    equal(spatial({x:0,y:0},{x:0,y:0}).gain,1);
    equal(spatial({x:6,y:0},{x:0,y:0}).gain,.25);
    equal(spatial({x:-6,y:0},{x:0,y:0}).pan,-.5);
    equal(spatial({x:0,y:12},{x:0,y:0}).gain,0);
    throws(()=>spatial({x:NaN,y:0},{x:0,y:0}));
    throws(()=>spatial({x:0,y:0},{x:0,y:0},0));
  });
  test('autoplay lock and rejection are silent; gesture retry enables new sounds only',async()=>{
    const b=new Fake(),e=new AudioEngine(manifest,b);
    equal(e.play(id),null);b.fail=true;equal(await e.activate(),false);equal(e.play(id),null);
    b.fail=false;equal(await e.activate(),true);equal(b.starts.length,0);
    ok(e.play(id)!==null);await flush();equal(b.starts.length,1);
  });
  test('volume clamping and independent buses reject non-finite inputs',async()=>{
    const {engine:e,backend:b}=await make();
    e.setVolume('master',2);e.setVolume('effects',-.3);e.setVolume('ambience',.2);
    equal(b.gains.master,1);equal(b.gains.effects,0);equal(b.gains.ambience,.2);
    throws(()=>e.setVolume('effects',NaN));throws(()=>e.setVolume('no',.5));
    equal(e.settings.effects,0);ok(Object.isFrozen(e.settings));
  });
  test('mute clears active and pending voices; unmute never resumes',async()=>{
    const {engine:e,backend:b}=await make();e.play(id);await flush();b.defer=true;e.play(water);
    e.setMuted(true);equal(e.voiceCount,0);equal(b.stops,1);ok(b.pending[0].signal.aborted);
    b.pending[0].resolve('late');await flush();equal(b.starts.length,1);equal(e.play(id),null);
    e.setMuted(false);equal(e.voiceCount,0);equal(b.starts.length,1);
  });
  test('voice limits include pending requests and reserve ambience cap; duplicate loop rejected',async()=>{
    const {engine:e,backend:b}=await make({maxVoices:3,maxAmbience:1});b.defer=true;
    const a=e.play(water);ok(a!==null);equal(e.play(water),null);equal(e.play(wind),null);
    ok(e.play(id)!==null);ok(e.play(id)!==null);equal(e.play(id),null);equal(e.voiceCount,3);
    e.stop(a);ok(e.play(wind)!==null);equal(e.voiceCount,3);e.reset();equal(e.voiceCount,0);
    for(const p of b.pending)p.resolve('late');await flush();equal(b.starts.length,0);
  });
  test('natural end, explicit stop and reset release voice slots',async()=>{
    const {engine:e,backend:b}=await make();const a=e.play(id);await flush();ok(e.hasVoice(a));
    b.starts[0].ended();equal(e.voiceCount,0);equal(b.stops,1);equal(e.stop(a),false);
    const k=e.play(water);await flush();ok(e.stop(k));equal(e.voiceCount,0);equal(b.stops,2);
  });
  test('dispose closes backend once, cancels loading and cannot reactivate',async()=>{
    const {engine:e,backend:b}=await make();b.defer=true;e.play(id);await e.dispose();await e.dispose();
    equal(b.closes,1);equal(e.voiceCount,0);ok(b.pending[0].signal.aborted);
    b.pending[0].resolve('late');await flush();equal(b.starts.length,0);equal(await e.activate(),false);
  });
  test('unknown, missing, invalid or inaudible sounds are harmless',async()=>{
    const {engine:e,backend:b}=await make();
    equal(e.play('unknown'),null);equal(e.play(id,{source:{x:0,y:0}}),null);
    equal(e.play(id,{source:{x:12,y:0},listener:{x:0,y:0}}),null);
    b.missing=true;ok(e.play(id)!==null);await flush();equal(e.voiceCount,0);equal(b.starts.length,0);
  });
  test('only supported committed ledger kinds and positive quantities map to cues',()=>{
    equal(committedCue(event(1)),id);
    equal(committedCue(event(2,1,{details:{material:'wood',amount:1}})),'audio/wood-harvest');
    equal(committedCue(event(3,1,{kind:'stockpile.delivered',details:{wood:1,stone:0}})),'audio/stockpile-delivery');
    for(const patch of [{status:'pending'},{status:'rejected'},{status:'unsupported'},{status:'unresolved'},
      {details:{material:'stone',amount:1,status:'rejected'}},{details:{material:'stone',amount:0}},
      {kind:'projectile.impact'},{kind:'stone.release'},{kind:'hearth.fuel_consumed'},{kind:'resource.depleted'}])
      equal(committedCue(event(1,1,patch)),null);
  });
  test('session start ignores old history, repeated snapshots dedupe, new events play once',async()=>{
    const {engine:e,backend:b}=await make();const a=new CommittedAudioAdapter(e);
    a.beginSession('world-A',2,1);equal(a.consume(frame([event(1)])),0);
    equal(a.consume(frame([event(1),event(2)])),1);
    equal(a.consume(frame([event(1),event(2)])),0);await flush();equal(b.starts.length,1);
  });
  test('ledger eviction, age limit and stale frames do not replay obsolete sounds',async()=>{
    const {engine:e,backend:b}=await make();const a=new CommittedAudioAdapter(e,{maxAgeTicks:1});
    a.beginSession('world-A',1,0);
    const retained=ledger([event(10,2),event(11,8)],12,2);
    equal(a.consume(frame([], {currentTick:8,ledger:retained})),1);
    equal(a.consume(frame([], {currentTick:8,ledger:retained})),0);
    equal(a.consume(frame([event(1)])),0);await flush();equal(b.starts.length,1);
  });
  test('reset cancels voices and old sessions; event IDs may restart in new session',async()=>{
    const {engine:e,backend:b}=await make();const a=new CommittedAudioAdapter(e);
    a.beginSession('world-A',1);equal(a.consume(frame([event(1)])),1);await flush();
    a.beginSession('world-B',1);equal(e.voiceCount,0);equal(b.stops,1);
    equal(a.consume(frame([event(1),event(2)])),0);
    equal(a.consume(frame([event(1)],{sessionId:'world-B'})),1);await flush();equal(b.starts.length,2);
  });
  test('muted, locked, player and prototype frames advance cursor without playback or knowledge leak',async()=>{
    const b=new Fake(),e=new AudioEngine(manifest,b),a=new CommittedAudioAdapter(e);
    a.beginSession('world-A',1);equal(a.consume(frame([event(1)])),0);await e.activate();
    e.setMuted(true);equal(a.consume(frame([event(1),event(2)])),0);e.setMuted(false);
    let looked=0;const lookup=()=>{looked++;return{x:0,y:0};};
    equal(a.consume(frame([event(1),event(2),event(3)],{mode:'player',positionFor:lookup})),0);
    equal(a.consume(frame([event(1),event(2),event(3),event(4)],{mode:'prototype',positionFor:lookup})),0);
    equal(looked,0);equal(a.consume(frame([event(1),event(2),event(3),event(4)])),0);
    await flush();equal(b.starts.length,0);
  });
  test('malformed ledger is ignored atomically and frame budget drops excess without catch-up',async()=>{
    const {engine:e,backend:b}=await make();const a=new CommittedAudioAdapter(e,{maxEventsPerFrame:1});
    a.beginSession('world-A',1);
    equal(a.consume(frame([event(2),event(2)])),0);
    equal(a.consume(frame([event(1),event(2)])),1);
    equal(a.consume(frame([event(1),event(2)])),0);await flush();equal(b.starts.length,1);
  });
  test('missing spatial projection is silent and not replayed later',async()=>{
    const {engine:e,backend:b}=await make();const a=new CommittedAudioAdapter(e);a.beginSession('world-A',1);
    equal(a.consume(frame([event(1)],{positionFor:()=>undefined})),0);equal(a.consume(frame([event(1)])),0);
    await flush();equal(b.starts.length,0);
  });
}
