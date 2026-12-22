import unittest

from analysis.can import Message
from sim.bus import adversarial, critical_instant, simulate
from tests.properties import check


class Simulation(unittest.TestCase):
    def test_property_and_mutations(self):
        result = check()
        self.assertGreaterEqual(result["distinct_sets"], 10000)
        self.assertTrue(all(result["mutations"].values()), result)

    def test_paper(self):
        ms = [Message(k, t, t, 7) for k, t in zip("ABC", [2500000, 3500000, 3500000])]
        self.assertEqual(critical_instant(ms, 8000, 2, 7).queued[2], 3500000)
        self.assertEqual(adversarial(ms, 8000, 2, 30, 7), adversarial(ms, 8000, 2, 30, 7))

    def test_blocking_and_jitter(self):
        ms = [Message("H", 1000000, 1000000, 0, 50), Message("L", 1000000, 1000000, 8)]
        run = simulate(ms, 1000, [0, 0], [[50], [0]], 2)
        self.assertEqual(run.queued, [189950, 135000])
        self.assertEqual(run.event, [190000, 135000])
