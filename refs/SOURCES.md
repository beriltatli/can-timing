# Reference copies

- [Davis et al., Real-Time Systems, 2007](https://cpen432.github.io/resources/P2-davis-etal.pdf), DOI 10.1007/s11241-007-9012-7. Figure 3 illustrates interference carried into the next period.
- [Verma et al., ROAD](https://arxiv.org/pdf/2012.14600). Table 5 lists ambient captures. Sections 4.2 and 6.2 describe anonymization, padding and timestamp accuracy.
- [Robert Bosch GmbH, CAN Specification 2.0](https://www.tekeye.uk/downloads/can2spec.pdf). See Arbitration and Frame Coding.

Verify from the project root with `shasum -a 256 -c refs/SHA256SUMS`.

## Synthetic CAN FD experiments

- [Linux CAN frame length definitions](https://codebrowser.dev/linux/linux/include/linux/can/length.h.html) give standard and extended header widths, maximum dynamic stuffing, the two ISO CRC field lengths with fixed stuffing, footer and intermission.
- [CAN in Automation, CAN Newsletter, December 2020, p. 20](https://www.can-cia.org/fileadmin/cia/documents/publications/cnlm/december_2020/20-4_cnlm.pdf#page=20) describes rate switching, payload length mapping and CRC selection.

The model budgets full nominal and data bit times across the two switch boundaries. It allocates the dynamic stuffing allowance to the slow prefix first. Payload patterns and controller-specific sample points are not simulated. The full lost-frame cost and 31 nominal recovery bits are a synthetic stress assumption inspired by Davis et al. §3.5, Eq. (18).
