# Progress

- Current phase — Phase 9 complete. Offline dashboard redesign.
- Last gate completed — Gate 9. The learner requested uninterrupted completion.
- Open questions — Physical bus assumptions remain unresolved. The car is illustrative. CAN FD scenarios remain synthetic.
- Next step — Open dashboard.html locally. Select missed messages or compare priority orders. No publication requested.

## Gate 9

Added a rotating vehicle, persistent theme choice, linked chart and table, response comparisons, priority miss grids, CAN FD playback and data-rate comparison, and selectable validation intervals. The trial grid groups counts by outcome, without implying chronological order. The analysis and datasets are unchanged.

Verification — All 29 tests passed under make check. Offline Chrome passed tests/dashboard.cjs at widths of 1440, 768 and 390 CSS pixels with device scale factors of 2, 1 and 3 respectively.

## Gate 1

See results/message_set.md for all aliases and results/message_set.json for machine-readable evidence. All 12 ambient logs reconciled with Gate 0. There are 103 periodic and 2 sporadic reconstructions. Ten classifications have mixed evidence. FFF is excluded. Published DLC 8 is padded, priorities are synthetic, and deadlines equal modeled intervals. The 47 µs screen rejects 64.09% of adjacent pairs. Rate remains unresolved.

Worst-stuffed standard-frame model utilization at both J=0 and J=p95−p05 is 65.674% at 500 kbit/s and 32.837% at 1 Mbit/s. The spread for 30A and 671 exceeds D. Keep this sensitivity scenario visible. Separate release-to-completion from queue-to-completion when comparing results. No original-vehicle guarantee follows.

Reproduction uses Python 3.11 in .venv with requirements.txt installed. Run make check and make reproduce.

## Gate 2

results/paper.json reproduces the worked examples. For C, busy period in ms 1 → 3 → 4 → 6 → 7 → 7. Queue iterations 0 → 2 → 2 and 3 → 4 → 5 → 6 → 6. Responses 3 and 3.5 against 3.25. Table 1 is transcribed context. Tables 2–5 are tested.

## Gate 3

10,498 distinct sets passed after raising the budget from 10,000 trials (9,998 distinct). All four mutants caught. See results/properties.json for seeds and witnesses. Event latency includes release delay, queued latency excludes it.

## Gate 4

First hit at 82.999914% on target 4, original 425000 ns versus observed 450998 ns. First false pass 715000 ≤ 826531 < 888469 ns. Of 1000 trials per bin, 21 and 258 optimistic sets in the top two bins, zero elsewhere. See results/optimism.png and JSON.

## Gate 5

All three methods find no headroom in the synthetic priority order. At J=0 the first sampled miss is near 15.7096% at either rate. With spread it is near 0.01405% at 500 kbit/s and 0.00703% at 1 Mbit/s. Alias 671 limits all cases. See results/road.md for 420 rows and brackets.

## Gate 6

Audsley preserves periods and removes all corrected misses at zero jitter (10 at 500 kbit/s and 3 at 1 Mbit/s before repair). With the spread stress setting, 30A and 671 fail even alone. See results/priority.json. The raw-data rebuild matched earlier tracked results. The generated README passed its drift test and an injected numerical change failed as expected. All 20 tests passed.

| Mutation | Result | Observed ns | Mutant ns |
|---|---|---:|---:|
| Drop blocking | Caught | 384999 | 250000 |
| First instance only | Caught | 6727999 | 5464000 |
| Ignore stuffing | Caught | 384999 | 345000 |
| Strict arrival boundary | Caught | 1816000 | 1064000 |

## Gate 7

The self-contained dashboard supports all four ROAD scenarios, sortable message details, filtered CSV, two fixed priority orders, three replay traces and validation evidence. The zero-jitter lab samples 5–95% load plus each baseline. It does not re-optimize at each sample. The fixed Audsley order passed every sampled point, which does not establish a maximum feasible load.

The 18 sensitivity cases vary sporadic intervals and deadlines separately from the main workload. At 500 kbit/s with J=0, changing only 671 from the usable minimum to p05 moved the first corrected miss from 15.71% (671) to 21.78% (6E0). This is a hypothetical change to the model, not a repair.

Run make dashboard to regenerate experiments and HTML from the checked-in results. make reproduce also rebuilds them from raw data. All 24 tests passed. The optional offline browser suite runs via node tests/dashboard.cjs with Playwright and Chrome installed. Tested at 1440, 768 and 390 px.

## Gate 8

The CAN FD tab uses Pulse, Vector and Status with synchronous releases, no jitter, a 4 ms release window and queue drain. It includes 320 configurations and 3,200 schedules. The first instance of a selected stream can fail up to three times. Each failure charges a full attempt plus 31 nominal recovery bits as a stress assumption, followed by fresh arbitration. See results/fd.json and refs/SOURCES.md.

At 500 kbit/s nominal, 11-bit identifiers and 64-byte Vector, two failures change the response from 0.5285 ms to 1.5865 ms at 2 Mbit/s. At 4 Mbit/s with the same failures it takes 0.92575 ms. Deadline 1.2 ms. No claim of physical fault behavior or analytical FD schedulability.

make dashboard and make check passed with 29 tests. Offline browser checks passed at 1440, 768 and 390 px, including fault controls, timing display, CRC boundary, CSV and reset. Prior ROAD results were unchanged.
