"""Vary inferred sporadic intervals without changing the published baseline."""

from analysis.can import Bus
from search.road import workload


def evaluate(rows, rate, assumptions):
    modified = [dict(row, period_ns=row[assumptions[row["alias"]]])
                if row["alias"] in assumptions else row for row in rows]

    def measure(ppm):
        ms = workload(modified, "zero", ppm)
        bus = Bus(ms, rate)
        late = [m.name for i, m in enumerate(ms) if bus.exact(i)["exact_ns"] > m.deadline]
        return dict(load=float(100*bus.utilization(len(ms))), misses=late)

    base = measure(1_000_000)
    # D=T, zero jitter. Until the first miss, shorter periods increase or
    # preserve interference and reduce available time. Bracket on the ppm grid.
    lo, hi = 1, 1_000_000
    if not base["misses"]:
        raise ValueError("Extend the sensitivity bracket for this workload")
    while hi-lo > 1:
        mid = (hi+lo)//2
        if measure(mid)["misses"]:
            hi = mid
        else:
            lo = mid
    return dict(rate=rate, assumptions=assumptions, baseline=base,
                pass_ppm=lo, fail_ppm=hi, last_pass=measure(lo), first_miss=measure(hi))


def sensitivity(rows):
    choices = ("min_ns", "p05_ns", "median_ns")
    return [evaluate(rows, rate, {"671": a, "30A": b})
            for rate in (500000, 1000000) for a in choices for b in choices]
