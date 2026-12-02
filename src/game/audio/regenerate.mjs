import { readFile, writeFile } from 'node:fs/promises';
import { synthesize } from './generate.mjs';
const root = new URL('../../../public/game/audio/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
for (const s of manifest.sounds)
  await writeFile(new URL(s.file, root), synthesize(s.id.slice(6), s.durationSeconds, s.provenance.seed));
