# World geographic search recovery — Sprint 008

Explicit opt-in: createWorld(seed,{agentMode:'motivated',biology:true,
adaptive:true,discovery:true,searchRecovery:true}). Physical drinking and
feeding remain independent scenario options. Invalid flags or missing
prerequisites reject; no silent fallback. All disabled-mode fields and
policies unchanged. The World stores the merged frozen DEFAULT_SEARCH_RECOVERY
tuning, with no override or retuning in this integration.

Each individual owns recoveryState, containing the existing adaptive state
and commitment. adaptiveState and goalState are nonconfigurable read-only
projections, not independent writable copies. Snapshot includes projections
for compatibility, not extra authority; full restoration is unsupported.
The existing observation and memory ingest runs once before every decision,
including rest and work. Discovery is observed once. The recovery adapter
calls decideSearchRecovery once, commits only the returned discovery state,
and executes only its decision. It never calls the older adaptive adapter
or selects a second discovery proposal. RecoveryArbitration contains actual
scores/adjustments, selected goal, base explanation without nextState and
a surveyPlanned flag; no invented estimated novel-edge count. The legacy
surveySelection and adaptiveArbitration fields are absent in recovery mode.

After all individual plans, stable-ID execution commits actual feed/drink
and relief; optional water turnover follows; biology advances once; recovery
feedback then receives actual requested/actual/status, committed target,
sequence and actual relief for either consumption kind, and actual endpoint
from the agent only on successful movement. Recovery state is validated
with restoreSearchRecoveryState and published once, before lastOutcome.
No separate call to the old adaptive feedback controller. Geographic credit
arises at the next observation, not by assuming movement meets a need.
Mandatory rest, finite reservoir capacities, source permissions and
exclusions remain the merged algorithm/authority contracts.

The enhanced completed-tick preflight and fail-stop latch remain in force.
A partial committed consumption is not rolled back or replayed on a later
failure. Direct executor calls do not advance recovery, turnover or time.
No recovery from partially completed World snapshots is claimed.

Browser checkbox explicitly selects and locks adaptive/discovery prerequisites;
turning it off leaves those selections available. Recovery inspector shows
actual vs explanatory base selection, urgency, adjustment, scores, cooldown,
survey progress and cargo return evidence, source exclusions and actual
feedback; the existing outcome/physical inspectors retain receipt detail.
No manual browser verification claimed.

Tests retain all main baselines, compare O/D/AD/R in full stepWorld runs
using the same named/held-out scenario builders as Intelligence, including
food-only and mixed-needs runs. Test-only exact coverage is never policy
input. Short mixed fixture compares each actual decision, discovery state
and feedback against the standalone recovery API from pre-action inputs,
and uses independent nutrition audit for real adjacent feed/drink/loss/time
boundaries. Long comparisons check aggregate per-material and sensible
energy conservation, bounded memory and sequences/feedback. Existing
survival auditor explicitly rejects the new arbitration; independent
audit algorithms are unchanged. No waste maintenance, digestive chemistry,
metabolic energy, automatic replenishment or death. No guarantee of better
survival; finite retained food eventually saturates. No performance or
geographic completeness claim.
