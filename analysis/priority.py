"""Audsley's lowest-priority-first assignment for the reconstructed CAN bus."""

import json
from pathlib import Path

from analysis.can import Bus, frame_bits
from search.road import workload


def assign(messages, rate):
    # refs/01_davis_2007_can_refuted_revisited_revised.pdf §5, p. 266.
    # With a fixed lower set, higher-priority order does not affect the candidate.
    remaining = list(messages)
    lower = []
    if Bus(messages, rate).utilization(len(messages)) > 1:
        return None
    while remaining:
        for candidate in sorted(remaining, key=lambda m: (m.deadline-m.jitter,
                                frame_bits(m.dlc, m.extended)), reverse=True):
            higher = remaining.copy()
            higher.remove(candidate)
            bus = Bus(higher + [candidate] + lower, rate)
            if bus.exact(len(higher))["exact_ns"] <= candidate.deadline:
                lower.insert(0, candidate)
                remaining = higher
                break
        else:
            return None
    return lower


def evaluate(ms, rate):
    bus = Bus(ms, rate)
    before = sum(bus.exact(i)["exact_ns"] > m.deadline for i, m in enumerate(ms))
    # Even a dedicated bus cannot finish before release plus transmission.
    impossible = [m.name for m, tx in bus.traffic if m.jitter + tx > m.deadline]
    order = None if impossible else assign(ms, rate)
    result = dict(rate=rate, original_order_misses=before, impossible_alone=impossible,
                  feasible=order is not None)
    if order is not None:
        assert set(ms) == set(order) and len(ms) == len(order)
        revised = Bus(order, rate)
        responses = {m.name: revised.exact(i)["exact_ns"] for i, m in enumerate(order)}
        margins = {m.name: m.deadline-responses[m.name] for m in order}
        assert min(margins.values()) >= 0
        result.update(order=[m.name for m in order], responses_ns=responses,
                      misses_after=sum(v < 0 for v in margins.values()),
                      minimum_slack_ns=min(margins.values()))
    return result


if __name__ == "__main__":
    data = json.loads(Path("results/message_set.json").read_text())
    cases = [dict(jitter=j, **evaluate(workload(data["messages"], j), rate))
             for j in ("zero", "spread")
             for rate in (data["primary_bps"], data["sensitivity_bps"])]
    Path("results/priority.json").write_text(json.dumps(cases, indent=2)+"\n")
    for case in cases:
        print({k: v for k, v in case.items() if k not in ("order", "responses_ns")})
