import test from 'node:test';
import { baseline } from '../scripts/benchmark-water-turnover-performance.mjs';
test('reproduce exact fractional water turnover fragmentation',()=>baseline());

import { standaloneProfile, worldProfile } from '../scripts/profile-water-turnover.mjs';
test('separate standalone turnover, independent audit and waste compaction performance',()=>standaloneProfile());
test('matched full World turnover enabled/disabled profiling',()=>worldProfile());
