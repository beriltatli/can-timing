# Progress

- Current phase — Phase 6 complete. All planned phases complete locally.
- Last gate completed — Gate 6. User requested uninterrupted completion after Gate 1.
- Open questions — Actual priorities, DLCs, deadlines and physical bit rate cannot be recovered from ROAD alone.
- Next step — None required locally. The earlier private push covered Phases 0 and 1 only.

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
