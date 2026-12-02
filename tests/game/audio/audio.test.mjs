import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {AudioEngine,spatial,validateManifest} from '../../../src/game/audio/engine.mjs';
import {BrowserAudioBackend} from '../../../src/game/audio/browser.mjs';
import {CommittedAudioAdapter,committedCue} from '../../../src/game/audio/events.mjs';
import {synthesize} from '../../../src/game/audio/generate.mjs';
import {registerChecks} from './checks.mjs';
const root=new URL('../../../public/game/audio/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',root),'utf8'));
registerChecks({test,AudioEngine,spatial,validateManifest,BrowserAudioBackend,CommittedAudioAdapter,committedCue,synthesize,manifest,
  readAsset:async file=>new Uint8Array(await readFile(new URL(file,root)))});
