"""Classical CAN timing. Input order is arbitration order, highest priority first.

Times are integer nanoseconds. Equation numbers refer to
refs/01_davis_2007_can_refuted_revisited_revised.pdf.
"""

from dataclasses import dataclass
from fractions import Fraction


def frame_bits(dlc: int, extended: bool = False) -> int:
    if type(dlc) is not int or not 0 <= dlc <= 8:
        raise ValueError("Classical CAN requires 0..8 data bytes")
    # Eq. (1), refs/03_bosch_can_2_0_spec.pdf, Frame Coding and Intermission.
    # The inserted bit can start the next run. The fixed tail includes 3 idle bits.
    stuffable = (54 if extended else 34) + 8 * dlc
    return stuffable + (stuffable - 1) // 4 + 13


@dataclass(frozen=True)
class Message:
    name: str
    period: int
    deadline: int
    dlc: int
    jitter: int = 0
    extended: bool = False

    def __post_init__(self):
        if any(type(t) is not int for t in (self.period, self.deadline, self.jitter)):
            raise TypeError("Use integer nanoseconds")
        if min(self.period, self.deadline) <= 0 or self.jitter < 0:
            raise ValueError("Invalid period, deadline or jitter")
        frame_bits(self.dlc, self.extended)


def ceil_div(n, d):
    return (n + d - 1) // d


def iterations(seed, base, traffic, offset):
    history = [seed]
    while True:
        demand = sum(ceil_div(history[-1] + m.jitter + offset, m.period) * tx
                     for m, tx in traffic)
        history.append(base + demand)
        if history[-1] == history[-2]:
            return history


class Bus:
    def __init__(self, messages, rate, *, allow_extended=False):
        if type(rate) is not int or rate <= 0 or 1_000_000_000 % rate:
            raise ValueError("Bit time must be a positive integer number of ns")
        self.bit = 1_000_000_000 // rate
        self.traffic = tuple((m, self.bit * frame_bits(m.dlc, m.extended)) for m in messages)
        self._loads = [Fraction()]
        for m, tx in self.traffic:
            self._loads.append(self._loads[-1] + Fraction(tx, m.period))
        self.maximum = self.bit * frame_bits(8, allow_extended or any(m.extended for m, _ in self.traffic))

    def blocking(self, index):
        # Eq. (5). Only one lower-priority frame can be in progress.
        return max((tx for _, tx in self.traffic[index+1:]), default=0)

    def utilization(self, count):
        # Eq. (9). Keep the convergence check exact even close to saturation.
        return self._loads[count]

    def _queue(self, index, base, seed):
        # Eqs. (7), (11), (15)–(17). Count arrivals at arbitration.
        if self.utilization(index) >= 1:
            raise ValueError("Higher-priority traffic saturates the bus")
        return iterations(seed, base, self.traffic[:index], self.bit)

    def original(self, index):
        m, tx = self.traffic[index]
        blocking = self.blocking(index)
        return m.jitter + self._queue(index, blocking, blocking)[-1] + tx  # (4), (7)

    def exact(self, index):
        m, tx = self.traffic[index]
        blocking = self.blocking(index)
        traffic = self.traffic[:index+1]
        load = self.utilization(index+1)
        if load > 1 or (load == 1 and (blocking or any(k.jitter for k, _ in traffic))):
            raise ValueError("No finite busy period at this priority")
        # Eq. (8). A zero seed would admit an empty busy period for the lowest priority.
        busy = iterations(tx, blocking, traffic, 0)
        count = ceil_div(busy[-1] + m.jitter, m.period)  # (10)
        queues, responses = [], []
        for q in range(count):
            seed = queues[-1][-1] + tx if q else blocking
            queue = self._queue(index, blocking + q * tx, seed)  # (11)
            queues.append(queue)
            responses.append(m.jitter + queue[-1] - q * m.period + tx)  # (12)
        worst = max(responses)  # (13)
        return dict(blocking_ns=blocking, busy_ns=busy, instances=count,
                    queue_ns=queues, responses_ns=responses, exact_ns=worst,
                    buffer_slots=ceil_div(worst, m.period))  # (14)

    def sufficient(self, index):
        m, tx = self.traffic[index]
        if m.deadline > m.period:
            raise ValueError("Sufficient tests require D <= T")
        # A failed sufficient test is inconclusive. Eq. (15) assumes prior
        # instances passed, so combine it with the first-instance check.
        def bound(base):
            return m.jitter + self._queue(index, base, base)[-1] + tx

        return {"eq7_and_15": max(self.original(index), bound(tx)) <= m.deadline,
                "eq16": bound(max(self.blocking(index), tx)) <= m.deadline,
                "eq17": bound(self.maximum) <= m.deadline}
