"""Worked examples from refs/01_davis_2007_can_refuted_revisited_revised.pdf."""

from analysis.can import Bus, Message, frame_bits


def counterexample():
    # Tables 2 and 3, §§1.4 and 3.3.
    bus = Bus([Message("A", 2_500_000, 2_500_000, 7),
               Message("B", 3_500_000, 3_250_000, 7),
               Message("C", 3_500_000, 3_250_000, 7)], 125_000)
    return [dict(name=m.name, priority=i+1, period_ns=m.period, deadline_ns=m.deadline,
                 bits=frame_bits(m.dlc), tx_ns=tx, original_ns=bus.original(i),
                 sufficient=bus.sufficient(i), **bus.exact(i))
            for i, (m, tx) in enumerate(bus.traffic)]


def limiting_load(count):
    # §4.2, unnumbered expression below Table 4. Intermediate periods tend to infinity.
    h = x = frame_bits(0)
    intermediate = (count - 2) * frame_bits(8)
    return 100 * (2*x/(3*h + 2*intermediate + 2*x) + 2*h/(2*h + 2*intermediate + x))


def priority_example(order):
    # Table 5. L's period has no effect on the three higher priorities.
    messages = {name: Message(name, period, period, dlc)
                for name, period, dlc in [("A", 3_000_000, 8), ("B", 4_000_000, 8),
                                          ("C", 4_500_000, 1), ("L", 100_000_000, 8)]}
    bus = Bus([messages[k] for k in order+"L"], 125_000)
    return {m.name: dict(period_ns=m.period, deadline_ns=m.deadline, bits=frame_bits(m.dlc),
                         tx_ns=tx, **bus.exact(i)) for i, (m, tx) in enumerate(bus.traffic[:3])}


def tables():
    return {
        "table_1_source_only": {
            "columns": ["ECUs_min_max", "kbit_s", "messages", "cycle_min_max_ns"],
            "body": [[14, 30], 100, 300, [50_000_000, 2_000_000_000]],
            "chassis": [[6, 10], 500, 180, [10_000_000, 1_000_000_000]],
            "power_train": [[3, 6], 500, 36, [10_000_000, 10_000_000_000]]},
        "tables_2_3": counterexample(),
        "table_4_percent": {str(n): round(limiting_load(n), 2 if n == 100 else 1)
                            for n in (3, 5, 10, 25, 100)},
        "table_5": {order: priority_example(order) for order in ("ABC", "ACB")}}


if __name__ == "__main__":
    import json
    from pathlib import Path

    Path("results/paper.json").write_text(json.dumps(tables(), indent=2) + "\n")
