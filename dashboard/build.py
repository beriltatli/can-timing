"""Produce a single portable dashboard with the same timing engine as the report."""

from base64 import b64encode
from pathlib import Path
import json

from analysis.can import Bus, Message
from search.road import workload
from sim.bus import simulate
from sim.fd import scenarios
from dashboard.sensitivity import sensitivity

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "dashboard"
RESULTS = ROOT / "results"


def read(name):
    return json.loads((RESULTS / f"{name}.json").read_text())


def load_sweep(data, scenario, repair):
    # Keep both priority permutations fixed across the sweep. Recomputing
    # Audsley at each step would conflate load sensitivity and reassignment.
    rate = scenario["rate"]
    base = scenario["utilization_percent"]
    points = []
    for ppm in sorted({round(load*1_000_000/base) for load in range(5, 96)} | {1_000_000}):
        messages = workload(data, "zero", ppm)
        by_id = {m.name: m for m in messages}
        ordered = [by_id[k] for k in repair["order"]]
        point = {"ppm": ppm, "deadlines": [m.deadline for m in messages]}
        for name, order in (("alias", messages), ("optimized", ordered)):
            bus = Bus(order, rate)
            point["load"] = float(bus.utilization(len(order))*100)
            times = {m.name: bus.exact(i)["exact_ns"] for i, m in enumerate(order)}
            point[name] = [times[m.name] for m in messages]
        points.append(point)
    return points


def replay(messages, rate, target, count):
    trace = []
    simulate(messages, 10**9//rate, [0]*len(messages), [[0]]*len(messages), count, trace=trace)
    bus = Bus(messages, rate)
    return dict(trace=trace, rate=rate, target=messages[target].name,
                original=bus.original(target), corrected=bus.exact(target)["exact_ns"],
                names=[m.name for m in messages])


def experiments():
    data = read("message_set")["messages"]
    scenarios, repairs = read("road"), read("priority")
    sweeps = {}
    for s in scenarios:
        if s["jitter"] == "zero":
            repair = next(r for r in repairs if r["rate"] == s["rate"] and r["jitter"] == "zero")
            sweeps[str(s["rate"])] = load_sweep(data, s, repair)
    # refs/01_davis_2007_can_refuted_revisited_revised.pdf Tables 2 and 3.
    example = [Message(r["name"], r["period_ns"], r["deadline_ns"], 7)
               for r in read("paper")["tables_2_3"]]
    search = read("optimism")
    runs = [replay(example, 125000, 2, 7)]
    for key in ("first_false_pass", "first"):
        witness = search[key]
        ms = [Message(**m) for m in witness["messages"]]
        # Both stored witnesses target the lowest priority, with no blocker.
        assert witness["target"] == len(ms)-1
        runs.append(replay(ms, search["rate"], witness["target"], search["completions_per_target"]))
    return dict(sweeps=sweeps, runs=runs, sensitivity=sensitivity(data))


def document():
    source = (ASSETS / "index.html").read_text()
    payload = {name: read(name) for name in ("road", "message_set", "priority", "optimism",
                                            "properties", "experiments", "fd")}
    font = b64encode((ASSETS / "public-sans.woff2").read_bytes()).decode()
    css = (ASSETS / "style.css").read_text().replace("@FONT@", font)
    code = (ASSETS / "app.js").read_text().replace("/* FD_LAB */", (ASSETS / "fd.js").read_text())
    code = code.replace("/* VEHICLE */", (ASSETS / "vehicle.js").read_text())
    return (source.replace("@STYLE@", css).replace("@LICENSE@", (ASSETS / "OFL.txt").read_text())
            .replace("@APP@", code)
            .replace("@DATA@", json.dumps(payload, separators=(",", ":")).replace("<", r"\u003c")))


if __name__ == "__main__":
    (RESULTS / "fd.json").write_text(json.dumps(scenarios(), separators=(",", ":"))+"\n")
    (RESULTS / "experiments.json").write_text(json.dumps(experiments(), separators=(",", ":"))+"\n")
    (ROOT / "dashboard.html").write_text(document())
