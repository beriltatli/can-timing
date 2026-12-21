"""Read the published ROAD ambient logs without interpreting vehicle priorities."""

import hashlib
import json
import re
from pathlib import Path
from typing import Iterable, Iterator, NamedTuple
from zipfile import ZipFile

ARCHIVE = Path("data/road.zip")
SOURCE = "https://zenodo.org/records/10462796"
MD5 = "cab184cfc2fe12c0834bc46188c0f330"
AMBIENT = "road/ambient/"

# refs/02_verma_road_dataset.pdf §§4.2, 6.2. IDs are aliases, including
# FFF filler. Eight published bytes may include padding added by ROAD.
RECORD = re.compile(
    rb"\(([0-9]+)\.([0-9]{6})\) can0 ([0-9A-Fa-f]{3})#([0-9A-Fa-f]{16})"
)


class Frame(NamedTuple):
    timestamp_ns: int
    can_id: int
    payload: bytes


def frames(lines: Iterable[bytes], capture: str) -> Iterator[Frame]:
    for number, line in enumerate(lines, 1):
        match = RECORD.fullmatch(line.removesuffix(b"\n").removesuffix(b"\r"))
        if not match:
            raise ValueError(f"{capture}:{number}: invalid ROAD record {line[:100]!r}")
        seconds, micros, can_id, payload = match.groups()
        yield Frame(int(seconds) * 1_000_000_000 + int(micros) * 1000,
                    int(can_id, 16), bytes.fromhex(payload.decode("ascii")))


def ambient_logs(archive: ZipFile) -> list[str]:
    metadata = json.loads(archive.read(AMBIENT + "capture_metadata.json"))
    expected = sorted(AMBIENT + name + ".log" for name in metadata)
    logs = sorted(name for name in archive.namelist()
                  if name.startswith(AMBIENT) and name.endswith(".log"))
    if not logs or logs != expected:
        raise ValueError("Ambient logs disagree with the capture metadata")
    return logs


def verify(path: Path) -> str:
    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "md5").hexdigest()
    if digest != MD5:
        raise ValueError(f"{path}: MD5 {digest}, expected {MD5}")
    return digest


def main() -> None:
    digest = verify(ARCHIVE)
    ARCHIVE.with_name("MANIFEST.txt").write_text(
        f"Bridges et al., ROAD, ORNL, CC BY 4.0\n{SOURCE}\n"
        f"{SOURCE}/files/road.zip\nZenodo MD5 {MD5}\nLocal MD5  {digest}\n"
    )
    counts = {}
    with ZipFile(ARCHIVE) as archive:
        for name in ambient_logs(archive):
            with archive.open(name) as stream:
                count = sum(1 for _ in frames(stream, name))
            if not count:
                raise ValueError(f"{name}: empty capture")
            counts[Path(name).name] = count
            print(Path(name).name, count, flush=True)
    print("Total", sum(counts.values()))
    result = {"archive_md5": digest, "ambient_records_including_filler": counts}
    output = Path("results/ambient_counts.json")
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
