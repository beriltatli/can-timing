"""Response intervals and sampled breakdown thresholds for the ROAD reconstruction."""

import json
from pathlib import Path

from analysis.can import Bus, Message
from sim.bus import critical_instant, adversarial


def workload(rows, jitter, ppm=1_000_000):
    messages = []
    for row in rows:
        # Constant jitter in ns. Round periods up to a nanosecond and preserve D=T.
        t = (row["period_ns"]*1_000_000 + ppm-1)//ppm
        messages.append(Message(row["alias"], t, t, row["dlc"], row["jitter_ns"][jitter]))
    return messages


def baseline(messages, rate, budget):
    bus = Bus(messages, rate)
    queued, events = [0]*len(messages), [0]*len(messages)
    for i in range(len(messages)):
        for run in (critical_instant(messages, bus.bit, i, budget),
                    adversarial(messages, bus.bit, i, 512, 2007+i, trials=4, steps=6)):
            for j in range(len(messages)):
                queued[j] = max(queued[j], run.queued[j])
                events[j] = max(events[j], run.event[j])
    rows = []
    for i, m in enumerate(messages):
        exact = bus.exact(i)["exact_ns"]
        original = bus.original(i)
        if not 0 < events[i] <= exact:
            raise AssertionError((m.name, events[i], exact))
        rows.append(dict(alias=m.name, queued_ns=queued[i], simulated_ns=events[i],
                         corrected_ns=exact, original_ns=original, deadline_ns=m.deadline,
                         gap_ns=exact-events[i], optimistic=original < events[i],
                         false_pass=original <= m.deadline < events[i]))
    return rows


def breakdown(rows, jitter, rate):
    # Increasing grid, then refine the first observed transition for each method.
    # A finite critical-instant search cannot certify the absence of earlier misses.
    methods = ["original", "corrected", "simulated"]
    samples = {}

    def probe(ppm):
        if ppm in samples:
            return samples[ppm]
        ms = workload(rows, jitter, ppm)
        bus = Bus(ms, rate)
        misses = dict.fromkeys(methods)
        load = float(bus.utilization(len(ms))*100)
        for i, m in enumerate(ms):
            if not misses["original"] and bus.original(i) > m.deadline:
                misses["original"] = m.name
            if not misses["corrected"] and bus.exact(i)["exact_ns"] > m.deadline:
                misses["corrected"] = m.name
            if not misses["simulated"]:
                run = critical_instant(ms, bus.bit, i, 512)
                if run.event[i] > m.deadline:
                    misses["simulated"] = m.name
            if all(misses.values()):
                break
        samples[ppm] = (load, misses)
        return samples[ppm]

    grid = list(range(1, 1000, 10)) + list(range(1000, 3_000_000, 10000))
    prior = 0
    boundaries = {}
    for ppm in grid:
        _, misses = probe(ppm)
        for method in methods:
            if misses[method] and method not in boundaries:
                boundaries[method] = prior, ppm
        if len(boundaries) == len(methods):
            break
        prior = ppm
    result = {}
    for method in methods:
        lo, hi = boundaries[method]
        while hi-lo > 1:
            mid = (lo+hi)//2
            if probe(mid)[1][method]:
                hi = mid
            else:
                lo = mid
        result[method] = dict(last_pass_ppm=lo, first_miss_ppm=hi,
                              last_pass_percent=probe(lo)[0], first_miss_percent=probe(hi)[0],
                              alias=probe(hi)[1][method])
    return result


def run():
    data = json.loads(Path("results/message_set.json").read_text())
    scenarios = []
    for jitter in ("zero", "spread"):
        for rate in (data["primary_bps"], data["sensitivity_bps"]):
            messages = workload(data["messages"], jitter)
            budget = 512 if jitter == "zero" else 25000
            rows = baseline(messages, rate, budget)
            load = float(Bus(messages, rate).utilization(len(messages))*100)
            summary = dict(rate=rate, jitter=jitter, utilization_percent=load,
                           critical_completions=budget, optimistic=sum(r["optimistic"] for r in rows),
                           false_passes=sum(r["false_pass"] for r in rows),
                           misses={k: sum(r[k+"_ns"] > r["deadline_ns"] for r in rows)
                                   for k in ("original", "corrected", "simulated")})
            print(summary, flush=True)
            limits = breakdown(data["messages"], jitter, rate)
            print(limits, flush=True)
            scenarios.append(dict(**summary, breakdown=limits, messages=rows))
    return scenarios


if __name__ == "__main__":
    Path("results/road.json").write_text(json.dumps(run(), indent=2)+"\n")
