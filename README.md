# How late can a CAN message be?

- **A missed deadline hidden by the original analysis.** In the [Davis example](results/paper.json), C finishes in 3 ms on its first release and 3.5 ms on its second. Its deadline is 3.25 ms. The first transmission delays higher priorities, pushing their work into the next period.
- **Optimism rises at high load in this sample.** Among 1,000 sets above 90% utilization, simulation exceeded the original prediction in 258 (25.8%). In 12 sets a message predicted to meet its deadline missed it.
- **Priority order changes the outcome.** At 500 kbit/s and J=0, the ROAD reconstruction uses 65.67% of the bus. All methods first find a miss near 15.71% with alias order. Audsley reduces corrected deadline failures from 10 to 0 at the original load, without changing periods.

## What this analysis does not cover

The ROAD analysis assumes a single error-free Classical CAN bus. It excludes gateway delays between buses, controller-internal queuing, software release jitter derived from scheduling tasks, retransmissions and CAN FD. ROAD anonymization removed priority information and traffic, merged streams and padded payloads. These results cannot certify the source vehicle.

## Interactive dashboard

Open [dashboard.html](dashboard.html) locally in a browser. It embeds the results and font, so it works offline. Select a response bar for exact timings, filter the message table or export CSV. **Priority lab** compares fixed alias and Audsley orders as periods scale at zero jitter. Its separate interval experiment varies the sporadic assumptions. **Bus replay** steps through the Davis example and both search witnesses. **Validation** displays the test evidence.

![Offline dashboard showing modeled load, timing by priority and deadline misses](docs/dashboard.png)

Run `make dashboard` to rebuild the HTML and [experiments](results/experiments.json) from the existing reports. The slider selects precomputed points. The displayed loads describe a model, not live traffic.

## Synthetic CAN FD and fault injection

The [CAN FD tab](dashboard.html#fd) runs independently of ROAD. Change nominal and data rates, identifier width, Vector payload and failed attempts. Compare the same fault pattern across data rates or play the transmission sequence. Select any timeline segment to inspect its timing or export both schedules. [All 3,200 offline traces](results/fd.json) use synchronous fictional streams in priority order with zero jitter. We drain releases from a 4 ms window.

At 500 kbit/s nominal and 2 Mbit/s data, the default 64-byte Vector response moves from 0.5285 to 1.5865 ms after two failed attempts. Its deadline is 1.2 ms. Each failed attempt occupies a full frame plus 31 nominal recovery bits. A higher-priority release can win arbitration before the retry. This stress model adapts Davis’s Classical CAN recovery allowance. It does not model physical faults, error confinement or bus-off. [Frame budget references](refs/SOURCES.md) explain the timing assumptions.

## Evidence from the reconstructed bus

The [inference table](results/message_set.md) covers 105 aliases. The model assumes standard frames, ascending numeric alias priority, maximum published DLC and worst-case bit stuffing. The intermission counts toward completion. We excluded 1,528,948 filler records from this workload. The rate remains unresolved.

| kbit/s | J | Load | Original first miss | Corrected first miss | Simulated first miss | Corrected misses before → after Audsley |
|---:|---|---:|---:|---:|---:|---:|
| 500 | zero | 65.674% | 15.709605% | 15.709605% | 15.709605% | 10 → 0 |
| 1000 | zero | 32.837% | 15.709605% | 15.709605% | 15.709605% | 3 → 0 |
| 500 | spread | 65.674% | 0.014054% | 0.014054% | 0.014054% | 21 → infeasible |
| 1000 | spread | 32.837% | 0.007027% | 0.007027% | 0.007027% | 11 → infeasible |

The [per-message report](results/road.md) gives the last passing load and first failing load for each method. We shorten all periods and implicit deadlines together, keeping jitter fixed. We start below the baseline because the synthetic priority order already misses deadlines. We refine the first sampled transition on a discrete grid. A finite simulation can miss an earlier failure.

Spread uses the central inter-arrival range defined in the inference table. This deliberately severe release-delay scenario makes `30A`, `671` infeasible even alone. Arrival variation can reflect event timing, contention and logging error. See the [priority assignments and slack](results/priority.json).

**Reading the intervals.** Queue latency starts at enqueue. The simulator also measures event-to-completion time for comparison with the analysis, which includes release delay. For each alias, observed event latency is a lower bound and the corrected result is an upper bound under the model. The largest gap across these scenarios was 1 ns. Critical runs start a lower-priority blocker just before simultaneous contention. Random phases and local adjustments supplement those runs.

## Independent checks

![Observed fraction of sets exceeding the original prediction](results/optimism.png)

The [seeded search](results/optimism.json) tried 7,000 random sets with weighted load shares, implicit deadlines and zero jitter. Each target received 64 simulated completions across the bus. A set counts once if any target exceeds its prediction. The first false pass had a prediction of 715,000 ns, a deadline of 826,531 ns and an observed response of 888,469 ns. These frequencies depend on the generator and simulation horizon.

[Property and mutation evidence](results/properties.json) covers 10,498 distinct workloads. No observed response exceeded its corrected bound. The same comparison caught 4 of 4 mutations.

## Reproduce locally

Create a Python virtual environment at `.venv`, install [requirements](requirements.txt), and put the unmodified [ORNL ROAD archive](https://zenodo.org/records/10462796) at `data/road.zip`. Then run `make reproduce` followed by `make check`. The first command verifies the archive and regenerates the reports and this file. The second checks the examples, simulation, mutations, assignment and README drift.

Data credit goes to Bridges et al., ORNL, under [Creative Commons Attribution](https://creativecommons.org/licenses/by/4.0/). The reports derive timing statistics from ambient logs. See [reference sources](refs/SOURCES.md) for Davis et al., Verma et al. and Bosch.
