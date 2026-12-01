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
repeat turnover and injected failed transaction. Test results and comparison
interpretation require CI verification; no browser execution claimed.
