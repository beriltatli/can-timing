"""Offline ISO CAN FD timing experiments. No CAN interface or packet I/O."""

from dataclasses import dataclass, asdict
from heapq import heappop, heappush

LENGTHS = (*range(9), 12, 16, 20, 24, 32, 48, 64)
NOMINAL = (500_000, 1_000_000)
DATA = (0, 2_000_000, 4_000_000, 5_000_000, 8_000_000)
WINDOW_NS = 4_000_000
# refs/01_davis_2007_can_refuted_revisited_revised.pdf §3.5, Eq. (18).
# Reuse the classical recovery allowance as a synthetic FD stress assumption.
RECOVERY_BITS = 31


@dataclass(frozen=True)
class FrameCost:
    payload: int
    dlc: int
    crc_bits: int
    nominal_bits: int
    data_bits: int
    nominal_ns: int
    data_ns: int

    @property
    def duration_ns(self):
        return self.nominal_ns + self.data_ns


def frame_cost(payload, nominal, data_rate, identifier_bits=11):
    """Budget a legal wire payload. Zero data rate means BRS disabled."""
    if type(payload) is not int or payload not in LENGTHS:
        raise ValueError("Choose a representable FD payload length")
    if identifier_bits not in (11, 29):
        raise ValueError("Use an 11-bit or 29-bit identifier")
    for rate in (nominal, data_rate or nominal):
        if type(rate) is not int or rate <= 0 or 1_000_000_000 % rate:
            raise ValueError("Rates must yield integral nanosecond bit times")
    if type(data_rate) is not int or (data_rate and data_rate < nominal):
        raise ValueError("Data phase must be at least as fast as arbitration")

    # refs/SOURCES.md, Linux include/linux/can/length.h lines 55–96, 111–151,
    # 154–206. Charge the split BRS and CRC delimiter as one nominal and
    # one data bit. Allocate prefix stuffing first at the slower rate.
    prefix = 17 if identifier_bits == 11 else 36
    data = 5 + 8*payload  # ESI, DLC, payload
    stuff = (prefix + data - 1)//4
    slow_stuff = (prefix-1)//4
    slow = prefix + slow_stuff + 9 + 3  # ACK, EOF, intermission
    crc = 17 if payload <= 16 else 21
    fast = data + stuff - slow_stuff + (28 if crc == 17 else 33)
    return FrameCost(payload, LENGTHS.index(payload), crc, slow, fast,
                     slow*(1_000_000_000//nominal), fast*(1_000_000_000//(data_rate or nominal)))


@dataclass(frozen=True)
class Stream:
    name: str
    payload: int
    period_ns: int
    deadline_ns: int


def workload(payload):
    # Synthetic, synchronous releases. Tuple order is arbitration priority.
    return (Stream("Pulse", 8, 1_000_000, 700_000),
            Stream("Vector", payload, 2_000_000, 1_200_000),
            Stream("Status", 16, 4_000_000, 2_000_000))


def simulate_fd(streams, durations, recovery_ns, target, failures):
    """Drain all jobs released in [0, WINDOW_NS), including overdue retries."""
    if not 0 <= target < len(streams) or type(failures) is not int or failures < 0:
        raise ValueError("Invalid fault plan")
    if len(durations) != len(streams) or min(durations) <= 0 or recovery_ns < 0:
        raise ValueError("Invalid timing budget")
    arrivals = sorted((release, rank) for rank, m in enumerate(streams)
                      for release in range(0, WINDOW_NS, m.period_ns))
    waiting, trace = [], []
    now = cursor = 0
    while cursor < len(arrivals) or waiting:
        if not waiting:
            now = max(now, arrivals[cursor][0])
        while cursor < len(arrivals) and arrivals[cursor][0] <= now:
            release, rank = arrivals[cursor]
            heappush(waiting, (rank, release, 1))
            cursor += 1
        rank, release, attempt = heappop(waiting)
        failed = rank == target and release == 0 and attempt <= failures
        finish = now + durations[rank]
        trace.append([rank, release, attempt, now, finish, int(failed)])
        now = finish
        if failed:
            # Charge a full lost attempt and recovery. A retry must compete
            # with any higher priority arrivals, retaining its original due time.
            now += recovery_ns
            heappush(waiting, (rank, release, attempt+1))
    return trace


def scenarios():
    cases = {}
    for nominal in NOMINAL:
        recovery = RECOVERY_BITS*(1_000_000_000//nominal)
        for data_rate in DATA:
            for width in (11, 29):
                for length in LENGTHS:
                    streams = workload(length)
                    costs = [frame_cost(m.payload, nominal, data_rate, width) for m in streams]
                    durations = [c.duration_ns for c in costs]
                    runs = {"clean": simulate_fd(streams, durations, recovery, 0, 0)}
                    for target in range(len(streams)):
                        for failures in range(1, 4):
                            runs[f"{target}-{failures}"] = simulate_fd(
                                streams, durations, recovery, target, failures)
                    cases[f"{nominal}-{data_rate}-{width}-{length}"] = dict(
                        costs=[asdict(c) for c in costs], runs=runs, recovery_ns=recovery)
    return dict(window_ns=WINDOW_NS, recovery_bits=RECOVERY_BITS, lengths=list(LENGTHS),
                nominal_rates=list(NOMINAL), data_rates=list(DATA),
                streams=[asdict(m) for m in workload(64)],
                columns=["rank", "released_ns", "attempt", "start_ns", "finish_ns", "failed"],
                cases=cases)
