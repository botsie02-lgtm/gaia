# Field Journal — GAIA UI, GD-001

Status: independent game-interface prototype, based on main c47fde4 and the
proposal in PR #61. No production observer changes or authority integration.

## Preview

Run `npm ci` then `npm run dev` and open
`/gd001/interface/index.html` on the Vite server. The page is development-only;
the existing Vite production build does not include this separate entry.
No new dependencies, external fonts, game art, or simulation imports.

The field terminal design uses forest ground/panel/inset colors, warm gold
selection, readable system text, a scoped palette/spacing/radius/scale token
set and reusable native buttons, selects, labels, meters, rows, disclosures,
panels and inspectors. All CSS is scoped to .gi-root. Default information
mode is the individual knowledge fixture, with a separate explicitly
privileged observer fixture. Future player mode is visibly unavailable.
The PROTOTYPE — NOT SIMULATION label remains visible at every mode.

The four authored frames span fixture ticks 120–123. Odd seeds choose the
physical-cargo/biology fixture, even seeds choose the legacy-cargo/biology-off
fixture; no World generation, physics, XP accrual, or time evolution is
claimed. Replay starts paused, Step +1 pauses and advances one frame, speed
selects 5/10/30/60 replay ticks per second independently of modeled time,
and reset accepts a safe integer seed and resets frame/selection/session.
End-of-replay disables advancement. Controls report only fixture effects.
Scale choices: 100%, 125%, 150%.

## API and boundaries

- model.ts defines detached known/unknown/disabled facts, sighting evidence,
  separate KnowledgeFrame and ObserverFrame inputs, a frozen View projection,
  selection scoped to session/mode/object ID, and a finite playback reducer.
- knowledgeView consumes only own facts and an individual sighting list,
  never the observer's object collection. observerView is a distinct
  privileged projection. Both whitelist fields and copy/freeze records,
  including nested quantities and sample lists. There is no World access.
- Fixtures implement a current zero water quantity, remembered hearth,
  absent food at last location, unknown agent cargo and an observer-only
  remote deposit. After frame 121 a local record is forgotten; selection
  is cleared rather than looking up global state. Mode change and session
  reset likewise clear selection. The observer may see a different current
  position for an absent object, but that position is not used in the
  knowledge view. Source/checked ticks are displayed; current relative to an
  older observation is not claimed to be current at the frame tick.
- components.ts exports renderHud, renderInventory, renderSkills,
  renderInspector and mountInterface. The latter owns local fixture playback;
  its returned cleanup stops the timer. Renderers use DOM textContent for data.
- Evidence and known numeric zero are distinct. Missing/evicted is unknown;
  absent is evidence of not being at the last checked location, not death,
  destruction or globally exhausted inventory. Historical quantities are not
  live availability. Unknown or disabled values have no synthetic numeric bar.
- Hunger/thirst/fatigue: 0 satisfied, 1 maximum pressure; condition is
  1 best, 0 worst modeled condition, not death. Legacy abstract energy
  is separately labeled /100, never converted to joules or condition.
  Physical energy is unknown because no actual joule quantity is supplied.
- Physical inventory groups mass by material from sample records, displays
  owner, sample ID, material, kg, degrees Celsius and phase. Totals are not
  separate holdings; legacy inventory displays prototype units only. Known
  empty physical owner is 0 kg; unknown owner is not empty. This is a
  pure-sample display, not the isolated experimental solution inventory.
- Gathering uses attempts, successes, XP, supplied proficiency and reached
  milestones. The fixture record corresponds to 24 successful attempts,
  48 XP and 48/(48+100) proficiency; the UI does not calculate action chance
  or award XP. Throwing/crafting/construction have no live skill record and
  display unavailable, not zero proficiency.
- A later approved adapter must construct these DTOs from the actual
  authorized source at a consistent tick and reset them on session change.
  This is an architectural boundary, not a security sandbox or provenance
  authenticator. The fixture module intentionally ships both demonstration
  datasets; a production player client must not receive observer-only data.

## Domain verification

From repository root (Node 22, project TypeScript):
```sh
npx --no-install tsc --target ES2022 --module NodeNext --moduleResolution NodeNext --lib ES2022,DOM --strict --noUncheckedIndexedAccess --skipLibCheck --outDir .gd001-interface-test src/game/interface/*.ts
node --test tests/game/interface/model.test.mjs
```
The output directory is disposable and must not be committed. Nine tests
cover mode isolation, whitelisted immutable data, units and unavailable/zero
semantics, evidence timing, invalid inputs, selection, playback and replay.

Optional browser test (Python Playwright and Chromium; no package dependency):
```sh
CHROMIUM_PATH=/path/to/chromium GAIA_INTERFACE_SCREENSHOTS=/tmp/gaia-interface python3 tests/game/interface/browser_test.py
```
Omit CHROMIUM_PATH for Playwright-managed Chromium, and omit the screenshot
directory to skip capture. The harness inlines the exact HTML, stylesheet
and compiled modules with rewritten import URLs for offline verification,
not a Vite-network smoke test. It checks 320/768/1280 CSS pixels at all three
text scales, no horizontal overflow, 44px control height, keyboard activation
and focus, evidence/units, mode/reset invalidation, finite replay, token
contrast and uncaught browser errors. Local execution: nine model tests and
all browser assertions passed. Text token contrast minimum 8.44:1 on base
surfaces, 6.31:1 on selected/hover surface; control boundary minimum 4.04:1,
focus 10.47:1 on base surfaces. Native platform widget internals, full
screen-reader audit, zoom/reflow beyond tested scales and other browsers
remain unverified; no WCAG conformance certification claimed.

Existing repository CI compiles simulation tests only, then runs build
(which includes the root TypeScript check). Domain tests are separate until
Architecture wires shared game CI. Run npm test, npm run typecheck and
npm run build for full repository verification; no package or CI changes.

## Limitations

This is a standalone interface architecture and demonstration, not a live
player HUD, game save, authority adapter, world renderer, movement/crafting
system or scientific verification. No actual biological state is advanced.
No composite solutions, inventory transfers, physical energy calculation,
input bindings for gameplay, or authoritative simulation commands. Future
integration must establish trusted DTO provenance and true entity-knowledge
filtering; the existing observer remains unchanged. 
