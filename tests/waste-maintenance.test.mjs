import test from 'node:test';
import assert from 'node:assert/strict';
import { fractional } from '../scripts/benchmark-water-turnover-performance.mjs';
test('maintenance baseline reproduces original fractional turnover on combined main',()=>{
 const {row}=fractional();
 assert.deepEqual([row.lossKg,row.carry,row.samples,row.revision,row.stats.positive.count,row.stats.zero.count],
 [.123046875,1511884800000,127,126,126,3474]);
 console.log('GAIA_WASTE_MAINTENANCE_BASE '+JSON.stringify(row));
});
