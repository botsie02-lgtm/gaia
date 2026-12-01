import test from 'node:test';import assert from 'node:assert/strict';
import {extendedMatrix,measure} from '../scripts/benchmark-survival.mjs';
test('one-time extended four-mode seed7 capture',()=>{for(const [label,c] of extendedMatrix()){const {report:r}=measure(label,c);assert.equal(r.final.totalMassKg,r.initial.totalMassKg);}});
