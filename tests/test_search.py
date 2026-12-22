import json
from pathlib import Path
import unittest

from analysis.can import Bus, Message
from sim.bus import critical_instant


class Rediscovery(unittest.TestCase):
    def test_replay(self):
        result = json.loads(Path("results/optimism.json").read_text())
        for key in ("first", "first_false_pass"):
            row = result[key]
            messages = [Message(**m) for m in row["messages"]]
            bus = Bus(messages, result["rate"])
            i = row["target"]
            observed = critical_instant(messages, bus.bit, i, result["completions_per_target"]).event[i]
            self.assertEqual(observed, row["observed_ns"])
            self.assertLess(bus.original(i), observed)
            self.assertLessEqual(observed, bus.exact(i)["exact_ns"])
            if key == "first_false_pass":
                self.assertLessEqual(bus.original(i), messages[i].deadline)
                self.assertGreater(observed, messages[i].deadline)
