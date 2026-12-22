const fdDefaults = {
  nominal: 500000,
  dataRate: 2000000,
  width: 11,
  length: 64,
  target: 1,
  faults: 2,
};
let setup = { ...fdDefaults };
function fdHelp() {
  modal(
    'CAN FD assumptions',
    `
 <h3>Fictional workload</h3><p>Pulse, Vector and Status release together with zero jitter, in that priority order. We include releases before ${ms(data.fd.window_ns, 0)} ms and drain the remaining queue. All frames use the selected identifier width. Only Vector changes payload.</p>
 <h3>Frame budget</h3><p>ISO CAN FD field lengths, conservative dynamic stuffing, fixed CRC stuffing and intermission. The two switch boundaries are budgeted as one nominal and one data bit. With switching off, all bits use the nominal rate.</p>
 <h3>Fault injection</h3><p>Failures affect successive attempts of the first selected instance. Each consumes a full frame plus ${data.fd.recovery_bits} nominal recovery bits. The retry keeps its priority and deadline. This stress assumption adapts Davis et al. §3.5. It does not simulate electrical errors, error counters or bus-off.</p>
 <h3>Scope</h3><p>Offline timing experiment only. The displayed peaks are observations in one finite schedule. No ROAD data or hardware is used.</p>`,
  );
}
function fd() {
  const d = data.fd;
  const rates = (values) =>
    Object.fromEntries(
      values.map((n) => [
        n,
        n === 0 ? 'BRS off' : n < 1e6 ? n / 1000 + ' kbit/s' : n / 1e6 + ' Mbit/s',
      ]),
    );
  const field = (key, label, options) =>
    `<div><span>${label}</span>${choices('fd-' + key, label, options, setup[key])}</div>`;
  $('#main').innerHTML =
    title(
      'CAN FD & fault injection',
      `<button id="fd-reset">${icon('reset')}Reset</button>` + exportButton(),
    ) +
    `
 <div class="fd-config panel pad mini">
 <section><h2>Frame settings</h2>
 <div class="fd-fields">
 ${field('nominal', 'Nominal rate', rates(d.nominal_rates))}
 ${field('dataRate', 'Data rate', rates(d.data_rates))}
 ${field('width', 'Identifier', { 11: '11 bit', 29: '29 bit' })}
 ${field('length', 'Vector payload', Object.fromEntries(d.lengths.map((n) => [n, n + ' B'])))}
 </div><p class="hint" id="fd-frame"></p></section>
 <section><h2>Fault injection</h2><div class="fd-fields">
 ${field('target', 'Target stream', Object.fromEntries(d.streams.map((m, i) => [i, m.name])))}
 <div><span>Failed attempts</span><div class="fault-buttons" role="group" aria-label="Failed attempts">${[0, 1, 2, 3].map((n) => `<button data-fault="${n}">${n}</button>`).join('')}</div></div></div>
 <p class="hint">First instance only · Recovery and re-arbitration after each failure</p></section></div>
 <div id="fd-output" aria-live="polite"></div>
 <footer>Fictional streams · Zero jitter · ${ms(d.window_ns, 0)} ms release window, followed by queue drain. Conservative stuffed frame times include intermission. <button class="flat" id="fd-method">View assumptions ${icon('info')}</button></footer>`;
  $('.fd-config').onchange = (e) => {
    setup[e.target.id.slice(3)] = Number(e.target.value);
    fdUpdate();
  };
  $('.fault-buttons').onclick = (e) => {
    if (e.target.matches('button')) {
      setup.faults = Number(e.target.dataset.fault);
      fdUpdate();
    }
  };
  $('#fd-reset').onclick = () => {
    setup = { ...fdDefaults };
    fd();
  };
  $('#fd-method').onclick = fdHelp;
  fdUpdate();
}
function fdUpdate() {
  stop();
  const d = data.fd,
    { nominal, dataRate, width, length, target, faults } = setup;
  const c = d.cases[[nominal, dataRate, width, length].join('-')];
  const names = d.streams.map((m) => m.name),
    v = c.costs[1];
  document
    .querySelectorAll('[data-fault]')
    .forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.fault) === faults));
  const us = (n) => fmt(n / 1000, 3).replace(/\.?0+$/, '') + ' µs';
  $('#fd-frame').textContent =
    `Vector · DLC ${v.dlc} · CRC-${v.crc_bits} · ${us(v.nominal_ns)} nominal + ${us(v.data_ns)} ${dataRate ? 'data' : 'at nominal rate'}`;
  const decode = (trace) =>
    trace.map(([i, release, attempt, start, end, failed]) => {
      const stream = d.streams[i],
        due = release + stream.deadline_ns;
      return {
        i,
        name: stream.name,
        instance: 1 + release / stream.period_ns,
        release,
        attempt,
        start,
        end,
        due,
        recovery: failed ? c.recovery_ns : 0,
        outcome: failed ? 'Failed' : end > due ? 'Late' : 'Met',
      };
    });
  const clean = decode(c.runs.clean),
    actual = decode(c.runs[faults ? target + '-' + faults : 'clean']);
  const completed = actual.filter((x) => !x.recovery);
  const first = (run) => run.find((x) => x.i === target && !x.release && !x.recovery).end;
  const delay = first(actual) - first(clean);
  const lost = faults * (c.costs[target].nominal_ns + c.costs[target].data_ns + c.recovery_ns);
  const misses = completed.filter((x) => x.outcome === 'Late').length;
  const peak = (run, i) => Math.max(...run.filter((x) => x.i === i).map((x) => x.end - x.release));
  // Compare the same first instance under identical injected faults.
  const options = d.data_rates.map((bps) => {
    const variant = d.cases[[nominal, bps, width, length].join('-')];
    const run = decode(variant.runs[faults ? target + '-' + faults : 'clean']);
    return { bps, response: first(run), misses: run.filter((x) => x.outcome === 'Late').length };
  });
  const due = d.streams[target].deadline_ns;
  const cap = Math.max(due, ...options.map((o) => o.response));
  const compareRates = `<section class="panel pad mini rate-comparison">
  <div class="row"><h2>Data rate comparison</h2><small>${names[target]} · First response vs ${ms(due)} ms deadline</small></div>
  <div class="variants">${options
    .map(
      (o) => `<button data-bps="${o.bps}" aria-pressed="${dataRate === o.bps}">
    <span>${o.bps ? o.bps / 1e6 + ' Mbit/s' : 'BRS off'}${dataRate === o.bps ? icon('check') : ''}</span>
    <strong>${ms(o.response, 4)} <small>ms</small></strong>
    <span class="meter" style="--fraction:${(100 * o.response) / cap}%;--limit:${(100 * due) / cap}%;--color:var(--${o.response > due ? 'bad' : 'accent'})"></span>
    <small>${o.misses === 0 ? 'All on time' : o.misses + ' late across all streams'}</small>
   </button>`,
    )
    .join('')}</div></section>`;
  const end = Math.max(d.window_ns, actual.at(-1).end, clean.at(-1).end);
  const duration = Math.ceil(end / 500000) * 500000;
  const px = (t) => 108 + (950 * t) / duration;
  function lane(run, y, label) {
    return (
      `<text x="5" y="${y + 23}">${label}</text><rect x="108" width="950" height="37" y="${y}" rx="3" fill="#24272a"/>` +
      run
        .map((x, i) => {
          const w = px(x.end) - px(x.start),
            color = x.recovery
              ? 'url(#fdHatch)'
              : x.outcome === 'Late'
                ? 'var(--bad)'
                : 'var(--accent)';
          return `<g data-which="${y === 32 ? 'clean' : 'actual'}" data-event="${i}">
   <rect x="${px(x.start)}" width="${Math.max(1, w - 1)}" y="${y}" height="37" rx="2" fill="${color}"><title>${x.name} #${x.instance} · ${x.outcome} · ${us(x.end - x.start)}</title></rect>
   ${w > 17 ? `<text x="${px(x.start) + w / 2}" y="${y + 23}" text-anchor="middle" class="fd-text">${w > 70 ? x.name : x.name[0]}${x.attempt > 1 && w > 48 ? ' ↻' : ''}</text>` : ''}
   ${x.recovery ? `<rect x="${px(x.end)}" y="${y}" width="${px(x.end + x.recovery) - px(x.end)}" height="37" fill="#efbb69"/>` : ''}
   </g>`;
        })
        .join('')
    );
  }
  $('#fd-output').innerHTML = `<div class="stats">
 ${stat('replay', 'Vector frame', us(v.nominal_ns + v.data_ns).split(' ')[0], 'µs')}
 ${stat('time', names[target] + ' · first response', ms(first(actual), 4), 'ms')}
 ${stat('margin', 'Added delay', ms(delay, 4), 'ms', delay ? 'neg' : '')}
 ${stat('warn', 'Deadline misses', misses, '/ ' + completed.length, misses ? 'neg' : '')}</div>
 <section class="panel pad mini fd-timeline"><div class="row"><h2>Transmission timeline</h2><small>Time from release · ms</small></div>
 <div class="legend"><span class="key"><i class="dot"></i>On time</span><span class="key"><i class="dot red"></i>Late</span><span class="key"><i class="dot striped"></i>Failed</span><span class="key"><i class="dot recover"></i>Recovery</span></div>
 <div class="scroll"><svg viewBox="0 0 1080 164" role="img" aria-label="Clean and selected transmissions">
 <defs><pattern id="fdHatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(40)"><rect width="7" height="7" fill="#da7977"/><rect width="3" height="7" fill="#ffaaa0"/></pattern></defs>
 ${Array.from({ length: 9 }, (_, i) => `<line x1="${px((duration * i) / 8)}" x2="${px((duration * i) / 8)}" y1="21" y2="140" stroke="#393d42"/><text x="${px((duration * i) / 8)}" y="157" text-anchor="middle">${Number(((duration * i) / 8e6).toFixed(4))}</text>`).join('')}
 ${lane(clean, 32, 'Clean')}${lane(actual, 93, faults ? 'With faults' : 'No faults')}
 <path id="fd-cursor" pointer-events="none" stroke="var(--ink)" stroke-width="1.3"/>
 <path d="M${px(d.streams[target].deadline_ns)} 20v119" stroke="white" stroke-dasharray="3 3" pointer-events="none"/>
 <text x="${px(d.streams[target].deadline_ns)}" y="13" text-anchor="middle">${names[target]} due</text>
 </svg></div>
 <div class="row fd-detail"><p id="fd-event"></p><div class="actions"><button id="play" class="primary">${icon('play')}Play</button><button id="fd-prev" aria-label="Previous attempt">${icon('left')}</button><button id="fd-next" aria-label="Next attempt">${icon('right')}</button></div></div>
 <p class="hint">${faults ? `Failed transmissions and recovery occupy ${us(lost)}. ${names[target]} waits an additional ${us(delay - lost)} behind higher priorities.` : 'No failures injected. Both schedules match.'}</p>
 </section>
 ${compareRates}
 <section class="panel"><div class="row table-top"><h2>Response by stream</h2><small>Observed peaks · ms</small></div>
 <div class="scroll"><table><thead><tr><th>Priority order</th><th>Payload</th><th>Period</th><th>Deadline</th><th>Clean</th><th>Selected</th><th>Misses</th></tr></thead>
 <tbody>${d.streams.map((m, i) => `<tr><td>${i + 1} · ${m.name}</td><td>${c.costs[i].payload} B</td><td>${ms(m.period_ns)}</td><td>${ms(m.deadline_ns)}</td><td>${ms(peak(clean, i), 4)}</td><td class="${peak(completed, i) > m.deadline_ns ? 'neg' : ''}">${ms(peak(completed, i), 4)}</td><td>${completed.filter((x) => x.i === i && x.outcome === 'Late').length}</td></tr>`).join('')}</tbody></table></div></section>`;
  let selected, which;
  function inspect(key, i) {
    which = key;
    selected = i;
    const run = key === 'actual' ? actual : clean,
      x = run[i];
    document
      .querySelectorAll('[data-which]')
      .forEach((g) =>
        g.classList.toggle('selected', g.dataset.which === which && Number(g.dataset.event) === i),
      );
    $('#fd-cursor').setAttribute('d', 'M' + px(x.end) + ' 20v119');
    $('#fd-event').textContent =
      `${key === 'actual' ? 'Selected' : 'Clean'} · ${x.name} #${x.instance} · Attempt ${x.attempt} · ${us(x.start)} – ${us(x.end)} · ${x.outcome}${x.recovery ? ' + ' + us(x.recovery) + ' recovery' : ''}`;
    $('#fd-prev').disabled = i === 0;
    $('#fd-next').disabled = i === run.length - 1;
    const el = $('.fd-timeline .scroll'),
      rect = $('.fd-timeline .selected').getBoundingClientRect();
    el.scrollLeft +=
      rect.left - el.getBoundingClientRect().left + (rect.width - el.clientWidth) / 2;
  }
  $('.fd-timeline svg').onclick = (e) => {
    const g = e.target.closest('[data-which]');
    if (g) {
      stop();
      inspect(g.dataset.which, Number(g.dataset.event));
    }
  };
  $('#fd-prev').onclick = () => {
    stop();
    inspect(which, selected - 1);
  };
  $('#fd-next').onclick = () => {
    stop();
    inspect(which, selected + 1);
  };
  let started = false;
  $('#play').onclick = () => {
    if (timer) return stop();
    if (!started || selected === actual.length - 1 || which === 'clean') inspect('actual', 0);
    started = true;
    $('#play').innerHTML = icon('pause') + 'Pause';
    timer = setInterval(() => {
      inspect('actual', selected + 1);
      if (selected === actual.length - 1) stop();
    }, 850);
  };
  document.querySelectorAll('[data-bps]').forEach(
    (b) =>
      (b.onclick = () => {
        setup.dataRate = Number(b.dataset.bps);
        $('#fd-dataRate').value = setup.dataRate;
        fdUpdate();
        document.querySelector('[data-bps][aria-pressed=true]').focus({ preventScroll: true });
      }),
  );
  inspect(
    'actual',
    actual.findIndex((x) => x.i === target && !x.recovery),
  );
  $('#export').onclick = () =>
    download(
      'fd',
      [clean, actual].flatMap((run, k) =>
        run.map((x) => ({
          schedule: k ? 'selected' : 'clean',
          nominal_bps: nominal,
          data_bps: dataRate || nominal,
          brs: Boolean(dataRate),
          id_bits: width,
          stream: x.name,
          payload_bytes: c.costs[x.i].payload,
          instance: x.instance,
          attempt: x.attempt,
          release_ns: x.release,
          start_ns: x.start,
          finish_ns: x.end,
          recovery_ns: x.recovery,
          deadline_ns: x.due,
          outcome: x.outcome,
        })),
      ),
    );
}
