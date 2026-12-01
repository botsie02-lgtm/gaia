# World bounded discovery — Sprint 006

Opt in with `createWorld(seed,{agentMode:'motivated',biology:true,discovery:true})`.
Adaptive motivation and physical turnover remain independent options; all default off.
The browser has a separate checkbox, selects motivated policy when enabled and
regenerates on change. Individual inspector shows approximate coverage, survey
waypoint (not a resource coordinate), age, selected next step and resolved action.

Each agent owns one validated discovery state, with exactly 640 array elements
(256 uint32 sight words, 64 coverage counters, 64 attempt counters, 256 visit
counters; logical packed payload 1472 bytes plus scalars; not JS heap size).
One optional latest survey selection contains tick, goal, next step and estimated
novel edges. No retained exact additional terrain map or memory capacity increase.
The existing individual observation is ingested once before every decision,
including work and rest; preflight checks identity, public geometry and tick cursor.
Snapshot includes discovery state only in opt-in modes; full World restoration
is not implemented. Discovery-only uses existing enhanced fail-stop boundaries.

The World adapter substitutes only an already selected unknown food/water
search move, not known approaches, direct drinks, blocked goals, generic work,
mandatory rest or ordinary exploration. A null proposal leaves observation-only
state. Plan state is committed only if a corresponding movement is selected.
Survey movement has identical move cost and no resource target or sequence.
Adaptive pending feedback already represents exactly these fields; guarded
substitution preserves them. Adaptive base arbitration remains explanatory;
actual arbitration and agent.decision agree. Ordinary selected evaluation also
shows the actual survey request. No modification to motivation algorithms,
independent QA, consumption authority, inventory or discovery foundation.
The existing retry budget is deliberately unchanged: cooldowns can interrupt
a geographic survey. Movement is neither relief nor evidence of resource
discovery. No feeding, guarantees, hidden source coordinates or global terrain
in policy. Source coordinates are used only in scenario setup.

## Verification

Baseline main 0793fc5: CI 46559875229, 344/344 tests, no failures/skips,
TypeScript and build successful. Full World tests emit GAIA_WORLD_DISCOVERY
rows for original/adaptive/discovery/combined with turnover disabled/enabled,
the original seed 42 demo, seed 7 near/distant, seed 12345 distant,
held-out seed 99 interior and 2026 distant and zero sight. Metrics include
individual actual observations, dose-sized discoveries, commits/relief,
revisits and no-new-sight search, union and summed coverage (observer-only),
cargo saturation, delivery, rest, final condition, cooldown ticks/moves/new
sight, mass/energy, and snapshot digest. Cooldown counts are individual ticks
with an unknown search evaluation blocked, not necessarily solely due to
shared retry. Exact sets are test-only. Adjacent QA calls are reused for
repeat turnover and injected failed transaction. No interactive browser execution claimed.


## Architecture finalisation

