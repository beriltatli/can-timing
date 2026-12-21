# can-timing — How late can a CAN message be?

> For Codex. Create an empty folder `can-timing`, save this file inside it as `AGENTS.md`, put the PDFs in
> `refs/`, start Codex in that folder and type: `Read AGENTS.md and start Phase 0.`
> Runs locally on an M3 with 8 GB.

---

## WORKING IN CODEX

- This file is the contract for the whole project and is read at the start of every session. Do not edit
  it unless I ask.
- Keep `PROGRESS.md` up to date: the current phase, the last gate passed, open questions, and the next step.
  A new session reads it first and continues from there.
- **Gates are hard stops.** At a gate, write the gate summary, ask the gate questions, and end your turn. Do
  not start the next phase in the same turn, whatever the approval mode.
- If a command needs the network (installing packages, downloading the dataset) and the sandbox blocks it,
  stop and give me the exact command to run myself. Do not work around the sandbox.

## PROJECT BRIEF

Every car runs on CAN buses: brake, steering and engine controllers broadcast messages that must arrive
before a deadline. Before a vehicle ships, engineers prove that **every message meets its deadline in the
worst case**, using response-time analysis. The textbook analysis for this, published in 1994 and relied on
for over a decade, **was wrong**. In 2007 Davis, Burns, Bril and Lukkien showed it can declare a message
schedulable when it is not, and published a corrected analysis.

This repo:
1. Rebuilds the message set of a **real vehicle's CAN bus** from recorded traffic.
2. Implements the original analysis, the corrected exact analysis, and the simpler sufficient tests.
3. Builds an independent bus simulator and uses it to **attack the analyses**: the simulator finds real
   worst cases (lower bounds), the analysis claims upper bounds, and every gap is reported.
4. Rediscovers the 2007 flaw **automatically**, by searching for message sets where the simulator beats
   the original analysis, and measures how often that happens as bus load grows.

I am the learner. Be a strong pair-programmer and a patient instructor, not an autocomplete. Explain the
*why* of each design decision in 2–4 sentences before writing the code, and stop at each phase gate so I
can read and question what you wrote.

## REPOSITORY POLICY

- Local git from commit 1, one commit per completed phase, imperative messages, no trailers, no tool
  attribution, no emoji. **Do not create a remote or push until I explicitly say so.**
- `data/` is gitignored from the first commit.
- `make check` runs the tests; `make reproduce` regenerates every number in `results/` from raw data.
- The README is written last, for an automotive engineer who will give it five minutes.

## WHY "SCHEDULABLE: YES" IS THE WRONG HEADLINE

An analysis that prints yes/no hides three things this repo reports instead:

1. **Bound and evidence, side by side.** For each message: the analytic worst-case response time (an upper
   bound) and the worst response the simulator actually produced (a lower bound). The true worst case
   lies between them. The width of that interval is the analysis's pessimism, and it is reported per
   message.
2. **Unsafe verdicts.** Count of messages where the original analysis's bound is **below** a response the
   simulator produced. Every such message is a case where trusting the original analysis would have
   shipped a deadline miss.
3. **Breakdown utilisation.** Scale the bus load up (shorten all periods by a common factor) until the
   first deadline miss. Report three values: where the original analysis says it breaks, where the
   corrected analysis says it breaks, and where the simulator first finds a miss. The ordering of these
   three numbers is the story of the repo.

## DATA — THE PART THAT WILL BREAK FIRST

Source: the ROAD dataset (Oak Ridge National Laboratory), CC BY 4.0, a single `road.zip` (~557 MB) from
Zenodo record 10462796. Use **only the ambient (attack-free) captures** for the message set. If
`data/road.zip` is not there and you cannot download it, stop and ask me to put it there.

