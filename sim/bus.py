"""Priority order is supplied by the caller. No timing-analysis imports."""

from heapq import heappush, heappop
from random import Random
from typing import NamedTuple


class Evidence(NamedTuple):
    queued: list[int]
    event: list[int]


def duration(m, bit):
    # refs/01_davis_2007_can_refuted_revisited_revised.pdf Eqs. (2)–(3).
    # refs/03_bosch_can_2_0_spec.pdf, Intermission. Charge it to the sender.
    return bit * ((80 if m.extended else 55) + 10*m.dlc)


def simulate(messages, bit, offsets, delays, completions, *, critical=None, trace=None):
    """Stop after a finite number of completions. Delays repeat per stream."""
    tx = [duration(m, bit) for m in messages]
    arrivals, waiting = [], []
    queued = [0]*len(messages)
    event = queued.copy()

    def release(i, q, last):
        m = messages[i]
        nominal = offsets[i] + q*m.period
        if critical is not None:
            ready = max(0, nominal) if i <= critical else nominal
        else:
            delay = delays[i][q % len(delays[i])]
            if not 0 <= delay <= m.jitter:
                raise ValueError("Release delay exceeds jitter")
            ready = nominal + delay
        # Preserve FIFO within each ID when delay exceeds an interarrival.
        heappush(arrivals, (max(last, ready), i, q, nominal))

    for i, start in enumerate(offsets):
        release(i, 0, start)
    now = arrivals[0][0]
    for _ in range(completions):
        if not waiting:
            now = max(now, arrivals[0][0])
        while arrivals[0][0] <= now:
            ready, i, q, nominal = heappop(arrivals)
            heappush(waiting, (i, q, ready, nominal))
            release(i, q+1, ready)
        i, q, ready, nominal = heappop(waiting)
        if trace is not None:
            trace.append(dict(name=messages[i].name, instance=q+1, event_ns=nominal,
                              ready_ns=ready, start_ns=now, finish_ns=now+tx[i],
                              due_ns=nominal+messages[i].deadline))
        now += tx[i]
        queued[i] = max(queued[i], now-ready)
        event[i] = max(event[i], now-nominal)
    return Evidence(queued, event)


def critical_instant(messages, bit, target, completions):
    # refs/01 §3.1. One lower-priority frame wins 1 ns before contention.
    offsets = [-m.jitter if i <= target else 0 for i, m in enumerate(messages)]
    if target+1 < len(messages):
        blocker = max(range(target+1, len(messages)), key=lambda i: duration(messages[i], bit))
        offsets[blocker] = -1
    return simulate(messages, bit, offsets, None, completions, critical=target)


def adversarial(messages, bit, target, completions, seed, trials=8, steps=12):
    rng = Random(seed)
    best = None
    peaks = Evidence([0]*len(messages), [0]*len(messages))
    for attempt in range(trials + steps):
        if attempt < trials:
            offsets = [rng.randrange(m.period) for m in messages]
            offsets[target] = 0
            delays = [tuple(rng.randint(0, m.jitter) for _ in range(4)) for m in messages]
        else:
            offsets, delays = chosen[0].copy(), chosen[1].copy()
            i = rng.randrange(len(messages))
            m = messages[i]
            radius = max(1, m.period >> (1 + (attempt-trials)//3))
            offsets[i] = (offsets[i] + rng.randint(-radius, radius)) % m.period
            delays[i] = tuple(rng.randint(0, m.jitter) for _ in range(4))
        observed = simulate(messages, bit, offsets, delays, completions)
        for peak, sample in zip(peaks, observed):
            for index, value in enumerate(sample):
                peak[index] = max(peak[index], value)
        if best is None or observed.event[target] > best.event[target]:
            chosen = offsets, delays
            best = observed
    return peaks
