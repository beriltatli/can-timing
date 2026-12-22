import unittest

from dashboard.build import read
from sim.fd import LENGTHS, frame_cost, scenarios


class FrameBudget(unittest.TestCase):
    def test_iso_fields_and_rates(self):
        for width, header in [(11, 22), (29, 41)]:
            for dlc, length in enumerate(LENGTHS):
                single = frame_cost(length, 500000, 0, width)
                dual = frame_cost(length, 500000, 2000000, width)
                # Independent single-rate check against Linux can_frame_bits.
                n = header + 8*length
                bits = n + (n-1)//4 + (28 if length <= 16 else 33) + 9 + 3
                self.assertEqual(single.duration_ns, bits*2000)
                self.assertEqual(dual.dlc, dlc)
                self.assertEqual(dual.crc_bits, 17 if length <= 16 else 21)
                self.assertEqual(dual.nominal_ns, single.nominal_ns)
                self.assertEqual(dual.data_ns*4, single.data_ns)
        self.assertEqual(frame_cost(64, 500000, 2000000).duration_ns, 405500)

    def test_invalid_format(self):
        for length in (-1, 9, 10, 15, 17, 63, 65, True):
            with self.assertRaises(ValueError):
                frame_cost(length, 500000, 2000000)
        for args in [(0, 0, 11), (500000, 100000, 11), (500000, 0, 12)]:
            with self.assertRaises(ValueError):
                frame_cost(8, *args)


class FaultInjection(unittest.TestCase):
    def test_regeneration(self):
        self.assertTrue(read("fd") == scenarios())

    def test_all_schedules(self):
        data = read("fd")
        self.assertEqual(len(data["cases"]), 320)
        jobs = {(i, t) for i, m in enumerate(data["streams"])
                for t in range(0, data["window_ns"], m["period_ns"])}
        for case in data["cases"].values():
            self.assertEqual(len(case["runs"]), 10)
            for key, events in case["runs"].items():
                remaining = jobs.copy()
                target, count = (0, 0) if key == "clean" else map(int, key.split("-"))
                free = 0
                for rank, release, attempt, start, finish, failed in events:
                    cost = case["costs"][rank]
                    self.assertEqual(start, max(free, min(t for _, t in remaining)))
                    self.assertEqual((rank, release), min(job for job in remaining if job[1] <= start))
                    self.assertEqual(finish-start, cost["nominal_ns"] + cost["data_ns"])
                    self.assertEqual(failed, int(rank == target and not release and attempt <= count))
                    free = finish + case["recovery_ns"]*failed
                    if not failed:
                        remaining.remove((rank, release))
                self.assertFalse(remaining)
                self.assertEqual(sum(e[-1] for e in events), count)

    def test_rearbitration_and_deadline(self):
        case = read("fd")["cases"]["500000-2000000-11-64"]
        clean = case["runs"]["clean"]
        faulty = case["runs"]["1-2"]
        self.assertEqual([e[0] for e in faulty[:5]], [0, 1, 1, 0, 1])
        self.assertEqual(faulty[4][:3], [1, 0, 3])
        self.assertEqual(clean[1][4], 528500)
        self.assertEqual(faulty[4][4], 1586500)
        self.assertTrue(clean[1][4] < 1200000 < faulty[4][4])
