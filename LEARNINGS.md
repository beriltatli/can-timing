# Gate 0

## Why is a one-microsecond gap unreliable?

Your answer used the shortest standard data frame plus intermission as a physical floor. You proposed filtering impossible gaps, inspecting the lower tail, and checking candidate rates against frame lengths and load.

Correct. With no stuffing, 34 + 13 = 47 bits including intermission (refs/01, Eq. 1 before adding stuff bits). This takes 47 µs at 1 Mbit/s or 94 µs at 500 kbit/s. ROAD reports only can0, with 1 µs precision and 100 µs accuracy (refs/02 §6.2). Host batching is a hypothesis. The paper does not establish the timestamp source or rate. Filtering impossible gaps still leaves timing error and selection bias. Published lengths are padded.

## Why is FFF unsuitable as one periodic message?

Your answer identified interleaved sources, misleading periods and jitter, and an ID outside the standard range. You suggested checking timing peaks, payload structure and the dataset documentation.

Correct about the mixture. ROAD explicitly uses FFF as a placeholder at the original timestamp (refs/02 §4.2). It provides no evidence of extended framing. Counting those records preserves event counts. Modeling them as one periodic stream can bias utilization either way, depending on the chosen period and frame length. Scrambled payloads also limit counter-based checks.

# Gate 1

The learner delegated these answers and modeling decisions to the assistant.

## Why does the bit rate remain uncertain?

The 47 µs filter screens impossible intervals but cannot correct timestamp errors. The retained minimum equals the cutoff. ROAD reports 100 µs timestamp accuracy and padded lengths (refs/02 §6.2). Even an accurate interval could include idle time. Use 500 kbit/s as the baseline and 1 Mbit/s for sensitivity. Both fit the reconstructed demand.

## Why does the spread for 671 fail to prove a deadline miss?

An event can occur long after the preceding event and still be queued immediately. The log measures gaps between observed frames. Release jitter concerns variation in delay from an event to queuing. The trace lacks both the underlying event times and the actual deadline. For 671 the modeled deadline comes from the shortest usable gap. Keep J=0 and J=p95−p05, labeling the latter as a stress scenario. Neither establishes a vehicle deadline violation.

# Phases 2–6

The learner asked to continue without gate questions. These are findings from the runs.

- A non-preemptive frame delays higher-priority work. That work can return ahead of a later instance. The busy period starts with a positive seed and excludes the next release at its endpoint. At arbitration itself an equal-time arrival competes.
- Event response includes queuing jitter. Queue response begins later. Subtracting a queue-only observation from an event-based bound would mix two clocks.
- Simulation supplies a witness for a specific workload. A gap to an upper bound includes any worst case still undiscovered. Mutation witnesses show which wrong implementations the tests distinguish.
- An optimistic prediction is unsafe as a bound. It creates a false deadline verdict only when the deadline lies between the prediction and the observation, including equality with the prediction.
- Bus utilization alone cannot guarantee deadlines. The ROAD model combines minimum sporadic intervals, padded frames, anonymized order and synthetic deadlines. Its limits are conditional on all of them.
- Audsley fixes the lowest feasible priority at each step. Higher-priority order does not affect the candidate's aggregate interference. No order repairs a message whose own release delay plus transmission time already exceeds its deadline.

# Dashboard and sensitivity

When a sporadic minimum changes, both modeled demand and the implicit deadline change. The first failure can move to another alias. The sensitivity panel leaves the original model intact so this effect remains visible. A fixed priority order tested at multiple loads answers a different question from finding a new feasible order at each load.

# CAN FD and fault injection

The data phase can run faster while arbitration and recovery retain the nominal bit time. A failed frame does not reserve the next transmission slot. In the fictional default case the two failed attempts and recovery cost 935 µs. Pulse becomes ready before the retry and adds another 123 µs. The original release and deadline stay fixed across attempts. A finite trace demonstrates one schedule and cannot establish a worst-case guarantee.
