import test from 'node:test';
import { baseline } from '../scripts/benchmark-water-turnover-performance.mjs';
test('reproduce exact fractional water turnover fragmentation',()=>baseline());
// Extended timings and expensive adjacent World audit are intentionally opt-in:
// npx tsc -p tsconfig.sim.json && node scripts/profile-water-turnover.mjs
