import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { AnimationPlayer, validateManifest, directionFromDelta, selectObservedClip, ACTIONS, DIRECTIONS } from '../../../src/game/characters/player.mjs';
import { makeManifest, png, pixels } from '../../../src/game/characters/generate.mjs';
const root=new URL('../../../public/game/characters/',import.meta.url);
const raw=JSON.parse(readFileSync(new URL('manifest.json',root),'utf8'));
const clone=()=>JSON.parse(JSON.stringify(raw));
test('manifest is detached, frozen, complete and reproducible',()=>{
 const m=validateManifest(raw);
 assert.deepEqual(raw,makeManifest());
 assert.notEqual(m,raw);assert.ok(Object.isFrozen(m.clips.walk.directions.east[0]));
 assert.equal(m.appearances.length,2);assert.equal(m.frameCount,160);
 for(const a of ACTIONS)assert.deepEqual(Object.keys(m.clips[a].directions),DIRECTIONS);
});
test('rejects invalid bounds, durations, counts, provenance and prototypes',()=>{
 for(const change of [
  m=>m.clips.walk.directions.east[0].x=m.sheetWidth,
  m=>m.clips.walk.directions.east[0].durationMs=0,
  m=>m.clips.walk.directions.east[0].durationMs=Infinity,
  m=>m.frameCount++,m=>m.appearances[0].source='',
  m=>m.clips.throw.status='outcome-visual',
  m=>m.clips.walk.directions.east[0]={...m.clips.walk.directions.west[0]},
  m=>delete m.clips.idle.directions.east,
 ]){const m=clone();change(m);assert.throws(()=>validateManifest(m),RangeError);}
});
test('PNG assets match generator exactly, decode to original pixel grids and have distinct palettes',()=>{
 const m=validateManifest(raw), palettes=[];
 for(let v=0;v<m.appearances.length;v++){
  const file=readFileSync(new URL(m.appearances[v].path.split('/').at(-1),root));
  assert.deepEqual(file,Buffer.from(png(m,v)));
  assert.equal(file.readUInt32BE(16),m.sheetWidth);assert.equal(file.readUInt32BE(20),m.sheetHeight);
  const chunks=[];let palette;
  for(let p=8;p<file.length;){const n=file.readUInt32BE(p),type=file.toString('ascii',p+4,p+8),data=file.subarray(p+8,p+8+n);if(type==='IDAT')chunks.push(data);if(type==='PLTE')palette=data;p+=n+12;}
  palettes.push(palette);
  const decoded=inflateSync(Buffer.concat(chunks));
  for(const [action,c] of Object.entries(m.clips))for(const [d,frames] of Object.entries(c.directions))frames.forEach((f,i)=>{
   const sprite=pixels(action,d,i,v);
   assert.ok(sprite.some(Boolean));assert.ok(sprite.subarray(22*16).some(Boolean));
   for(let y=0;y<24;y++)assert.deepEqual(decoded.subarray((f.y+y)*(m.sheetWidth+1)+1+f.x,(f.y+y)*(m.sheetWidth+1)+1+f.x+16),Buffer.from(sprite.subarray(y*16,y*16+16)));
  });
 }
 assert.notDeepEqual(palettes[0],palettes[1]);
});
test('all clips have actual pose variation, directional silhouettes and distinct appearances',()=>{
 for(const a of ACTIONS)for(const d of DIRECTIONS){
  const f=raw.clips[a].directions[d];
  assert.ok(new Set(f.map((_,i)=>pixels(a,d,i,0).join(','))).size>1,a+' '+d);
 }
 for(const d of DIRECTIONS)assert.notDeepEqual(pixels('idle',d,0,0),pixels('idle',d,0,1));
 assert.notDeepEqual(pixels('idle','south',0,0),pixels('idle','north',0,0));
 assert.notDeepEqual(pixels('idle','east',0,0),pixels('idle','west',0,0));
});
test('loop boundaries and large elapsed time are deterministic',()=>{
 const p=new AnimationPlayer(raw);p.select({action:'walk',direction:'east'});
 assert.equal(p.advance(119).index,0);assert.equal(p.advance(1).index,1);
 assert.equal(p.advance(360).index,0);assert.equal(p.advance(480*1000000+121).index,1);
 assert.throws(()=>p.advance(-1),RangeError);assert.throws(()=>p.advance(NaN),RangeError);
});
test('one-shot clips hold final frame and restart explicitly',()=>{
 const p=new AnimationPlayer(raw);p.select({action:'throw',direction:'north'});
 const f=p.advance(10000);assert.equal(f.finished,true);assert.equal(f.index,4);
 assert.deepEqual(p.advance(100),f);assert.deepEqual(p.select({action:'throw',direction:'north'}),f);
 assert.equal(p.select({restart:true}).index,0);
});
test('direction selection and reset preserve no stale presentation time',()=>{
 assert.equal(directionFromDelta(2,0),'east');assert.equal(directionFromDelta(-2,0),'west');
 assert.equal(directionFromDelta(0,-1),'north');assert.equal(directionFromDelta(1,1),'south');
 assert.equal(directionFromDelta(0,0,'west'),'west');assert.throws(()=>directionFromDelta(Infinity,0),RangeError);
 const p=new AnimationPlayer(raw);p.select({appearance:raw.appearances[1].id,action:'walk',direction:'west'});p.advance(200);
 assert.equal(p.select({direction:'north'}).elapsedMs,0);assert.equal(p.reset().appearance,raw.appearances[0].id);
 assert.equal(p.frame().action,'idle');assert.equal(p.frame().direction,'south');
});
test('missing clips, directions and appearances fall back without fabricated action',()=>{
 const m=clone();m.frameCount-=m.clips.walk.directions.east.length;delete m.clips.walk.directions.east;
 const p=new AnimationPlayer(m);
 const f=p.select({action:'walk',direction:'east',appearance:'unknown'});
 assert.equal(f.action,'idle');assert.equal(f.requested,'walk');assert.equal(f.fallback,true);
 assert.equal(f.appearance,m.appearances[0].id);assert.equal(p.select({action:'__proto__',direction:'bad'}).direction,'south');
});
test('observed selection trusts current successful actual kind, not intention',()=>{
 const outcome={tick:7,agentId:2,status:'succeeded',requested:'move',kind:'rest'};
 const s=(o,extra={})=>selectObservedClip({tick:7,agentId:2,outcome:o,...extra});
 assert.equal(s(outcome),'rest');
 assert.equal(s({...outcome,kind:'move'},{carrying:true}),'carry');
 assert.equal(s({...outcome,kind:'move'}),'walk');
 assert.equal(s({...outcome,kind:'feed',feeding:{}}),'eat');
 assert.equal(s({...outcome,kind:'drink',drinking:{}}),'drink');
 assert.equal(s({...outcome,kind:'feed'}),'idle');
 for(const patch of [{status:'failed'},{tick:6},{agentId:3},{kind:'harvest'},{kind:'deliver'},{kind:'throw'},{kind:'run'},{kind:'pickup'},{kind:'aim'}])assert.equal(s({...outcome,...patch}),'idle');
 assert.equal(s(undefined,{decision:{action:{kind:'feed'}}}),'idle');
});
test('presentation clock cannot change detached completed simulation evidence',()=>{
 const world=Object.freeze({tick:7,randomState:123,agents:Object.freeze([Object.freeze({id:2,x:4,y:5,cargo:Object.freeze({wood:1,stone:0}),lastOutcome:Object.freeze({tick:7,agentId:2,status:'succeeded',kind:'move'})})])});
 const before=JSON.stringify(world),a=world.agents[0],p=new AnimationPlayer(raw);
 p.select({action:selectObservedClip({tick:world.tick,agentId:a.id,outcome:a.lastOutcome,carrying:true})});
 for(let i=0;i<10000;i++)p.advance(i%17);
 p.select({action:'throw'});p.advance(1000);p.reset();
 assert.equal(JSON.stringify(world),before);assert.equal(world.tick,7);
});
