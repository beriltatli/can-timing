"""Per-message ROAD results with separate clocks for queue and event latency."""

import json
from pathlib import Path


def report(scenarios):
    lines = ["# Reconstructed ROAD workload", "",
             "Times in ns. Queue starts at enqueue. Simulation, bounds and deadlines start at the event. "
             "The two observed maxima can come from different runs. Gap is corrected minus simulated. "
             "A positive gap is unresolved uncertainty. Original is the historical prediction.",
             "", "Standard padded frames, maximum stuffing, numeric alias order, no FFF. "
             "D equals the scaled interval. Spread is fixed at p95 minus p05.", ""]
    for s in scenarios:
        lines.extend([f"## {s['rate']//1000} kbit/s · J={s['jitter']} · {s['utilization_percent']:.4f}% load", "",
                      "| Method | Misses | Last pass (%) | First miss (%) | Alias |",
                      "|---|---:|---:|---:|---|"])
        for method, limit in s["breakdown"].items():
            lines.append(f"| {method} | {s['misses'][method]} | {limit['last_pass_percent']:.7f} "
                         f"| {limit['first_miss_percent']:.7f} | {limit['alias']} |")
        lines.extend(["", f"Optimistic predictions {s['optimistic']}. False passes {s['false_passes']}.", "",
                      "| Alias | Queue | Simulated | Corrected | Original | Deadline | Gap |",
                      "|---|---:|---:|---:|---:|---:|---:|"])
        for row in s["messages"]:
            lines.append("| " + " | ".join(str(row[k]) for k in
                         ("alias", "queued_ns", "simulated_ns", "corrected_ns",
                          "original_ns", "deadline_ns", "gap_ns")) + " |")
        lines.append("")
    return "\n".join(lines)


if __name__ == "__main__":
    path = Path("results/road.json")
    path.with_suffix(".md").write_text(report(json.loads(path.read_text())))
