"""Replayable differential property and deliberately faulty analysis variants."""

import json
from pathlib import Path
from random import Random

from hypothesis import given, seed, settings, strategies as st

from analysis.can import Bus, Message, iterations
from sim.bus import critical_instant, simulate


class NoBlocking(Bus):
    def blocking(self, index):
        return 0


class FirstOnly(Bus):
    def exact(self, index):
        return {"exact_ns": self.original(index)}


class NoStuffing(Bus):
    def __init__(self, messages, rate):
        super().__init__(messages, rate)
        self.traffic = tuple((m, ((67 if m.extended else 47)+8*m.dlc)*self.bit)
                             for m in messages)


class StrictArrival(Bus):
    def _queue(self, index, base, seed):
        # Replace arrival <= arbitration by arrival < arbitration.
        return iterations(seed, base, self.traffic[:index], 0)


def sample(seed_value):
    rng = Random(seed_value)
    n = rng.randint(2, 6)
    rate = rng.choice([125000, 250000, 500000, 1000000])
    bit = 10**9 // rate
    messages = []
    load = rng.randint(35, 99)
    for i in range(n):
        dlc, extended = rng.randrange(9), rng.randrange(4) == 0
        bits = (80 if extended else 55) + 10*dlc
        period = ((bits*n*100 + load-1)//load)*bit
        jitter = rng.randint(0, period//(4*bit))*bit if rng.randrange(2) else 0
        messages.append(Message(str(i), period, period, dlc, jitter, extended))
    return messages, rate


def check():
    mutants = (NoBlocking, FirstOnly, NoStuffing, StrictArrival)
    hits = {cls.__name__: None for cls in mutants}
    seen = set()

    @seed(2007)
    @settings(max_examples=10500, deadline=None, database=None)
    @given(st.integers(0, 2**63-1))
    def property_test(value):
        messages, rate = sample(value)
        seen.add((tuple(messages), rate))
        bus = Bus(messages, rate)
        rng = Random(value)
        n = len(messages)
        runs = [critical_instant(messages, bus.bit, i, 32) for i in range(n)]
        runs.append(simulate(messages, bus.bit, [rng.randrange(m.period) for m in messages],
                             [[rng.randint(0, m.jitter) for _ in range(5)] for m in messages], 64))
        for i in range(n):
            worst = max(run.event[i] for run in runs)
            bound = bus.exact(i)["exact_ns"]
            assert worst <= bound, (value, i, worst, bound)
            for cls in mutants:
                if hits[cls.__name__] is None:
                    faulty = cls(messages, rate).exact(i)["exact_ns"]
                    if worst > faulty:
                        hits[cls.__name__] = dict(seed=value, index=i, observed_ns=worst,
                                                 mutant_ns=faulty, corrected_ns=bound)

    property_test()
    assert len(seen) >= 10000
    return dict(distinct_sets=len(seen), mutations=hits)


if __name__ == "__main__":
    result = check()
    print(result)
    Path("results/properties.json").write_text(json.dumps(result, indent=2)+"\n")
