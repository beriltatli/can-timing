import json
from pathlib import Path
import unittest

from analysis.can import Bus
from search.road import workload
from search.report import report
from sim.bus import critical_instant


class RoadEvidence(unittest.TestCase):
    def test_results(self):
        data = json.loads(Path("results/message_set.json").read_text())
        scenarios = json.loads(Path("results/road.json").read_text())
        self.assertEqual(Path("results/road.md").read_text(), report(scenarios))
        self.assertEqual({(s["rate"], s["jitter"]) for s in scenarios},
                         {(r, j) for r in [500000, 1000000] for j in ["zero", "spread"]})
        for s in scenarios:
            rows = s["messages"]
            self.assertEqual([m["alias"] for m in rows], [m["alias"] for m in data["messages"]])
            for m in rows:
                self.assertTrue(0 < m["queued_ns"] <= m["simulated_ns"] <= m["corrected_ns"])
                self.assertEqual(m["gap_ns"], m["corrected_ns"]-m["simulated_ns"])
            for method, b in s["breakdown"].items():
                self.assertEqual(b["first_miss_ppm"], b["last_pass_ppm"]+1)
                for key in ("first_miss_ppm", "last_pass_ppm"):
                    messages = workload(data["messages"], s["jitter"], b[key])
                    bus = Bus(messages, s["rate"])
                    i = next(i for i, m in enumerate(messages) if m.name == b["alias"])
                    value = {"original": bus.original(i), "corrected": bus.exact(i)["exact_ns"],
                             "simulated": critical_instant(messages, bus.bit, i, 512).event[i]}[method]
                    self.assertEqual(value > messages[i].deadline, key == "first_miss_ppm")
