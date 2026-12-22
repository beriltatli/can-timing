from pathlib import Path
import unittest

from search.readme import render


class Readme(unittest.TestCase):
    def test_no_drift(self):
        self.assertEqual(Path("README.md").read_text(), render())
