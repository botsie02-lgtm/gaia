// Run after npm test compiles .sim-test. No simulation imports exist in player code.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,snapshot} from '../../../.sim-test/world.js';
import {FixtureTransport,STONE,ACTOR} from '../../../src/game/player/core.mjs';
test('actual legacy and physical Worlds are untouched by fixture success, rejection, unsupported and reset',()=>{
  for(const resourceMode of ['legacy','physical']){
    const world=createWorld(42,{resourceMode,agentMode:'knowledge'}),before=snapshot(world),f=new FixtureTransport();
    f.issue({kind:'pickup',targetId:'fixture:stone-b'});f.issue({kind:'interact',targetId:STONE});f.issue({kind:'pickup',targetId:STONE});
    assert.deepEqual(f.drain().map(o=>o.status),['rejected','unsupported','fixture-applied']);
    f.issue({kind:'throw',targetId:STONE,direction:{x:1,y:0}});assert.equal(f.drain()[0].status,'fixture-applied');
    const old={schemaVersion:1,sessionId:f.sessionId,actorId:ACTOR,requestId:f.sessionId+':5',sequence:5,command:{kind:'move',direction:'east'}};
    f.reset();assert.equal(f.submit(old).status,'rejected');assert.equal(snapshot(world),before);
  }
});
