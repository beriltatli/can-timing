"""Infer a workload from ambient ROAD records, preserving capture boundaries."""

from array import array
from collections import defaultdict
from zipfile import ZipFile

import numpy as np

from canlog.road import ARCHIVE, ambient_logs, frames, verify


def collect(records):
    arrivals = defaultdict(lambda: array("q"))
    timeline = array("q")
    lengths = {}
    for frame in records:
        arrivals[frame.can_id].append(frame.timestamp_ns)
        timeline.append(frame.timestamp_ns)
        lengths[frame.can_id] = max(lengths.get(frame.can_id, 0), len(frame.payload))
    return {key: np.diff(values) for key, values in arrivals.items()}, np.diff(timeline), lengths


def captures():
    verify(ARCHIVE)
    with ZipFile(ARCHIVE) as archive:
        for name in ambient_logs(archive):
            with archive.open(name) as stream:
                yield name.split("/")[-1], collect(frames(stream, name))


# refs/01_davis_2007_can_refuted_revisited_revised.pdf Eq. (1), standard
# format before stuffing, including intermission. Eq. (2) bounds stuffed bits.
MIN_NS = 47_000
RATES = (125_000, 250_000, 500_000, 1_000_000)


def percentiles(values):
    return [int(x) for x in np.percentile(values, [0, 5, 50, 95, 100], method="lower")]


def message(can_id, samples, dlc):
    raw = np.concatenate(samples)
    gaps = raw[raw >= MIN_NS]
    if not gaps.size:
        raise ValueError(f"{can_id:03X} lacks usable gaps")
    low, p05, median, p95, high = percentiles(gaps)
    near = int(np.count_nonzero(abs(gaps - median) * 5 <= median))
    windows = steady = 0
    for sample in samples:
        if len(sample) < 10:
            continue
        # A removed gap must never splice two otherwise separate windows.
        valid = np.lib.stride_tricks.sliding_window_view(sample, 10).min(axis=1) >= MIN_NS
        spans = np.convolve(sample, np.ones(10, dtype=np.int64), mode="valid")
        steady += int(np.count_nonzero(valid & (abs(spans - 10 * median) <= median)))
        windows += int(valid.sum())
    clustered = 10 * near >= 7 * len(gaps)
    regular = windows > 0 and 10 * steady >= 9 * windows
    periodic = clustered or (regular and 2 * near >= len(gaps))
    period = median if periodic else low
    return dict(alias=f"{can_id:03X}", captures=len(samples), records=len(raw)+len(samples),
                raw_min_ns=int(raw.min()), discarded=int(raw.size-gaps.size),
                min_ns=low, p05_ns=p05, median_ns=median, p95_ns=p95, max_ns=high,
                near_median=near, usable_gaps=int(gaps.size), steady_windows=steady,
                windows=windows, mixed_evidence=not (clustered and regular),
                kind="periodic" if periodic else "sporadic", period_ns=period,
                deadline_ns=period, jitter_ns={"zero": 0, "spread": p95-p05},
                max_published_bytes=dlc, dlc=dlc, worst_bits=55+10*dlc)


def infer(source):
    by_id = defaultdict(list)
    lengths = {}
    timelines = []
    counts = {}
    for name, (gaps, timeline, dlcs) in source:
        timelines.append(timeline)
        counts[name] = dict(records=len(timeline)+1, span_ns=int(timeline.sum()))
        for key, sample in gaps.items():
            by_id[key].append(sample)
            lengths[key] = max(lengths.get(key, 0), dlcs[key])
    # refs/02_verma_road_dataset.pdf §4.2 merges unrelated traffic at FFF.
    filler = sum(len(v)+1 for v in by_id.pop(0xFFF, []))
    messages = [message(k, by_id[k], lengths[k]) for k in sorted(by_id)]
    raw = np.concatenate(timelines)
    valid = raw[raw >= MIN_NS]
    spacing = dict(pairs=len(raw), raw_min_ns=int(raw.min()), rejected=len(raw)-len(valid),
                   zero=int((raw == 0).sum()), one_us=int((raw == 1000).sum()),
                   retained_min_p05_p50_p95_max_ns=percentiles(valid))
    # All ROAD payloads are padded to eight bytes (§6.2). These thresholds
    # apply only to that reconstruction, never to unknown original DLCs.
    if set(lengths.values()) != {8}:
        raise ValueError("Unexpected published length")
    span = int(raw.sum())
    records = len(raw) + len(timelines)
    demand = sum(m["worst_bits"] * 1_000_000_000 / m["period_ns"] for m in messages)
    rates = {}
    for rate in RATES:
        floor = 111 * 1_000_000_000 // rate
        rates[rate] = dict(unstuffed_ns=floor, retained_below_frame=int((valid < floor).sum()),
                           padded_trace_percent=100 * records * 111 * 1_000_000_000 / (span * rate),
                           model_percent=100 * demand / rate)
    return dict(captures=counts, excluded_fff=filler, spacing=spacing, rates=rates,
                primary_bps=500000, sensitivity_bps=1000000,
                assumptions=[
                    "ROAD ambient only. Pool within-capture intervals by alias, never across files.",
                    "Exclude gaps under 47000 ns. Quantiles use lower order statistics.",
                    "Periodic if >=70% within 20% of median, or >=50% and >=90% of sliding ten-gap means within 10%.",
                    "Flag if either strong check fails. Use median for periodic and observed usable minimum otherwise.",
                    "Implicit deadline equals modeled interval. Spread J is p95 minus p05, not a measured release bound.",
                    "Use maximum padded DLC, standard frames and synthetic ascending alias priority. Exclude FFF from model.",
                    "Trace includes filler at 111 unstuffed bits per record over summed capture spans.",
                    "Model uses worst stuffing including intermission. Both J settings have the same long-run demand.",
                    "Rate unresolved. Assume 500 kbit/s and also run 1 Mbit/s. Original priorities and DLCs unknown."
                ], messages=messages)


if __name__ == "__main__":
    import json
    from pathlib import Path

    result = infer(captures())
    Path("results").mkdir(exist_ok=True)
    Path("results/message_set.json").write_text(json.dumps(result, indent=2) + "\n")
    print(result["spacing"], result["rates"])
