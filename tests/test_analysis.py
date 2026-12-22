import unittest

from analysis.paper import counterexample


class DavisExample(unittest.TestCase):
    def test_01_davis_tables_2_and_3(self):
        # refs/01_davis_2007_can_refuted_revisited_revised.pdf §§1.4, 3.3.
        rows = counterexample()
        self.assertEqual([r["name"] for r in rows], list("ABC"))
        self.assertEqual([r["bits"] for r in rows], [125]*3)
        self.assertEqual([r["tx_ns"] for r in rows], [1_000_000]*3)
        self.assertEqual([r["original_ns"] for r in rows], [2_000_000, 3_000_000, 3_000_000])
        self.assertEqual([r["exact_ns"] for r in rows], [2_000_000, 3_000_000, 3_500_000])
        c = rows[2]
        self.assertEqual(c["blocking_ns"], 0)
        self.assertEqual(c["busy_ns"], [x*1_000_000 for x in (1, 3, 4, 6, 7, 7)])
        self.assertEqual(c["instances"], 2)
        self.assertEqual(c["queue_ns"], [[0, 2_000_000, 2_000_000],
                                         [3_000_000, 4_000_000, 5_000_000, 6_000_000, 6_000_000]])
        self.assertEqual(c["responses_ns"], [3_000_000, 3_500_000])
        self.assertLessEqual(c["original_ns"], c["deadline_ns"])
        self.assertGreater(c["exact_ns"], c["deadline_ns"])

    def test_remaining_tables(self):
        from analysis.paper import tables
        data = tables()
        self.assertEqual(list(data["table_4_percent"].values()), [45.5, 21.4, 9.2, 3.4, 0.82])
        abc, acb = data["table_5"].values()
        self.assertEqual([r["bits"] for r in abc.values()], [135, 135, 65])
        self.assertEqual([r["tx_ns"] for r in abc.values()], [1080000, 1080000, 520000])
        self.assertEqual([abc[k]["exact_ns"] for k in "AB"], [2160000, 3240000])
        self.assertGreater(abc["C"]["queue_ns"][0][-1], 4500000)
        self.assertEqual([r["exact_ns"] for r in acb.values()], [2160000, 2680000, 3760000])

    def test_frames_and_limits(self):
        from analysis.can import Bus, Message, frame_bits
        for dlc in range(9):
            self.assertEqual(frame_bits(dlc), 55 + 10*dlc)
            self.assertEqual(frame_bits(dlc, True), 80 + 10*dlc)
        for bad in (-1, 9, 2.5):
            with self.assertRaises(ValueError):
                frame_bits(bad)
        bus = Bus([Message("X", 80000, 80000, 0, extended=True)], 1000000)
        self.assertEqual(bus.exact(0)["exact_ns"], 80000)
        self.assertEqual(bus.maximum, 160000)
        with self.assertRaises(ValueError):
            Bus([Message("X", 54000, 54000, 0)], 1000000).exact(0)
        with self.assertRaises(ValueError):
            Bus([Message("X", 60000, 70000, 0)], 1000000).sufficient(0)

    def test_sufficient(self):
        for row, expected in zip(counterexample(), [True, True, False]):
            self.assertEqual(list(row["sufficient"].values()), [expected]*3)
