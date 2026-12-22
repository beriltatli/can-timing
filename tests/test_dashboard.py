import unittest

from dashboard.build import ROOT, document, experiments, read


class Dashboard(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = read("experiments")

    def test_portable_report_is_current(self):
        self.assertTrue(self.data == experiments(), "Run make dashboard to refresh experiments")
        self.assertTrue((ROOT / "dashboard.html").read_text() == document(),
                        "Run make dashboard to refresh the offline dashboard")

    def test_replay_matches_independent_bounds(self):
        for run in self.data["runs"]:
            trace = run["trace"]
            self.assertTrue(all(a["finish_ns"] <= b["start_ns"] for a, b in zip(trace, trace[1:])))
            observed = max(f["finish_ns"] - f["event_ns"] for f in trace if f["name"] == run["target"])
            self.assertGreater(observed, run["original"])
            self.assertEqual(observed, run["corrected"])

    def test_sweep_at_baseline(self):
        for s in read("road"):
            if s["jitter"] != "zero":
                continue
            sweep = self.data["sweeps"][str(s["rate"])]
            self.assertTrue(all(a["load"] < b["load"] for a, b in zip(sweep, sweep[1:])))
            point, = [p for p in sweep if p["ppm"] == 1_000_000]
            self.assertEqual(point["alias"], [m["corrected_ns"] for m in s["messages"]])
            repair, = [p for p in read("priority") if p["rate"] == s["rate"] and p["jitter"] == "zero"]
            self.assertEqual(point["optimized"], [repair["responses_ns"][m["alias"]] for m in s["messages"]])
            base, = [r for r in self.data["sensitivity"] if r["rate"] == s["rate"]
                     and set(r["assumptions"].values()) == {"min_ns"}]
            self.assertEqual(base["first_miss"]["load"], s["breakdown"]["corrected"]["first_miss_percent"])

    def test_sensitivity_brackets(self):
        cases = self.data["sensitivity"]
        self.assertEqual(len(cases), 18)
        for case in cases:
            self.assertFalse(case["last_pass"]["misses"])
            self.assertTrue(case["first_miss"]["misses"])
            self.assertEqual(case["pass_ppm"] + 1, case["fail_ppm"])
