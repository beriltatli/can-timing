from io import BytesIO
from unittest import TestCase
from zipfile import ZipFile

from canlog.road import AMBIENT, Frame, ambient_logs, frames

FIRST = b"(1110000000.000000) can0 0F4#960C010204B10240\n"
SECOND = b"(1110000000.000001) can0 32D#0000042758010000\n"


class RoadTests(TestCase):
    def test_basic_long_start(self):
        first, second = frames([FIRST, SECOND], "basic_long")
        self.assertEqual(first, Frame(1_110_000_000_000_000_000, 0x0F4,
                                      bytes.fromhex("960C010204B10240")))
        self.assertEqual(second.timestamp_ns - first.timestamp_ns, 1000)

    def test_filler_without_final_newline(self):
        frame, = frames([b"(1.999999) can0 FFF#0000000000000000"], "sample")
        self.assertEqual(frame, Frame(1_999_999_000, 0xFFF, bytes(8)))

    def test_invalid_record_identifies_line(self):
        for row in (SECOND[:-2], SECOND.replace(b"can0", b"can1"),
                    SECOND.replace(b"32D", b"32Z"), b"\n"):
            with self.subTest(row=row), self.assertRaisesRegex(ValueError, "sample:2"):
                list(frames([FIRST, row], "sample"))

    def test_ambient_selection(self):
        with ZipFile(BytesIO(), "w") as archive:
            archive.writestr(AMBIENT + "capture_metadata.json", '{"ambient_test":{}}')
            name = AMBIENT + "ambient_test.log"
            archive.writestr(name, FIRST)
            archive.writestr("__MACOSX/" + name, FIRST)
            archive.writestr("road/attacks/attack.log", FIRST)
            self.assertEqual(ambient_logs(archive), [name])
            archive.writestr(AMBIENT + "unexpected.log", FIRST)
            with self.assertRaises(ValueError):
                ambient_logs(archive)
