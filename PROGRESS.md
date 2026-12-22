# Progress

- Current phase — Phase 1 complete, waiting at Gate 1.
- Last gate passed — Gate 0. Both answers reviewed in LEARNINGS.md. GO received for Phase 1.
- Next step — Review the answers below and record them in LEARNINGS.md. Wait for GO before Phase 2. Start that phase with the Davis example.

## Gate 1

See results/message_set.md for all aliases and results/message_set.json for machine-readable evidence. All 12 ambient logs reconciled with Gate 0. There are 103 periodic and 2 sporadic reconstructions. Ten classifications have mixed evidence. FFF is excluded. Published DLC 8 is padded, priorities are synthetic, and deadlines equal modeled intervals. The 47 µs screen rejects 64.09% of adjacent pairs. Rate remains unresolved.

Worst-stuffed standard-frame model utilization at both J=0 and J=p95−p05 is 65.674% at 500 kbit/s and 32.837% at 1 Mbit/s. The spread for 30A and 671 exceeds D. Keep this sensitivity scenario visible. Separate release-to-completion from queue-to-completion when comparing results. No original-vehicle guarantee follows.

Reproduction uses Python 3.11 in .venv with requirements.txt installed. Run make check and make reproduce.

Open questions

1. Why does rejecting gaps under 47 µs still leave the bit rate uncertain?
2. Why can 671 have J greater than its deadline without proving a real missed deadline?
