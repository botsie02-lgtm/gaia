import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../.sim-test/world.js';
test('integrated maintenance baseline retains explicit opt-in',()=>assert.equal(createWorld(42).wasteMaintenance,undefined));