Main 38e33c2 (PRs #36, #38, #39 merged), CI
https://github.com/botsie02-lgtm/gaia/actions/runs/46562459608 : 368/368,
zero failures/skips, TypeScript and production build passed. The merge
preserves all main changes, including independent integrated survival auditor,
nutrition catalog and authority and explicit waste consolidation experiments.
No feeding registration, automatic consolidation or policy tuning is installed.

Reviewed commit b5c2762, PR CI
https://github.com/botsie02-lgtm/gaia/actions/runs/46560570052 :
349/350 passing; only lifecycle fixture's requirement that both selected
survey and other actions occur in the same 40-tick distant scenario failed.
All 56 comparison rows passed. The distant fixture starts at thirst .95,
with 65–99 energy and one energy per move; at 40 ticks mandatory rest is
not reached by continued movement, and the distant source is not guaranteed
to be observed. This makes the ordinary high-thirst arm unsuitable for
requiring other goals. Retain the original fixture with measured category
counts; separate near-water, forced initial low-energy and distant adaptive
cooldown fixtures require real observed survey, known approach, mandatory
rest, ordinary activity, direct drinking and cooldown. Each tick recomputes
the entire observation-only state and selected proposal, validates JSON
restore, and compares exact snapshots of independent worlds.

The 48-row extended matrix alone took 129811 ms in reviewed CI; whole suite
224961 ms. Mandatory CI retains the eight demo rows, eight seed12345 rows,
eight zero-sight rows and independent adjacent audit, lifecycle, repeat and
fail-stop tests. Reproduce all 56 rows on Node >=22.12 with:
```sh
npm ci
npx tsc -p tsconfig.sim.json
GAIA_EXTENDED_DISCOVERY=1 node --test tests/world-bounded-discovery.test.mjs
npm test
npm run typecheck
npm run build
```
Raw 56 CI rows (including timing of individual sightings/drinks, snapshot
hashes and energy error) are preserved in WORLD_DISCOVERY_MEASUREMENTS.json.
They are explicitly pre-finalisation measurements at b5c2762, not a
claim that the full extended matrix has been re-run on merged main.
Mandatory comparisons are re-executed on merged main.

### Complete measured comparison (reviewed CI)

O original, A adaptive-only, D discovery-only, AD combined, T turnover.
All 14 agents. Seed42 demo 40 ticks/60s, range 2/512, thermal on;
seed7 near/distant 1000 ticks/300s, range 2/32, default initial biology,
7 kg; seed12345 distant 200 ticks/300s, 20 kg; seed99 interior and
seed2026 distant 300 ticks/300s, 7 kg; zero-sight seed42 200 ticks/300s,
range 0/32, 20 kg. Other rows initially thirsty .95, no thermal.
Turnover rate 500000 mg/hour where enabled. Coverage is summed individual
unique terrain / population union; revisit and no novel count successful
search-only moves (both food/water), no novel refers to pre-action sight.
Blocked counts agent-ticks with at least one unknown-resource goal blocked
by retry; moves and newly observed tiles during those ticks, not a count
of distinct cooldown episodes. Relief and condition normalized, not kg or
survival probabilities. Full cargo cumulative agent-ticks and maximum
consecutive single-agent run; rest voluntary/mandatory. All reported
rejected survey/drink requests zero in these runs.

|Scenario|Policy|T|Sight/available/drinkers|Commits/relief|Survey/water search/approach|Revisit/no novel|Individual/union sight|Delivery|Full ticks/max|Rest V/M|Blocked/moves/new tiles|Mean/zero condition|Source/body/waste kg|
|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|
|demo|O|off|14/14/14|14/11.2|0/10/23|0/0|1503/198|13|150/16|0/0|0/0/0|0.998576/0|13/7/0|
|demo|O|on|14/14/14|14/11.2|0/10/23|0/0|1503/198|13|150/16|0/0|0/0/0|0.998576/0|13/2.615234375/4.384765625|
|demo|A|off|14/14/14|14/11.2|0/10/23|0/0|1512/199|13|160/16|0/0|0/0/0|0.998576/0|13/7/0|
|demo|A|on|14/14/14|14/11.2|0/10/23|0/0|1512/199|13|160/16|0/0|0/0/0|0.998576/0|13/2.615234375/4.384765625|
|demo|D|off|14/14/14|14/11.2|10/10/23|0/0|1503/198|13|150/16|0/0|0/0/0|0.998576/0|13/7/0|
|demo|D|on|14/14/14|14/11.2|10/10/23|0/0|1503/198|13|150/16|0/0|0/0/0|0.998576/0|13/2.615234375/4.384765625|
|demo|AD|off|14/14/14|14/11.2|10/10/23|0/0|1512/199|13|160/16|0/0|0/0/0|0.998576/0|13/7/0|
|demo|AD|on|14/14/14|14/11.2|10/10/23|0/0|1512/199|13|160/16|0/0|0/0/0|0.998576/0|13/2.615234375/4.384765625|
|seed7-finite-near|O|off|14/14/14|14/5.893333|0/10090/28|4110/5792|14520/1615|120|3103/876|561/1848|0/0/0|0/14|0/7/0|
|seed7-finite-near|O|on|14/14/14|14/5.893333|0/10090/28|4110/5792|14520/1615|120|3103/876|561/1848|0/0/0|0/14|0/0/7|
|seed7-finite-near|A|off|14/14/14|14/5.753333|0/5029/16|2376/3265|9560/1188|196|9684/860|5024/0|6766/2255/1949|0/14|0/7/0|
|seed7-finite-near|A|on|14/14/14|14/5.753333|0/5029/16|2376/3265|9560/1188|196|9684/860|5024/0|6766/2255/1949|0/14|0/0/7|
|seed7-finite-near|D|off|14/14/14|14/5.893333|10081/10081/24|2510/4682|20663/1767|120|3103/876|562/1848|0/0/0|0/14|0/7/0|
|seed7-finite-near|D|on|14/14/14|14/5.893333|10081/10081/24|2510/4682|20663/1767|120|3103/876|562/1848|0/0/0|0/14|0/0/7|
|seed7-finite-near|AD|off|14/14/14|14/5.753333|5026/5023/18|2100/3207|9961/1455|208|10529/802|5033/0|6771/2238/1867|0/14|0/7/0|
|seed7-finite-near|AD|on|14/14/14|14/5.753333|5026/5023/18|2100/3207|9961/1455|208|10529/802|5033/0|6771/2238/1867|0/14|0/0/7|
|seed7-finite-distant|O|off|1/1/1|1/0.8|0/10706/2|4355/6238|14662/1725|88|1234/928|283/1987|0/0/0|0/14|6.5/0.5/0|
|seed7-finite-distant|O|on|1/1/1|1/0.8|0/10706/2|4355/6238|14662/1725|88|1234/928|283/1987|0/0/0|0/14|6.5/0/0.5|
|seed7-finite-distant|A|off|0/0/0|0/0|0/5398/0|2477/3484|9390/1176|159|11216/846|5024/0|7251/2440/1972|0/14|7/0/0|
|seed7-finite-distant|A|on|0/0/0|0/0|0/5398/0|2477/3484|9390/1176|159|11216/846|5024/0|7251/2440/1972|0/14|7/0/0|
|seed7-finite-distant|D|off|8/8/8|8/6.4|10659/10257/16|2472/4858|21187/1768|88|3707/928|507/1824|0/0/0|0/14|3/4/0|
|seed7-finite-distant|D|on|8/8/8|8/6.4|10659/10257/16|2472/4858|21187/1768|88|3707/928|507/1824|0/0/0|0/14|3/0.2919921875/3.7080078125|
|seed7-finite-distant|AD|off|0/0/0|0/0|5375/5375/0|2122/3343|10523/1489|187|11225/740|5026/0|7247/2406/2222|0/14|7/0/0|
|seed7-finite-distant|AD|on|0/0/0|0/0|5375/5375/0|2122/3343|10523/1489|187|11225/740|5026/0|7247/2406/2222|0/14|7/0/0|
|distant|O|off|0/0/0|0/0|0/2463/0|166/317|7064/1188|0|0/0|0/337|0/0/0|0.271132/0|20/0/0|
|distant|O|on|0/0/0|0/0|0/2463/0|166/317|7064/1188|0|0/0|0/337|0/0/0|0.271132/0|20/0/0|
|distant|A|off|0/0/0|0/0|0/1232/0|300/456|3559/690|39|2084/183|780/0|1568/690/994|0.301875/0|20/0/0|
|distant|A|on|0/0/0|0/0|0/1232/0|300/456|3559/690|39|2084/183|780/0|1568/690/994|0.301875/0|20/0/0|
|distant|D|off|2/2/2|3/1.806667|2297/2285/4|176/313|8481/1724|7|185/108|76/301|0/0/0|0.328516/0|18.5/1.5/0|
|distant|D|on|2/2/2|3/1.806667|2353/2353/4|182/323|8623/1731|3|220/108|54/301|0/0/0|0.327436/0|18.5/0/1.5|
|distant|AD|off|0/0/0|0/0|1232/1232/0|294/425|4017/1020|51|2097/176|782/0|1568/687/991|0.301875/0|20/0/0|
|distant|AD|on|0/0/0|0/0|1232/1232/0|294/425|4017/1020|51|2097/176|782/0|1568/687/991|0.301875/0|20/0/0|
|seed99-interior|O|off|6/6/6|6/4.8|0/3456/12|624/899|8436/1430|3|239/198|74/547|0/0/0|0.01262/13|4/3/0|
|seed99-interior|O|on|6/6/6|6/4.8|0/3456/12|624/899|8436/1430|3|239/198|74/547|0/0/0|0.01262/13|4/0/3|
|seed99-interior|A|off|0/0/0|0/0|0/1792/0|482/726|4943/859|43|3399/270|1337/0|2408/974/1459|0/14|7/0/0|
|seed99-interior|A|on|0/0/0|0/0|0/1792/0|482/726|4943/859|43|3399/270|1337/0|2408/974/1459|0/14|7/0/0|
|seed99-interior|D|off|9/9/9|13/9.026667|3247/2740/26|275/515|11373/1751|12|604/151|397/394|0/0/0|0.163266/7|0.5/6.5/0|
|seed99-interior|D|on|9/9/9|13/9.026667|3281/2888/26|274/505|11539/1744|9|621/151|363/406|0/0/0|0.161278/7|0.5/0/6.5|
|seed99-interior|AD|off|2/2/2|3/1.806667|1771/1739/4|488/745|5091/1175|59|3059/266|1327/0|2357/946/1392|0.028634/12|5.5/1.5/0|
|seed99-interior|AD|on|2/2/2|3/1.806667|1771/1739/4|488/745|5091/1175|59|3059/266|1327/0|2357/946/1392|0.028634/12|5.5/0/1.5|
|seed2026-distant|O|off|0/0/0|0/0|0/3567/0|559/947|8230/1358|0|0/0|0/633|0/0/0|0/14|7/0/0|
|seed2026-distant|O|on|0/0/0|0/0|0/3567/0|559/947|8230/1358|0|0/0|0/633|0/0/0|0/14|7/0/0|
|seed2026-distant|A|off|0/0/0|0/0|0/1792/0|480/736|4670/762|60|3276/269|1334/0|2408/950/1299|0/14|7/0/0|
|seed2026-distant|A|on|0/0/0|0/0|0/1792/0|480/736|4670/762|60|3276/269|1334/0|2408/950/1299|0/14|7/0/0|
|seed2026-distant|D|off|2/2/2|2/1.6|3505/3505/4|261/499|11924/1745|0|494/248|42/591|0/0/0|0.024593/12|6/1/0|
|seed2026-distant|D|on|2/2/2|2/1.6|3505/3505/4|261/499|11924/1745|0|494/248|42/591|0/0/0|0.024593/12|6/0/1|
|seed2026-distant|AD|off|0/0/0|0/0|1792/1792/0|378/616|5916/1413|78|2996/249|1345/0|2408/919/1567|0/14|7/0/0|
|seed2026-distant|AD|on|0/0/0|0/0|1792/1792/0|378/616|5916/1413|78|2996/249|1345/0|2408/919/1567|0/14|7/0/0|
|zero-sight|O|off|1/1/1|2/0.956667|0/0/0|0/0|14/14|0|0/0|546/0|0/0/0|0.332929/0|19/1/0|
|zero-sight|O|on|1/1/1|15/2.27|0/0/0|0/0|14/14|0|0/0|546/0|0/0/0|0.351741/0|12.5/0.4169921875/7.0830078125|
|zero-sight|A|off|1/1/1|2/0.956667|0/0/0|0/0|14/14|0|0/0|546/0|0/0/0|0.332929/0|19/1/0|
|zero-sight|A|on|1/1/1|15/2.27|0/0/0|0/0|14/14|0|0/0|546/0|0/0/0|0.351741/0|12.5/0.4169921875/7.0830078125|
|zero-sight|D|off|1/1/1|2/0.956667|0/0/0|0/0|14/14|0|0/0|546/0|0/0/0|0.332929/0|19/1/0|
|zero-sight|D|on|1/1/1|15/2.27|0/0/0|0/0|14/14|0|0/0|546/0|0/0/0|0.351741/0|12.5/0.4169921875/7.0830078125|
|zero-sight|AD|off|1/1/1|2/0.956667|0/0/0|0/0|14/14|0|0/0|546/0|0/0/0|0.332929/0|19/1/0|
|zero-sight|AD|on|1/1/1|15/2.27|0/0/0|0/0|14/14|0|0/0|546/0|0/0/0|0.351741/0|12.5/0.4169921875/7.0830078125|

Seed7 distant D 8 drinkers vs O 1, A/AD 0; D source 3 kg remains vs O 6.5;
all conditions zero. D cargo saturation rises from 1234 to 3707 agent-ticks
and AD to 11225 despite 187 deliveries. Seed12345 D 2 drinkers/3 drinks
versus zero for O/A/AD; AD union 1020 vs D 1724 (without turnover).
Turnover changes D search, deliveries and condition in seed12345 and 99
despite equal commits/relief; zero sight local agent can drink 15 instead
of two times with real capacity release. Seed99 D 9 drinkers, 13 commits,
mean .163266 vs O 6/6/.012620; AD 2/3/.028634, A zero/zero/zero.
Seed2026 D 2 drinkers and .024593 condition vs O/A/AD zero, no deliveries;
AD delivers 78 but all 14 reach zero condition. Near all 14 drink but all
conditions zero, adaptive/combined substantially increase cargo saturation.
AD survey can improve union coverage over A yet fail to find a source.
E.g. seed7 distant AD 1489 vs A 1176, blocked search 7247 vs 7251
agent-ticks, movement during blocked ticks 2406 vs 2440. This is evidence
of restricted search and altered geography, not proof cooldown alone
causes the observed discovery regression; arbitration, activity selection,
route and memory history also differ. Preserve retry restrictions; future
Intelligence assignment owns policy reconsideration.

Neither guaranteed discovery nor improved survival established. No
interactive browser, heap measurement, full World restore, food action,
or automatic consolidation. No hidden coordinates or thresholds tuned.
