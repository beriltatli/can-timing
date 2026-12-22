"""Independent random workloads with random load shares and implicit deadlines."""

import json
from dataclasses import asdict
from pathlib import Path
from random import Random

from analysis.can import Bus, Message, frame_bits
from sim.bus import critical_instant


def generate(rng, percent):
    weights = [rng.randint(1, 8) for _ in range(rng.randint(3, 7))]
    messages = []
    for i, weight in enumerate(weights):
        dlc = rng.randrange(9)
        numerator = frame_bits(dlc)*100_000*sum(weights)
        denominator = weight*percent
        period = (numerator + denominator-1)//denominator
        messages.append(Message(str(i), period, period, dlc))
    return messages


def sweep(trials=1000):
    rng = Random(1994)
    first = unsafe = None
    bins = []
    for lower in range(30, 100, 10):
        hits = false_passes = 0
        for trial in range(trials):
            messages = generate(rng, rng.randint(lower+1, lower+10 if lower<90 else 99))
            bus = Bus(messages, 1000000)
            load = bus.utilization(len(messages))*100
            assert lower < load <= lower+10
            optimistic = missed = False
            for i, m in enumerate(messages):
                original = bus.original(i)
                observed = critical_instant(messages, bus.bit, i, 64).event[i]
                if observed > original:
                    optimistic = True
                    missed |= original <= m.deadline < observed
                    if first is None or (unsafe is None and original <= m.deadline < observed):
                        witness = dict(trial=trial+1, bin_lower=lower, utilization_percent=float(load),
                                     messages=[asdict(k) for k in messages], target=i,
                                     original_ns=original, observed_ns=observed,
                                     corrected_ns=bus.exact(i)["exact_ns"])
                        first = first or witness
                        if original <= m.deadline < observed:
                            unsafe = unsafe or witness
            hits += optimistic
            false_passes += missed
        bins.append(dict(lower_exclusive=lower, upper_inclusive=lower+10, trials=trials,
                         optimistic=hits, false_passes=false_passes, frequency_percent=100*hits/trials))
    return dict(seed=1994, rate=1000000, completions_per_target=64, first=first, first_false_pass=unsafe, bins=bins)


def chart(data):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(8, 4.4), layout="constrained")
    bins = data["bins"]
    labels = [f"{r['lower_exclusive']}–{r['upper_inclusive']}" for r in bins]
    bars = ax.bar(labels, [r["frequency_percent"] for r in bins], color="#126860", width=.7)
    ax.bar_label(bars, fmt="%.1f%%", padding=4)
    ax.set_ylim(0, max(1, 1.25*max(r["frequency_percent"] for r in bins)))
    ax.set(xlabel="Bus utilization (%)", ylabel="Sets exceeding original bound (%)")
    ax.set_title(f"Observed optimism in the original CAN analysis  ·  {bins[0]['trials']:,} sets per bin",
                 loc="left", pad=16)
    ax.spines[["top", "right"]].set_visible(False)
    fig.savefig("results/optimism.png", dpi=150)
    plt.close(fig)


if __name__ == "__main__":
    data = sweep()
    Path("results/optimism.json").write_text(json.dumps(data, indent=2)+"\n")
    print(data)
    chart(data)
