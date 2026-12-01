# Autonomous drinking reliability — Sprint 004

Base f65cf12. Separate privileged observer and benchmark; no production changes.
The previous drinking-disabled motivated audit is untouched. Enabled scenarios
retain all 14 registered individuals (removal/spawning is not supported).
The original three-agent deprivation row is reproduced separately; compare
only matched 14-agent seed/time/range/capacity rows for the effect of water.
Source selection in the scenario builder is omniscient only during setup,
not a policy capability. No automatic consolidation or water turnover.

The audit samples initial and completed tick boundaries. It reuses the prior
independent consumption boundary inspection and reconstructs the water sample
ledger in stable agent/receipt order, allowing unrelated wood/stone splits
between drink commits. Checks all live owners, exact per-material and total
mass, identity/non-reuse and monotonic allocation, aggregate sensible energy
within 1e-12 relative, source and individual reservoir deltas, exact sample
phase/material/temperature, receipt and current-tick event attribution and
sequence, and biology advancement from actual activity after committed relief.
The receipt is not reapplied. Event capacity defaults to 256; fails if a
single tick could evict its own events. Existing retained history is not
needed. First discovery means observed source (even depleted); first available
discovery means at least one dose observed. Unknown-search movements are
successful moves selected for water with search-only feasibility, distinguished
from known-target approach. Search streak is consecutive search movement;
max search moves without drink counts cumulative search moves between commits,
including intervening rest/work. First reconsideration means first later
selected non-water goal, not proof of adaptive learning. Immediate following
tick non-water selection after positive relief is counted separately.
Capacity-blocked agent-ticks count insufficient free capacity before actions;
saturated means less than a full dose remains, not necessarily exact fullness.
Zero condition is not death. No guarantee of global policy isolation from
checking local evidence alone, nor full World restoration. Snapshots include
bounded ledger, no timing. External timings include observer and serialization.

Future acceptance: turnover must reconcile exact body loss with registered
waste gain, retained and waste thermal energy, fractional accumulators and
unchanged consumption sequence on loss. Adaptive motivation should reduce
unproductive search, preserve opportunity discovery and resume work after
relief or impossibility without privileged information. Compare matched
seed/configuration, finite water and capacity; never require the observed
pathology to persist. Consolidation needs committed retirement/creation
lineage; current split-only checks deliberately fail on retirement.

Measured results pending actual CI.