- Verify the archive's md5 against the one on the Zenodo page and record it in `data/MANIFEST.txt`.
- Inspect the real file format before writing a parser. Print five lines of a raw capture.
- **Inferring the message set is the hard part, and every inference is an assumption to be stated:**
  - **Period** per CAN ID: from inter-arrival times. Use a robust statistic, and report the spread.
  - **Event-triggered IDs** do not have a period. Treat them as sporadic with a minimum inter-arrival
    time taken from the data, and flag them.
  - **Payload length** per ID: the maximum DLC observed.
  - **Bit rate**: not written in the log. Infer it from the minimum spacing between back-to-back frames,
    which cannot be shorter than one frame time at the true bit rate, and cross-check that the implied bus
    load is below 100%. If the inference is inconclusive, choose the common value, say so, and run the
    results at both candidate rates.
  - **Deadlines**: not in the log. Use deadline = period (implicit deadlines), and say so.
  - **Jitter**: queuing jitter cannot be observed directly from a passive log. Run everything at J = 0 and
    at J = the observed inter-arrival spread, as two labelled columns.
- Write each inferred message set to `results/message_set.json` with the evidence for every field.

## THE ANALYSES — FROM THE PAPER, NOT FROM MEMORY

Read `refs/01` and implement each analysis with the equation numbers in comments:

1. **Original analysis**, as restated in the paper: only the first instance in the busy period is checked.
2. **Corrected exact analysis**: busy-period length, number of instances to check, queuing delay and
   response time of each instance, worst case over all instances.
3. **Sufficient tests**: the simpler forms valid when deadlines do not exceed periods, including the one
   that uses the longest possible frame as the blocking term.
4. **Frame transmission time** with worst-case bit stuffing, for 11-bit and 29-bit identifiers. Truck and
   bus networks (J1939) use 29-bit identifiers, so both must be supported and tested.

**Reproduce the paper's worked example exactly**, its three-message counterexample and the numbers in its
tables, as the first test. If the code does not reproduce the paper, nothing after it counts.

## THE SIMULATOR — AN INDEPENDENT WITNESS

A discrete-event model of one CAN bus: messages are queued at their release times (period, offset,
jitter); whenever the bus goes idle, the highest-priority queued frame wins arbitration and transmits
**without preemption**; a frame's response time is completion minus queuing time. Interframe space and
frame lengths must match the analysis's assumptions exactly, and the README states them.

Finding worst cases:
- The **critical instant** construction from the paper: the longest lower-priority frame starts just before
  all higher-priority messages are released together.
- **Adversarial phasing search**: random offsets and jitter, then local search to maximise one message's
  response time.
- The simulator never reads the analysis code. They share only the message-set format.

## TESTING THE TESTS

- **Property test** (with `hypothesis`): for random message sets, no simulated response time ever exceeds
  the corrected analysis's bound. A single violation means a bug in one of the two, and is investigated.
- **Mutation testing of the analysis**: deliberately break the corrected analysis (drop the blocking term,
  check only the first instance, ignore stuff bits, use `<` where the paper uses `≤`) and show that the
  property test catches every mutation. A mutation it misses is a hole in the test, written down.
- **Automatic rediscovery of the flaw**: search random message sets for cases where the simulator beats
  the **original** analysis. Report the fraction of sets where this happens as a function of bus
  utilisation, with the number of sets tried. This is a measured result, not one from the paper.

## SUCCESS CRITERIA

- The paper's worked example and tables reproduced to the number.
- Property test passes on at least 10,000 random message sets; every mutation caught or listed as missed.
- The flaw rediscovered automatically, with an optimism-frequency vs utilisation chart.
- On the real bus: a per-message table of [simulated worst, corrected bound, original bound, deadline], at
  both jitter settings and, if needed, both bit rates.
- Breakdown utilisation reported for the original analysis, the corrected analysis and the simulator.
- Every number in the README generated from `results/`, with a test that fails if the README drifts.

## REPOSITORY LAYOUT

```
AGENTS.md      this file
PROGRESS.md    current phase, last gate, open questions, next step
data/          road.zip, extracted captures, MANIFEST.txt (gitignored)
canlog/        capture parsing, message-set inference, bit-rate inference
analysis/      frame length, original, corrected exact, sufficient tests
sim/           discrete-event bus model, critical instant, phasing search
search/        counterexample search, breakdown utilisation
tests/         paper reproduction, property tests, mutation tests
results/       generated JSON every number in the README comes from
refs/
LEARNINGS.md
README.md      written last
```

