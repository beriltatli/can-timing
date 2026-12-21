# Progress

- Current phase — Phase 0 complete, waiting at Gate 0.
- Last gate passed — None.
- Next step — Review both answers, correct misconceptions and record the exchange in LEARNINGS.md. Wait for GO before starting Phase 1.

## Gate 0

All three PDFs in refs/ are readable. The local ROAD archive MD5 matched Zenodo (data/MANIFEST.txt). make check passed all four tests. make reproduce parsed 24,149,519 published records including filler in 12 ambient logs. Independent unzip and grep counts agreed for each log. See results/ambient_counts.json. No bit rate or jitter assumption enters these counts.

First five lines from ambient_dyno_drive_basic_long.log

```text
(1110000000.000000) can0 0F4#960C010204B10240
(1110000000.000001) can0 32D#0000042758010000
(1110000000.001020) can0 69E#0440047E1FC01542
(1110000000.001021) can0 125#9000401F41BE7960
(1110000000.002917) can0 2E1#0000000000000004
```

Open questions

1. Why is the first one-microsecond gap weak evidence for the bus bit rate?
2. What would go wrong if we treated FFF as one periodic message?

Scope for discussion before inference — refs/02_verma_road_dataset.pdf §§4.2 and 6.2 describe shuffled priorities, removed traffic, filler, padded payloads and 100 µs timestamp accuracy. Report a reconstructed workload with explicit assumptions. The original vehicle's timing guarantees cannot be recovered from these logs alone.
