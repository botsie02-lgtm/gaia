import test from 'node:test';
import { baseline } from '../scripts/benchmark-water-turnover-performance.mjs';
test('reproduce exact fractional water turnover fragmentation',()=>baseline());
