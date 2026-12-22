"""Render the Gate 1 evidence from the generated workload."""

import json
from pathlib import Path


def report(result):
    rows = result["messages"]
    sporadic = sum(m["kind"] == "sporadic" for m in rows)
    lines = [
        "# ROAD ambient workload",
        "",
        f"{len(rows)-sporadic} periodic and {sporadic} sporadic aliases. "
        f"Excluded {result['excluded_fff']:,} FFF records from the model.",
        "",
        *["- " + assumption for assumption in result["assumptions"]],
        "",
        "## Bit rate and demand",
        "",
        "Trace uses published records over elapsed time. Model assumes all streams "
        "are active together. Neither column measures actual wire occupancy.",
        "",
        "| kbit/s | Unstuffed µs | Retained gaps below floor | Trace % | Model J=0 % | Model J=spread % |",
        "|---:|---:|---:|---:|---:|---:|",
    ]
    for rate, r in result["rates"].items():
        lines.append(f"| {int(rate)//1000} | {r['unstuffed_ns']//1000} | "
                     f"{r['retained_below_frame']} | {r['padded_trace_percent']:.3f} | "
                     f"{r['model_percent']:.3f} | {r['model_percent']:.3f} |")
    s = result["spacing"]
    lines.extend([
        "",
        f"Rejected {s['rejected']:,} of {s['pairs']:,} adjacent gaps "
        f"({100*s['rejected']/s['pairs']:.2f}%). Retained minimum, p05, median, p95 and maximum "
        f"in µs are {', '.join(str(x//1000) for x in s['retained_min_p05_p50_p95_max_ns'])}. "
        "Filtering does not correct timestamp error.",
        "",
        "## Evidence by alias",
        "",
        "Times in µs, identical at both candidate rates. T is the minimum gap for sporadic rows. "
        "Near and steady give the percentages passing the single-gap and ten-gap checks. "
        "A mixed flag means the two strong checks did not both pass. J≥D flags an extreme sensitivity case.",
        "",
        "| Alias | Kind | Records | Removed | DLC | T=D | J=0 | J=spread | Min | p05 | Median | p95 | Max | Near % | Steady % | Flags |",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|",
    ])
    for m in rows:
        spread = m["jitter_ns"]["spread"]
        flags = ["mixed"] if m["mixed_evidence"] else []
        if spread >= m["deadline_ns"]:
            flags.append("J≥D")
        values = [m["alias"], m["kind"], m["records"], m["discarded"], m["dlc"],
                  m["period_ns"]//1000, 0, spread//1000,
                  *[m[k+"_ns"]//1000 for k in ("min", "p05", "median", "p95", "max")],
                  f"{100*m['near_median']/m['usable_gaps']:.1f}",
                  f"{100*m['steady_windows']/m['windows']:.1f}" if m["windows"] else "n/a",
                  ", ".join(flags)]
        lines.append("| " + " | ".join(map(str, values)) + " |")
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    path = Path("results/message_set.json")
    path.with_suffix(".md").write_text(report(json.loads(path.read_text())))
