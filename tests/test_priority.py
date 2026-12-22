from itertools import permutations
import unittest

from analysis.can import Bus, Message
from analysis.priority import assign
from tests.properties import sample


def passes(order, rate):
    bus = Bus(order, rate)
    return all(bus.exact(i)["exact_ns"] <= m.deadline for i, m in enumerate(order))


class PriorityTests(unittest.TestCase):
    def test_exhaustive(self):
        for seed in range(50):
            ms, rate = sample(seed)
            ms = ms[:4]
            exists = any(passes(p, rate) for p in permutations(ms))
            result = assign(ms, rate)
            self.assertEqual(result is not None, exists)
            if exists:
                self.assertCountEqual(result, ms)
                self.assertTrue(passes(result, rate))

    def test_table_five(self):
        messages = [Message("A", 3000000, 3000000, 8), Message("B", 4000000, 4000000, 8),
                    Message("C", 4500000, 4500000, 1), Message("L", 100000000, 100000000, 8)]
        self.assertFalse(passes(messages, 125000))
        self.assertEqual([m.name for m in assign(messages, 125000)], list("ACBL"))