## PHASED PLAN — STOP AND WAIT FOR MY "GO" AT EACH GATE

**Phase 0 — Data.** Download check, format inspection, parser.
→ **GATE 0: show five raw lines, the capture list, and frame counts per capture. Then stop.**

**Phase 1 — Message-set inference.** Periods, sporadic IDs, DLCs, bit rate, bus load.
→ **GATE 1: show the inferred message set with the evidence for each field, the bit-rate argument, and the
bus load. Then stop.**

**Phase 2 — The analyses.** Frame length, original, corrected exact, sufficient tests.
→ **GATE 2: show the paper's worked example reproduced number by number. Then stop.**

**Phase 3 — Simulator, property tests, mutation tests.**
→ **GATE 3: show the property-test result and the mutation table (caught / missed). Then stop.**

**Phase 4 — Rediscovering the flaw.**
→ **GATE 4: show the first counterexample the search found on its own, and the optimism-frequency chart.
Then stop.**

**Phase 5 — The real bus.** Per-message table, jitter and bit-rate variants, breakdown utilisation.
→ **GATE 5: tell me in one sentence how much headroom this vehicle's bus has, by each of the three
methods. Then stop.**

**Phase 6 — One extension, then README.** Pick one with me: the error model from the paper (a corrupted
frame is retransmitted), optimal priority assignment (Audsley's algorithm) to repair an unschedulable
set without changing periods, or CAN FD frame lengths. Then the README: first line is the question this
repo answers; then the three headline results; then a "What this analysis does not cover" section (gateway
delays between buses, controller-internal queuing, software release jitter, a single bus only).

## REFERENCES — IN `refs/`, READ THEM, DO NOT RECONSTRUCT FROM MEMORY

| File | What to take from it |
|---|---|
| `refs/01_davis_2007_can_refuted_revisited_revised.pdf` | Everything in ANALYSES: the counterexample, the corrected exact analysis, the sufficient tests, frame lengths, the error model. |
| `refs/02_verma_road_dataset.pdf` | What the ROAD captures contain, how they were recorded, which captures are ambient. |
| `refs/03_bosch_can_2_0_spec.pdf` | Frame formats and the bit-stuffing rule, to check the frame-length equation against the source. |

If a file in `refs/` is missing or cannot be read, stop and tell me; do not fill the gap from memory. When the
code makes a claim that comes from one of these, the comment names the file and equation.

## LEARNING AT EACH GATE

Before I say GO, ask me two short conceptual questions about the phase (for example: why non-preemptive
scheduling makes the first instance not always the worst, or why a simulator can only give a lower bound).
Wait for my answers, correct what I get wrong, and record both in `LEARNINGS.md`.

## RULES OF ENGAGEMENT

- Run everything and paste real output. Never state a number you did not produce.
- A missed criterion is written down as missed. Never loosen a property test or shrink the search to turn a
  result green.
- Every number from the real bus carries the assumptions it depends on (bit rate, jitter setting).
- If you think one of my choices is wrong, argue for the alternative before implementing.

### Code style

Python 3.11, numpy, `hypothesis`, matplotlib. Times as integers in nanoseconds or bit-times, never floats in
seconds, so comparisons with `≤` are exact. Comments record what the code cannot say: which equation, which
assumption, which corner case a branch handles. Not what the next line does. No section banners, no "Note
that", no "Here we", no self-assessment, no emoji. Names from the domain: `can_id`, `period`, `jitter`,
`blocking`, `busy_period`, `queuing_delay`. Never `utils`, `helper`, `manager`, `data2`.

## FIRST STEP

Start with Phase 0. Before writing code, give me a 5-line explanation of why a lower-priority frame can delay
a higher-priority one on CAN at all, and why that makes the first instance of a message not always its worst.
