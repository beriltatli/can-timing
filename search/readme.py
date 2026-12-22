"""Generate the engineering summary exclusively from published results."""

import json
from decimal import Decimal
from pathlib import Path


def read(name):
    return json.loads(Path(f"results/{name}.json").read_text())


def ms(ns):
    return Decimal(ns) / 1_000_000


def render():
    paper = read("paper")["tables_2_3"]
    c = paper[-1]
    random = read("optimism")
    high = random["bins"][-1]
    first = random["first_false_pass"]
    deadline = first["messages"][first["target"]]["deadline"]
    properties = read("properties")
    caught = sum(v is not None for v in properties["mutations"].values())
    scenarios = read("road")
    priority = read("priority")
    data = read("message_set")
    fd = read("fd")
    example = fd["cases"]["500000-2000000-11-64"]
    vector = fd["streams"][1]
    clean = example["runs"]["clean"][1][4]
    delayed = next(e[4] for e in example["runs"]["1-2"] if e[0] == 1 and not e[-1])
    base = scenarios[0]
    limit = base["breakdown"]["corrected"]
    count = sum(r["trials"] for r in random["bins"])
    gap = max(r["gap_ns"] for s in scenarios for r in s["messages"])
    zero = data["messages"][0]["jitter_ns"]["zero"]
    blocker = ", ".join(f"`{k}`" for k in priority[-1]["impossible_alone"])
    text = f"""# How late can a CAN message be?

- **A missed deadline hidden by the original analysis.** In the [Davis example](results/paper.json), C finishes in {ms(c['original_ns'])} ms on its first release and {ms(c['exact_ns'])} ms on its second. Its deadline is {ms(c['deadline_ns'])} ms. The first transmission delays higher priorities, pushing their work into the next period.
- **Optimism rises at high load in this sample.** Among {high['trials']:,} sets above {high['lower_exclusive']}% utilization, simulation exceeded the original prediction in {high['optimistic']} ({high['frequency_percent']}%). In {high['false_passes']} sets a message predicted to meet its deadline missed it.
- **Priority order changes the outcome.** At {base['rate']//1000} kbit/s and J={zero}, the ROAD reconstruction uses {base['utilization_percent']:.2f}% of the bus. All methods first find a miss near {limit['first_miss_percent']:.2f}% with alias order. Audsley reduces corrected deadline failures from {priority[0]['original_order_misses']} to {priority[0]['misses_after']} at the original load, without changing periods.

## What this analysis does not cover

The ROAD analysis assumes a single error-free Classical CAN bus. It excludes gateway delays between buses, controller-internal queuing, software release jitter derived from scheduling tasks, retransmissions and CAN FD. ROAD anonymization removed priority information and traffic, merged streams and padded payloads. These results cannot certify the source vehicle.

## Interactive dashboard

Open [dashboard.html](dashboard.html) locally in a browser. It embeds the results and font, so it works offline. Select a response bar for exact timings, filter the message table or export CSV. **Priority lab** compares fixed alias and Audsley orders as periods scale at zero jitter. Its separate interval experiment varies the sporadic assumptions. **Bus replay** steps through the Davis example and both search witnesses. **Validation** displays the test evidence.

![Offline dashboard showing modeled load, timing by priority and deadline misses](docs/dashboard.png)

Run `make dashboard` to rebuild the HTML and [experiments](results/experiments.json) from the existing reports. The slider selects precomputed points. The displayed loads describe a model, not live traffic.

## Synthetic CAN FD and fault injection

The [CAN FD tab](dashboard.html#fd) runs independently of ROAD. Change nominal and data rates, identifier width, Vector payload and failed attempts. Compare the same fault pattern across data rates or play the transmission sequence. Select any timeline segment to inspect its timing or export both schedules. [All {sum(len(c["runs"]) for c in fd["cases"].values()):,} offline traces](results/fd.json) use synchronous fictional streams in priority order with zero jitter. We drain releases from a {ms(fd["window_ns"])} ms window.

At {fd["nominal_rates"][0]//1000} kbit/s nominal and {fd["data_rates"][1]//1000000} Mbit/s data, the default {vector["payload"]}-byte Vector response moves from {ms(clean)} to {ms(delayed)} ms after two failed attempts. Its deadline is {ms(vector["deadline_ns"])} ms. Each failed attempt occupies a full frame plus {fd["recovery_bits"]} nominal recovery bits. A higher-priority release can win arbitration before the retry. This stress model adapts Davis’s Classical CAN recovery allowance. It does not model physical faults, error confinement or bus-off. [Frame budget references](refs/SOURCES.md) explain the timing assumptions.

## Evidence from the reconstructed bus

The [inference table](results/message_set.md) covers {len(data['messages'])} aliases. The model assumes standard frames, ascending numeric alias priority, maximum published DLC and worst-case bit stuffing. The intermission counts toward completion. We excluded {data['excluded_fff']:,} filler records from this workload. The rate remains unresolved.

| kbit/s | J | Load | Original first miss | Corrected first miss | Simulated first miss | Corrected misses before → after Audsley |
|---:|---|---:|---:|---:|---:|---:|
"""
    for scenario, repair in zip(scenarios, priority, strict=True):
        assert (scenario["rate"], scenario["jitter"]) == (repair["rate"], repair["jitter"])
        values = [scenario["rate"]//1000, scenario["jitter"], f"{scenario['utilization_percent']:.3f}%"]
        values.extend(f"{scenario['breakdown'][k]['first_miss_percent']:.6f}%"
                      for k in ("original", "corrected", "simulated"))
        values.append(f"{repair['original_order_misses']} → {repair.get('misses_after', 'infeasible')}")
        text += "| " + " | ".join(map(str, values)) + " |\n"
    return text + f"""
The [per-message report](results/road.md) gives the last passing load and first failing load for each method. We shorten all periods and implicit deadlines together, keeping jitter fixed. We start below the baseline because the synthetic priority order already misses deadlines. We refine the first sampled transition on a discrete grid. A finite simulation can miss an earlier failure.

Spread uses the central inter-arrival range defined in the inference table. This deliberately severe release-delay scenario makes {blocker} infeasible even alone. Arrival variation can reflect event timing, contention and logging error. See the [priority assignments and slack](results/priority.json).

**Reading the intervals.** Queue latency starts at enqueue. The simulator also measures event-to-completion time for comparison with the analysis, which includes release delay. For each alias, observed event latency is a lower bound and the corrected result is an upper bound under the model. The largest gap across these scenarios was {gap} ns. Critical runs start a lower-priority blocker just before simultaneous contention. Random phases and local adjustments supplement those runs.

## Independent checks

![Observed fraction of sets exceeding the original prediction](results/optimism.png)

The [seeded search](results/optimism.json) tried {count:,} random sets with weighted load shares, implicit deadlines and zero jitter. Each target received {random['completions_per_target']} simulated completions across the bus. A set counts once if any target exceeds its prediction. The first false pass had a prediction of {first['original_ns']:,} ns, a deadline of {deadline:,} ns and an observed response of {first['observed_ns']:,} ns. These frequencies depend on the generator and simulation horizon.

[Property and mutation evidence](results/properties.json) covers {properties['distinct_sets']:,} distinct workloads. No observed response exceeded its corrected bound. The same comparison caught {caught} of {len(properties['mutations'])} mutations.

## Reproduce locally

Create a Python virtual environment at `.venv`, install [requirements](requirements.txt), and put the unmodified [ORNL ROAD archive](https://zenodo.org/records/10462796) at `data/road.zip`. Then run `make reproduce` followed by `make check`. The first command verifies the archive and regenerates the reports and this file. The second checks the examples, simulation, mutations, assignment and README drift.

Data credit goes to Bridges et al., ORNL, under [Creative Commons Attribution](https://creativecommons.org/licenses/by/4.0/). The reports derive timing statistics from ambient logs. See [reference sources](refs/SOURCES.md) for Davis et al., Verma et al. and Bosch.
"""


if __name__ == "__main__":
    Path("README.md").write_text(render())
