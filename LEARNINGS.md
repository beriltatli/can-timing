# Gate 0

## Why is a one-microsecond gap unreliable?

Your answer used the shortest standard data frame plus intermission as a physical floor. You proposed filtering impossible gaps, inspecting the lower tail, and checking candidate rates against frame lengths and load.

Correct. With no stuffing, 34 + 13 = 47 bits including intermission (refs/01, Eq. 1 before adding stuff bits). This takes 47 µs at 1 Mbit/s or 94 µs at 500 kbit/s. ROAD reports only can0, with 1 µs precision and 100 µs accuracy (refs/02 §6.2). Host batching is a hypothesis. The paper does not establish the timestamp source or rate. Filtering impossible gaps still leaves timing error and selection bias. Published lengths are padded.

## Why is FFF unsuitable as one periodic message?

Your answer identified interleaved sources, misleading periods and jitter, and an ID outside the standard range. You suggested checking timing peaks, payload structure and the dataset documentation.

Correct about the mixture. ROAD explicitly uses FFF as a placeholder at the original timestamp (refs/02 §4.2). It provides no evidence of extended framing. Counting those records preserves event counts. Modeling them as one periodic stream can bias utilization either way, depending on the chosen period and frame length. Scrambled payloads also limit counter-based checks.
