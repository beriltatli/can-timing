import unittest

import numpy as np

from canlog.infer import collect, infer, message
from canlog.road import Frame


class InferenceTests(unittest.TestCase):
    def test_boundaries_filler_and_rate(self):
        records = [Frame(i*1_000_000, key, bytes(8))
                   for i, key in enumerate([1, 0xFFF, 1, 0xFFF, 1])]
        result = infer([(name, collect(records)) for name in ("a", "b")])
        row, = result["messages"]
        self.assertEqual(result["excluded_fff"], 4)
        self.assertEqual(result["spacing"]["pairs"], 8)
        self.assertEqual(row["usable_gaps"], 4)
        self.assertEqual(row["period_ns"], 2_000_000)
        self.assertAlmostEqual(result["rates"][500000]["model_percent"], 13.5)

    def test_screen_and_sporadic_minimum(self):
        gaps = np.array([0, 1000, 47000, 200000, 900000])
        row = message(1, [gaps], 8)
        self.assertEqual(row["kind"], "sporadic")
        self.assertEqual(row["deadline_ns"], 47000)
        self.assertEqual(row["discarded"], 2)
        self.assertEqual(row["jitter_ns"], {"zero": 0, "spread": 153000})

    def test_irregular_individual_gaps_with_steady_windows(self):
        gaps = np.array([700000, 1300000, 1000000, 1000000] * 10)
        row = message(2, [gaps], 8)
        self.assertEqual(row["kind"], "periodic")
        self.assertEqual(row["period_ns"], 1000000)
        self.assertTrue(row["mixed_evidence"])
        self.assertEqual(row["steady_windows"], 31)

    def test_invalid_gap_breaks_window(self):
        row = message(3, [np.array([100000]*5 + [0] + [100000]*5)], 8)
        self.assertEqual(row["windows"], 0)
        with self.assertRaises(ValueError):
            message(3, [np.array([1000])], 8)
