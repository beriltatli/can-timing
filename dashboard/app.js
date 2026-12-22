'use strict';
const data = JSON.parse(document.querySelector('#payload').textContent);
const $ = (s) => document.querySelector(s);
const messages = data.message_set.messages;
const views = {
  overview: 'Overview',
  fd: 'CAN FD',
  lab: 'Priority lab',
  replay: 'Bus replay',
  tests: 'Validation',
};
const paths = {
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  moon: 'M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z',
  rotate: 'M7 7l-4 4 4 4M3 11c1-7 20-6 18 2-1 4-7 5-12 4',
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  check: 'M4 12l5 5L20 6',

  fd: 'M2 6h7l4 6-4 6H2l4-6zM14 6l5 6-5 6',
  overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  lab: 'M3 6h9m4 0h5M3 18h3m4 0h11M14 4v4M8 16v4M3 12h13m4 0h1M18 10v4',
  replay: 'M2 12h5V5h6v14h5v-7h4',
  tests: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
  db: 'M4 5a8 3 0 1 0 16 0 8 3 0 1 0-16 0M4 5v14a8 3 0 0 0 16 0V5M4 12a8 3 0 0 0 16 0',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7.5v.5',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  export: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  message: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  warn: 'M12 3L2 20h20zM12 9v4m0 3v.3',
  margin: 'M4 4v16m16-16v16M4 12h16m-12-4-4 4 4 4m8-8 4 4-4 4',
  close: 'M5 5l14 14M19 5L5 19',
  up: 'M12 20V4M5 11l7-7 7 7',
  desc: 'M12 4v16M5 13l7 7 7-7',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  play: 'M7 4l12 8-12 8z',
  pause: 'M7 5v14M17 5v14',
  reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
};
const icon = (key) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
const fmt = (n, d = 2) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const ms = (n, d = 2) => fmt(n / 1e6, d);
const sign = (n) => (n < 0 ? '−' : n > 0 ? '+' : '');
const signed = (n) => sign(n) + ms(Math.abs(n));
const full = (n) => fmt(n, 0) + ' ns';
const late = (r) => r.slack < 0;
const tip = $('#tip'),
  dialog = $('dialog');
let view,
  rate = 500000,
  jitter = 'zero',
  metric = 'time',
  order = 'slack',
  dir = 1,
  query = '',
  filter = 'all',
  page = 0;
let runId = 0,
  step = 0,
  timer = null,
  loadIndex = -1,
  rows = [],
  visible = [],
  redraw = null;
const scenario = () => data.road.find((s) => s.rate === rate && s.jitter === jitter);
const choices = (id, label, options, current, prefix = '') =>
  `<label class="control">${prefix}<select id="${id}" aria-label="${label}">${Object.entries(
    options,
  )
    .map(
      ([k, v]) => `<option value="${k}" ${String(current) === k ? 'selected' : ''}>${v}</option>`,
    )
    .join('')}</select>${icon('down')}</label>`;
const rateSelect = () =>
  choices(
    'rate',
    'Bit rate',
    { 500000: '500 kbit/s', 1000000: '1 Mbit/s' },
    rate,
    '<span>Bit rate</span>',
  );
const exportButton = () =>
  `<button class="primary" id="export" aria-label="Export CSV">${icon('export')}<span>Export CSV</span></button>`;
const title = (name, actions = '') =>
  `<div class="row title"><h1>${name}</h1><div class="tools">${actions}</div></div>`;
const stat = (key, label, value, unit = '', extra = '') =>
  `<section><span>${icon(key)}${label}</span><strong class="big ${extra}">${value}<small>${unit}</small></strong></section>`;
const pair = (key, value) => `<div class="row"><span>${key}</span><b>${value}</b></div>`;
const legend = (a, b) =>
  `<div class="legend"><span class="key"><i class="dot"></i>${a}</span><span class="key"><i class="dot red"></i>${b}</span></div>`;
function modal(name, content) {
  dialog.innerHTML = `<div class="row"><h2 id="dialogTitle">${name}</h2><button class="flat" aria-label="Close">${icon('close')}</button></div>${content}`;
  dialog.querySelector('button').onclick = () => dialog.close();
  tip.hidden = true;
  dialog.showModal();
}
dialog.onclick = (e) => {
  const r = dialog.getBoundingClientRect();
  if (
    e.target === dialog &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    dialog.close();
};
$('#help').innerHTML = icon('info');
const showOverviewHelp = () =>
  modal(
    'About this analysis',
    `
 <h3>ROAD ambient captures</h3><p>Reconstruction from ${Object.keys(data.message_set.captures).length} attack-free recordings in the ORNL ROAD dataset. Numbers model a workload, not the source vehicle’s timing guarantees.</p>
 <h3>Timing assumptions</h3><p>Standard CAN, padded eight-byte payloads and worst-case bit stuffing. Intermission counts toward completion. Aliases in ascending order give synthetic priorities. Deadlines equal modeled intervals. FFF filler is excluded.</p>
 <h3>Jitter and rate</h3><p>The spread setting uses the difference between the 95th and 5th percentiles of arrival gaps. It is a stress test. Neither release jitter nor the physical bus rate can be read reliably from the log.</p>
 <h3>Evidence</h3><p>Bounds follow Davis et al. (2007). The independent simulator measures both event and enqueue latency. ROAD data by Bridges et al., ORNL, CC BY 4.0. Zenodo record 10462796. All calculations are stored locally.</p>`,
  );
function comparison(r) {
  const solution = data.priority.find((p) => p.rate === rate && p.jitter === jitter);
  if (!solution.feasible)
    return (
      '<p class="hint">No feasible order for spread jitter. ' +
      solution.impossible_alone.map((k) => '0x' + k).join(' and ') +
      ' miss even on an otherwise idle bus.</p>'
    );
  const revised = solution.responses_ns[r.alias];
  const cap = Math.max(r.deadline_ns, r.corrected_ns, revised);
  const line = (label, t) => `<div class="meter-caption">${label}<b>${ms(t, 3)} ms</b></div>
 <div class="meter" style="--fraction:${(100 * t) / cap}%;--limit:${(r.deadline_ns * 100) / cap}%;--color:var(--${t > r.deadline_ns ? 'bad' : 'accent'})"></div>`;
  return `<section class="compare-detail"><h3>Corrected response vs deadline</h3>${line('Alias order · #' + r.priority, r.corrected_ns)}${line('Audsley · #' + (solution.order.indexOf(r.alias) + 1), revised)}<small>Vertical mark · ${ms(r.deadline_ns, 3)} ms deadline</small></section>`;
}
function details(r) {
  const m = messages[r.priority - 1];
  modal(
    'CAN ID 0x' + r.alias,
    `<p class="hint">${rate / 1000} kbit/s · ${jitter === 'zero' ? 'Zero jitter' : 'Spread jitter'} · Priority ${r.priority}</p>
 <h3 class="${late(r) ? 'neg' : 'pos'}">${late(r) ? 'Missed by' : 'Met with'} ${ms(Math.abs(r.slack), 3)} ms ${late(r) ? '' : 'to spare'}</h3>
 ${comparison(r)}
 <details open><summary>Exact timings</summary>${pair('Deadline', full(r.deadline_ns))}${pair('Simulated from event', full(r.simulated_ns))}${pair('Simulated from enqueue', full(r.queued_ns))}
 ${pair('Corrected bound', full(r.corrected_ns))}${pair('Original prediction', full(r.original_ns))}${pair('Bound − simulation', full(r.gap_ns))}
 </details><h3>Inference evidence</h3>${pair('Modeled stream', m.kind)}${pair('Records', fmt(m.records, 0))}${pair('Minimum gap', ms(m.min_ns, 3) + ' ms')}${pair('Median gap', ms(m.median_ns, 3) + ' ms')}${pair('P05 – P95', ms(m.p05_ns, 3) + ' – ' + ms(m.p95_ns, 3) + ' ms')}${pair('Release jitter setting', ms(m.jitter_ns[jitter], 3) + ' ms')}
 <p class="hint">${m.mixed_evidence ? 'Mixed timing evidence. ' : ''}The deadline uses the ${m.kind === 'periodic' ? 'median' : 'shortest usable'} arrival gap. The log contains no measured deadline.</p>`,
  );
}
/* VEHICLE */
let highlighted = null;
function mark(index) {
  if (highlighted !== null) {
    document
      .querySelectorAll('#plot [data-i="' + highlighted + '"], tr[data-id="' + highlighted + '"]')
      .forEach((el) => el.classList.remove('focused'));
  }
  highlighted = index;
  if (index !== null) {
    document
      .querySelectorAll('#plot [data-i="' + index + '"], tr[data-id="' + index + '"]')
      .forEach((el) => el.classList.add('focused'));
  }
}
function overview() {
  const s = scenario();
  rows = s.messages.map((m, i) => ({
    ...m,
    priority: i + 1,
    slack: m.deadline_ns - m.corrected_ns,
    ratio: m.corrected_ns / m.deadline_ns,
  }));
  const misses = rows.filter(late).length,
    worst = Math.min(...rows.map((r) => r.slack));
  const peak = Math.max(...rows.map((r) => r.corrected_ns));
  const critical = rows.find((r) => r.slack === worst);
  const repair = data.priority.find((p) => p.rate === rate && p.jitter === jitter);
  $('#main').innerHTML = `
  <section class="overview-head">
    <div class="context">
      <div class="source-note">${icon('db')} ROAD ambient <i></i> ${Object.keys(data.message_set.captures).length} captures <i></i> Classical CAN</div>
      <h1>Timing overview</h1>
      <p><button class="flat" id="misses">${misses} of ${rows.length} messages</button> exceed their deadlines. <a id="compareOrder" href="#lab">${repair.feasible ? 'Compare priorities' : 'Explore zero jitter'} ${icon('arrow')}</a></p>
      <div class="tools">${rateSelect()}${choices('jitter', 'Jitter', { zero: 'Zero', spread: 'Spread' }, jitter, '<span>Jitter</span>')}${exportButton()}</div>
    </div>
    <div class="model">
      <canvas id="vehicle" tabindex="0" aria-label="Illustrative car. Drag or use arrow keys to rotate, Home to reset."></canvas>
      <button class="flat" id="modelReset" title="Reset car view">${icon('rotate')}<span>Drag to rotate</span></button>
    </div>
  </section>
 <div class="grid instruments">
 <section class="panel chart pad"><div class="row"><h2>Response by priority</h2>${choices('metric', 'Chart metric', { time: jitter === 'zero' ? 'Time (ms)' : 'Log ms', ratio: jitter === 'zero' ? 'Deadline (%)' : 'Log deadline %' }, metric)}</div>
 <div class="readings">
   <button id="showMisses"><span>Deadline misses</span><b>${misses}<small> / ${rows.length}</small></b></button>
   <button id="showPeak"><span>Peak response</span><b>${ms(peak)}<small> ms</small></b></button>
   <button id="showWorst"><span>Worst slack</span><b class="neg">${signed(worst)}<small> ms</small></b></button>
 </div>
 <div class="plot" id="plot" role="group" aria-label="Corrected response bounds by priority"></div>
 <div class="row chart-foot">${legend('Within deadline', 'Missed deadline')}<button class="flat" id="jumpWorst">Inspect 0x${critical.alias} ${icon('arrow')}</button></div></section>
 <section class="panel pad gauge"><div class="row"><h2>Bus utilization</h2><button id="loadHelp" class="flat" aria-label="Explain bus load">${icon('info')}</button></div>
 <div class="dial">${dial(s.utilization_percent, s.breakdown.corrected.first_miss_percent)}<div class="value"><b>${fmt(s.utilization_percent)}%</b><small>Modeled load</small></div></div>
 <div class="summary">${pair('First deadline miss', fmt(s.breakdown.corrected.first_miss_percent, jitter === 'zero' ? 2 : 4) + '%')}${pair('Limiting message', '<button class="flat" id="limiting">0x' + s.breakdown.corrected.alias + icon('right') + '</button>')}</div>
 </section></div>
 <section class="panel">
 <div class="row table-top"><div class="label"><h2>Message analysis</h2><small id="count"></small><small class="units">ms</small></div>
 <div class="filters"><label class="control">${icon('search')}<input id="search" type="search" maxlength="12" placeholder="Search CAN ID" aria-label="Search CAN ID"></label>
 ${choices('status', 'Deadline status', { all: 'All statuses', miss: 'Missed', met: 'Met' }, filter, icon('filter'))}</div></div>
 <div id="table"></div></section>
 <footer>ROAD ambient reconstruction · ${Object.keys(data.message_set.captures).length} captures · Synthetic priority order · Times in milliseconds. Select a message for exact nanosecond values.</footer>`;
  const drawModel = vehicle($('#vehicle'));
  $('#modelReset').onclick = () => $('#vehicle').ondblclick();
  $('#misses').onclick = $('#showMisses').onclick = () => {
    filter = 'miss';
    query = '';
    page = 0;
    $('#status').value = filter;
    $('#search').value = '';
    table();
    $('.table-top').scrollIntoView({ block: 'start' });
  };
  $('#compareOrder').onclick = () => {
    loadIndex = -1;
  };
  $('#showWorst').onclick = $('#jumpWorst').onclick = () => details(critical);
  $('#showPeak').onclick = () => details(rows.find((r) => r.corrected_ns === peak));
  $('#limiting').onclick = () => details(rows.find((r) => r.alias === s.breakdown.corrected.alias));
  $('#loadHelp').onclick = () =>
    modal(
      'Bus utilization',
      `<p class="hint">Modeled load is the sum of worst-case transmission time divided by period for all streams. A bus can miss deadlines even with capacity to spare.</p><h3>First sampled miss</h3>${Object.entries(
        s.breakdown,
      )
        .map(([k, v]) => pair(k, fmt(v.first_miss_percent, 6) + '%'))
        .join(
          '',
        )}<p class="hint">Periods and deadlines scale together. Jitter stays constant. These thresholds use the synthetic alias order. The simulation checks a finite number of events.</p>`,
    );
  $('#jitter').onchange = (e) => {
    jitter = e.target.value;
    page = 0;
    render();
  };
  $('#search').value = query;
  $('#search').oninput = (e) => {
    query = e.target.value;
    page = 0;
    table();
  };
  $('#status').onchange = (e) => {
    filter = e.target.value;
    page = 0;
    table();
  };
  $('#metric').onchange = (e) => {
    metric = e.target.value;
    plot();
  };
  $('#export').onclick = () =>
    download(
      'messages',
      visible.map((r) => ({
        rate_bps: rate,
        jitter,
        alias: '0x' + r.alias,
        priority: r.priority,
        deadline_ns: r.deadline_ns,
        simulated_ns: r.simulated_ns,
        corrected_ns: r.corrected_ns,
        original_ns: r.original_ns,
        slack_ns: r.slack,
        queued_ns: r.queued_ns,
        gap_ns: r.gap_ns,
      })),
    );
  redraw = () => {
    plot();
    drawModel();
  };
  plot();
  table();
}
function dial(load, limit) {
  const point = (v, r) => {
    const a = ((-120 + 2.4 * v) * Math.PI) / 180;
    return [160 + r * Math.sin(a), 146 - r * Math.cos(a)];
  };
  const segment = (from, to, r) =>
    `M${point(from, r)} A${r} ${r} 0 ${to - from > 75 ? 1 : 0} 1 ${point(to, r)}`;
  const ticks = Array.from({ length: 101 }, (_, i) => {
    const a = point(i, i % 5 ? 110 : 105),
      b = point(i, 119);
    return `<path d="M${a}L${b}" stroke="${i <= load ? 'var(--accent)' : 'var(--tick)'}" stroke-width="${i % 5 ? 1.4 : 2}"/>`;
  });
  const labels = [0, 25, 50, 75, 100].map((v) => {
    const [x, y] = point(v, 151);
    return `<text x="${x}" y="${y + (v === 50 ? 9 : 3)}" text-anchor="middle">${v}%</text>`;
  });
  return `<svg viewBox="0 -8 320 245" aria-hidden="true">
 <g fill="none" stroke-width="8" stroke-linecap="round"><path d="${segment(0, 100, 130)}" stroke="var(--track)"/><path d="${segment(0, load, 130)}" stroke="var(--accent)"/></g>
 ${ticks.join('')}${labels.join('')}
 <path d="M${point(limit, 100)}L${point(limit, 138)}" stroke="var(--bad)" stroke-width="2.7"/>
 <circle cx="${point(load, 130)[0]}" cy="${point(load, 130)[1]}" r="5" stroke="var(--accent)" stroke-width="2" fill="var(--surface)"/>
 </svg>`;
}
function plot() {
  const el = $('#plot'),
    w = el.clientWidth,
    h = el.clientHeight,
    left = metric === 'time' && jitter === 'zero' ? 32 : 54;
  const val = (r) => (metric === 'time' ? r.corrected_ns / 1e6 : r.ratio * 100);
  const max = Math.max(...rows.map(val)),
    unit = 10 ** Math.floor(Math.log10(max / 4));
  const delta = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((d) => d * unit * 4 >= max) * unit;
  const top = 10,
    bottom = h - 34,
    bw = (w - left - 10) / rows.length;
  // Extreme spread cases span several decades. Preserve small bars with a log axis.
  const log = jitter === 'spread',
    lo = Math.floor(Math.log10(Math.min(...rows.map(val))) - 0.1);
  const hi = Math.ceil(Math.log10(max)),
    stride = Math.ceil((hi - lo) / 5);
  const y = (v) =>
    bottom - (bottom - top) * (log ? (Math.log10(v) - lo) / (hi - lo) : v / (delta * 4));
  const ticks = Array.from({ length: log ? 1 + Math.floor((hi - lo) / stride) : 5 }, (_, i) => {
    let v = log ? 10 ** (hi - i * stride) : delta * i,
      t = v >= 1000 ? Number((v / 1000).toFixed(2)) + 'k' : Number(v.toFixed(4));
    return `<path d="M${left} ${y(v)}H${w - 8}" stroke="var(--gridline)" stroke-dasharray="3 4"/><text x="${left - 9}" y="${y(v) + 4}" text-anchor="end">${t}</text>`;
  });
  const bars = rows.map(
    (r, i) =>
      `<rect data-i="${i}" x="${left + (i + 0.12) * bw}" y="${y(val(r))}" width="${bw * 0.76}" height="${bottom - y(val(r))}" rx="${Math.min(1.3, bw / 4)}" fill="${late(r) ? 'var(--bad)' : 'var(--accent)'}"/>`,
  );
  const labels = (
    w < 500 ? [1, 35, 70, rows.length] : [1, 15, 30, 45, 60, 75, 90, rows.length]
  ).map((i) => `<text x="${left + (i - 0.5) * bw}" y="${h - 10}" text-anchor="middle">${i}</text>`);
  el.innerHTML = `<svg>${ticks.join('')}${bars.join('')}${labels.join('')}</svg>`;
  const index = (e) => Math.floor((e.clientX - el.getBoundingClientRect().left - left) / bw);
  el.onpointermove = (e) => {
    const r = rows[index(e)];
    mark(r ? r.priority - 1 : null);
    tip.hidden = !r;
    if (!r) return;
    tip.innerHTML = `<b>0x${r.alias} · Priority ${r.priority}</b><div>Response ${ms(r.corrected_ns, 3)} ms</div><div>Deadline ${ms(r.deadline_ns, 3)} ms</div><span class="${late(r) ? 'neg' : 'pos'}">Slack ${signed(r.slack)} ms</span>`;
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 10, e.clientX + 12) + 'px';
    tip.style.top = Math.max(10, e.clientY - tip.offsetHeight - 10) + 'px';
  };
  el.onpointerleave = () => {
    mark(null);
    tip.hidden = true;
  };
  el.onclick = (e) => {
    const r = rows[index(e)];
    if (r) details(r);
  };
}
function table() {
  const columns = {
    alias: 'CAN ID',
    priority: 'Priority',
    deadline_ns: 'Deadline',
    simulated_ns: 'Simulated',
    original_ns: 'Original',
    corrected_ns: 'Corrected',
    slack: 'Slack',
  };
  visible = rows.filter(
    (r) =>
      r.alias.includes(query.trim().toUpperCase().replace(/^0X/, '')) &&
      (filter === 'all' || (filter === 'miss') === late(r)),
  );
  visible.sort(
    (a, b) => dir * (order === 'alias' ? a.alias.localeCompare(b.alias) : a[order] - b[order]),
  );
  $('#count').textContent = visible.length;
  $('#export').disabled = !visible.length;
  const size = 12,
    start = page * size,
    end = Math.min(start + size, visible.length);
  const head = Object.entries(columns)
    .map(
      ([k, v]) =>
        `<th aria-sort="${order === k ? (dir === 1 ? 'ascending' : 'descending') : 'none'}"><button data-sort="${k}" class="${order === k ? 'on' : ''}">${v}${order === k ? icon(dir === 1 ? 'up' : 'desc') : ''}</button></th>`,
    )
    .join('');
  const body = visible
    .slice(start, end)
    .map(
      (r) =>
        `<tr data-id="${r.priority - 1}"><td><button class="flat">0x${r.alias}</button></td><td>${r.priority}</td>${[r.deadline_ns, r.simulated_ns, r.original_ns, r.corrected_ns].map((n) => `<td title="${full(n)}">${ms(n, 3)}</td>`).join('')}<td class="slack ${late(r) ? 'neg' : ''}">${signed(r.slack)}</td><td><span class="tag ${late(r) ? 'neg' : ''}">${late(r) ? 'Missed' : 'Met'}</span></td><td>${icon('right')}</td></tr>`,
    )
    .join('');
  $('#table').innerHTML = visible.length
    ? `<div class="scroll"><table><thead><tr>${head}<th>Status</th><th></th></tr></thead><tbody>${body}</tbody></table></div>
 <div class="pager row"><small>${start + 1}–${end} of ${visible.length} messages</small><div class="actions"><button id="prev" aria-label="Previous page" ${page ? '' : 'disabled'}>${icon('left')}</button><button id="next" aria-label="Next page" ${end === visible.length ? 'disabled' : ''}>${icon('right')}</button></div></div>`
    : `<div class="empty">No messages match your filters.<button id="clear">Clear filters</button></div>`;
  $('#table').onpointerover = (e) => {
    const tr = e.target.closest('tr[data-id]');
    mark(tr ? +tr.dataset.id : null);
  };
  $('#table').onpointerleave = () => mark(null);
  $('#table').onclick = (e) => {
    const b = e.target.closest('button'),
      row = e.target.closest('tr[data-id]');
    if (row) return details(rows[row.dataset.id]);
    if (!b) return;
    if (b.dataset.sort) {
      dir = order === b.dataset.sort ? -dir : 1;
      order = b.dataset.sort;
      page = 0;
    } else if (b.id === 'clear') {
      query = '';
      filter = 'all';
      page = 0;
      return overview();
    } else page += b.id === 'prev' ? -1 : 1;
    table();
  };
}
function download(name, list) {
  const csv = [Object.keys(list[0]), ...list.map((r) => Object.values(r))]
    .map((r) => r.join(','))
    .join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'can-' + name + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function sensitivity() {
  const el = $('#sensitivity');
  const scenarios = data.experiments.sensitivity.filter((c) => c.rate === rate);
  const aliases = ['671', '30A'];
  function options(id) {
    const m = messages.find((r) => r.alias === id);
    return choices(
      'assume' + id,
      '0x' + id + ' interval',
      {
        min_ns: 'Minimum · ' + ms(m.min_ns, 3) + ' ms',
        p05_ns: 'P05 · ' + ms(m.p05_ns, 3) + ' ms',
        median_ns: 'Median · ' + ms(m.median_ns, 3) + ' ms',
      },
      'min_ns',
      '<b>0x' + id + '</b>',
    );
  }
  el.innerHTML = `<div class="row"><h2>Interval sensitivity</h2><button class="flat" id="defaults">${icon('reset')} Restore minima</button></div>
 <p class="hint">Separate experiment at the original periods and zero jitter. Change the sporadic intervals and matching deadlines to test their effect on the alias order. Alternatives are hypothetical, not safe minimums.</p>
 <div class="actions">${aliases.map(options).join('')}</div><div id="comparison"></div>`;
  function update() {
    const chosen = scenarios.find((c) =>
      aliases.every((id) => c.assumptions[id] === $('#assume' + id).value),
    );
    $('#comparison').innerHTML =
      `<div class="scroll"><table><thead><tr><th>Assumptions</th><th>Load</th><th>Misses</th><th>First miss at</th><th>Limiting ID</th></tr></thead><tbody>
   ${[scenarios[0], chosen].map((s, i) => `<tr><td>${i ? 'Selected' : 'Baseline'}</td><td>${fmt(s.baseline.load)}%</td><td>${s.baseline.misses.length}</td><td>${fmt(s.first_miss.load)}%</td><td>0x${s.first_miss.misses.join(', 0x')}</td></tr>`).join('')}</tbody></table></div>`;
  }
  el.onchange = update;
  $('#defaults').onclick = () => {
    aliases.forEach((id) => ($('#assume' + id).value = 'min_ns'));
    update();
  };
  update();
}
function profile(points) {
  const el = $('#profile');
  const counts = points.map((p) => p.alias.filter((t, i) => t > p.deadlines[i]).length);
  const optimized = points.map((p) => p.optimized.filter((t, i) => t > p.deadlines[i]).length);
  const n = points.length,
    cap = Math.max(...counts, ...optimized, 1);
  const w = el.clientWidth,
    h = 106;
  const y = (value) => h - 6 - ((h - 18) * value) / cap;
  const path = (series) =>
    series.map((v, i) => (i ? 'H' + (i * w) / (n - 1) + 'V' + y(v) : 'M0 ' + y(v))).join('');
  el.innerHTML = `<svg width="100%" height="${h}" aria-label="Deadline miss counts across sampled loads">
 ${[0, 0.5, 1].map((f) => `<path d="M0 ${y(f * cap)}h${w}" stroke="var(--gridline)" stroke-dasharray="3 4"/><text x="3" y="${y(f * cap) - 4}">${f * cap}</text>`).join('')}
 <path d="${path(counts)} V${h - 6}H0Z" fill="var(--bad)" opacity="0.085"/>
 <path d="${path(counts)}" fill="none" stroke="var(--bad)" stroke-width="2"/>
 <path d="${path(optimized)}" fill="none" stroke="var(--accent)" stroke-width="2"/>
 <circle fill="var(--bad)" stroke="var(--surface)" stroke-width="2" cx="${(loadIndex * w) / (n - 1)}" cy="${y(counts[loadIndex])}" r="5"/>
 <path id="marker" stroke="var(--soft)" stroke-dasharray="3 2" d="M${(loadIndex * w) / (n - 1)} 0v${h}"/></svg>`;
}

function lab() {
  const points = data.experiments.sweeps[rate],
    base = points.findIndex((p) => p.ppm === 1e6);
  if (loadIndex === -1) loadIndex = base;
  const repair = data.priority.find((p) => p.rate === rate && p.jitter === 'zero');
  $('#main').innerHTML =
    title('Priority lab', rateSelect() + exportButton()) +
    `
 <div class="grid lab">
 <section class="panel pad"><div class="row"><h2>Bus load experiment</h2><button id="reset" class="flat">${icon('reset')} Baseline</button></div>
 <div class="row"><strong id="load" class="big"></strong>${legend('Audsley misses', 'Alias misses')}</div><div id="profile"></div><input aria-label="Bus load" type="range" id="sweep" min="0" max="${points.length - 1}" value="${loadIndex}">
 <div class="row"><small>5%</small><small>Baseline ${fmt(points[base].load)}%</small><small>95%</small></div>
 <p class="hint">Zero jitter. Periods and implicit deadlines scale together. Both priority orders stay fixed at their baseline assignments.</p>
 </section><section class="panel pad"><h2>Deadline misses</h2><div id="compare"></div></section></div>
 <section class="panel pad mini" id="sensitivity"></section>
 <section class="panel"><div class="row table-top"><h2>Priority changes</h2><small>Corrected bounds · ms</small></div><div class="scroll" id="changes"></div></section>
 <footer>Audsley assigns the lowest feasible priority first. With spread jitter, 0x30A and 0x671 exceed their deadlines even in isolation at the baseline, so no feasible order exists there.</footer>`;
  function update() {
    const p = points[loadIndex];
    const entries = messages.map((m, i) => ({
      alias: '0x' + m.alias,
      rank: i + 1,
      after_rank: repair.order.indexOf(m.alias) + 1,
      deadline_ns: p.deadlines[i],
      before_ns: p.alias[i],
      after_ns: p.optimized[i],
      rate_bps: rate,
      load_percent: p.load,
      jitter_ns: 0,
    }));
    const before = entries.filter((r) => r.before_ns > r.deadline_ns).length,
      after = entries.filter((r) => r.after_ns > r.deadline_ns).length;
    profile(points);
    $('#sweep').value = loadIndex;
    $('#sweep').setAttribute('aria-valuetext', fmt(p.load) + ' percent');
    $('#load').textContent = fmt(p.load) + '%';
    const matrix = (name, field, total) => {
      const squares = p[field].map(
        (t, i) =>
          `<i title="0x${messages[i].alias} · ${signed(p.deadlines[i] - t)} ms slack" class="${t > p.deadlines[i] ? 'failed' : ''}"></i>`,
      );
      return (
        pair(name, total + ' / ' + entries.length) +
        '<div class="matrix">' +
        squares.join('') +
        '</div>'
      );
    };
    $('#compare').innerHTML =
      matrix('Alias order', 'alias', before) +
      matrix('Audsley order', 'optimized', after) +
      `<p class="hint">${before === after ? 'Both orders have the same miss count.' : Math.abs(before - after) + ' ' + (after < before ? 'fewer' : 'more') + ' misses with Audsley.'} Each cell is one message, in alias order.</p>`;
    entries.sort((a, b) => a.deadline_ns - a.before_ns - (b.deadline_ns - b.before_ns));
    $('#changes').innerHTML =
      `<table><thead><tr><th>CAN ID</th><th>Old rank</th><th>New rank</th><th>Deadline</th><th>Before</th><th>After</th><th>Slack gained</th></tr></thead><tbody>${entries.map((r) => `<tr><td><code>${r.alias}</code></td><td>${r.rank}</td><td>${r.after_rank}</td><td>${ms(r.deadline_ns, 3)}</td><td class="${r.before_ns > r.deadline_ns ? 'neg' : ''}">${ms(r.before_ns, 3)}</td><td class="${r.after_ns > r.deadline_ns ? 'neg' : ''}">${ms(r.after_ns, 3)}</td><td>${signed(r.before_ns - r.after_ns)}</td></tr>`).join('')}</tbody></table>`;
    $('#export').onclick = () => download('priority', entries);
  }
  sensitivity();
  redraw = () => profile(points);
  $('#profile').onclick = (e) => {
    const box = $('#profile').getBoundingClientRect();
    loadIndex = Math.max(
      0,
      Math.min(
        points.length - 1,
        Math.round(((e.clientX - box.left) * (points.length - 1)) / box.width),
      ),
    );
    update();
  };
  $('#sweep').oninput = (e) => {
    loadIndex = +e.target.value;
    update();
  };
  $('#reset').onclick = () => {
    loadIndex = base;
    update();
  };
  update();
}
function stop() {
  clearInterval(timer);
  timer = null;
  if ($('#play')) $('#play').innerHTML = icon('play') + 'Play';
}
function replay() {
  const run = data.experiments.runs[runId],
    trace = run.trace;
  const end = trace.at(-1).finish_ns,
    names = run.names;
  const target = trace
    .filter((f) => f.name === run.target)
    .reduce((a, b) => (a.finish_ns - a.event_ns >= b.finish_ns - b.event_ns ? a : b));
  $('#main').innerHTML =
    title(
      'Bus replay',
      choices(
        'example',
        'Replay case',
        { 0: 'Davis counterexample', 1: 'First false pass', 2: 'First optimistic bound' },
        runId,
      ) + exportButton(),
    ) +
    `
 <div class="stats">${stat('message', 'Target', run.target)}${stat('time', 'Original', ms(run.original, 3), 'ms')}${stat('time', 'Corrected', ms(run.corrected, 3), 'ms')}${stat('margin', 'Deadline', ms(target.due_ns - target.event_ns, 3), 'ms')}</div>
 <section class="panel pad player mini"><div class="row"><h2>Arbitration timeline</h2><small>${run.rate / 1000} kbit/s · Zero jitter</small></div>
 ${legend('On time', 'Late')}<div class="scroll" id="lanes"></div>
 <div class="row"><div class="actions"><button id="play" class="primary">${icon('play')}Play</button><button id="back" aria-label="Previous frame">${icon('left')}</button><button id="forward" aria-label="Next frame">${icon('right')}</button><button id="worst">Worst instance</button></div><small id="counter"></small></div>
 <input type="range" min="0" max="${trace.length - 1}" value="${step}" aria-label="Transmission" id="frame">
 <p class="hint">Each lane shows one message. The vertical line marks the selected completion. The red tick marks the worst target instance’s deadline.</p></section>
 <div class="grid"><section class="panel pad copy"><h2 id="event"></h2><p id="explain" class="hint"></p><p>${runId === 0 ? 'C starts before A’s second release and cannot be interrupted. Delayed higher-priority traffic then pushes C’s next completion past its deadline.' : runId === 1 ? 'The original prediction meets the target deadline. The simulator shows a later instance finishing late.' : 'Both analyses predict a miss. The original still underestimates how late the target can be.'}</p></section>
 <section class="panel pad summary" id="times"></section></div>`;
  const x = (t) => 58 + (t / end) * 908;
  function update() {
    const f = trace[step],
      slack = f.due_ns - f.finish_ns;
    const height = names.length * 51 + 62;
    const y = (name) => names.indexOf(name) * 51 + 24;
    $('#lanes').innerHTML =
      `<svg class="timeline" viewBox="0 0 1000 ${height}" role="img" aria-label="Transmission order">
  ${names.map((n) => `<text x="10" y="${y(n) + 19}">${n}</text><path stroke="#303437" d="M58 ${y(n) + 15}H966"/>`).join('')}
  ${trace
    .map((t, i) => {
      const width = x(t.finish_ns) - x(t.start_ns);
      return `<rect rx="3" data-step="${i}" x="${x(t.start_ns)}" y="${y(t.name)}" width="${Math.max(1, width - 1)}" height="30" fill="${t.finish_ns > t.due_ns ? 'var(--bad)' : 'var(--accent)'}" opacity="${i === step ? 1 : 0.54}"><title>${t.name} #${t.instance} · ${full(t.finish_ns)}</title></rect>${width > 44 ? `<text class="frame" text-anchor="middle" x="${x(t.start_ns) + width / 2}" y="${y(t.name) + 19}">${t.name} #${t.instance}</text>` : ''}`;
    })
    .join('')}
  <path stroke="white" d="M${x(f.finish_ns)} 8V${height - 32}"/>
  <path stroke="var(--bad)" stroke-width="2" d="M${x(target.due_ns)} ${y(target.name) - 9}v48"/>
  ${Array.from({ length: 8 }, (_, i) => `<text x="${x((end * i) / 7)}" y="${height - 10}" text-anchor="middle">${ms((end * i) / 7, 2)} ms</text>`).join('')}</svg>`;
    $('#event').textContent = 'Message ' + f.name + ' · Instance ' + f.instance;
    $('#explain').textContent =
      'Queued at ' +
      ms(f.ready_ns, 6) +
      ' ms. Transmission started at ' +
      ms(f.start_ns, 6) +
      ' ms and finished at ' +
      ms(f.finish_ns, 6) +
      ' ms.';
    $('#times').innerHTML =
      pair('Waiting', full(f.start_ns - f.ready_ns)) +
      pair('Response', full(f.finish_ns - f.event_ns)) +
      pair('Slack', `<span class="${slack < 0 ? 'neg' : 'pos'}">${full(slack)}</span>`);
    $('#counter').textContent = 'Frame ' + (step + 1) + ' of ' + trace.length;
    $('#back').disabled = !step;
    $('#forward').disabled = step === trace.length - 1;
    $('#frame').value = step;
    const lane = $('#lanes');
    lane.scrollLeft = Math.max(
      0,
      (x(f.finish_ns) * lane.scrollWidth) / 1000 - lane.clientWidth * 0.8,
    );
    if (step === trace.length - 1) stop();
  }
  function go(i) {
    stop();
    step = i;
    update();
  }
  $('#example').onchange = (e) => {
    stop();
    runId = +e.target.value;
    step = 0;
    replay();
  };
  $('#frame').oninput = (e) => go(+e.target.value);
  $('#back').onclick = () => go(step - 1);
  $('#forward').onclick = () => go(step + 1);
  $('#worst').onclick = () => go(trace.indexOf(target));
  $('#lanes').onclick = (e) => {
    if (e.target.dataset.step) go(+e.target.dataset.step);
  };
  $('#play').onclick = () => {
    if (timer) return stop();
    if (step === trace.length - 1) go(0);
    $('#play').innerHTML = icon('pause') + 'Pause';
    timer = setInterval(
      () => {
        step++;
        update();
      },
      runId ? 360 : 950,
    );
  };
  $('#export').onclick = () =>
    download(
      'replay',
      trace.map((f) => ({ ...f, rate_bps: run.rate, target: run.target })),
    );
  update();
}
function validation() {
  const bins = data.optimism.bins,
    props = data.properties,
    tests = Object.entries(props.mutations);
  const sum = (field) => bins.reduce((a, b) => a + b[field], 0);
  $('#main').innerHTML =
    title('Validation', exportButton()) +
    `
 <div class="stats">${stat('tests', 'Property cases', fmt(props.distinct_sets, 0))}${stat('margin', 'Mutations caught', tests.filter(([, v]) => v).length, '/ ' + tests.length)}${stat('message', 'Random sets', fmt(sum('trials'), 0))}${stat('warn', 'Sets with false passes', sum('false_passes'))}</div>
 <div class="grid"><section class="panel pad validation"><h2>Sets exceeding the original prediction</h2><p class="hint">Select a bus load interval to inspect its trials.</p>
 <div class="intervals">${bins.map((b, i) => `<button data-bin="${i}"><small>${b.lower_exclusive}–${b.upper_inclusive}%</small><strong>${fmt(b.frequency_percent, 1)}%</strong></button>`).join('')}</div>
 <div id="trials" aria-live="polite"></div></section>
 <section class="panel pad copy"><h2>First false pass</h2>
 <p class="hint">The original result passes. A later instance crosses the deadline in the independent simulation.</p>
 <div class="summary">${pair('Prediction', full(data.optimism.first_false_pass.original_ns))}${pair('Deadline', full(data.optimism.first_false_pass.messages[data.optimism.first_false_pass.target].deadline))}${pair('Observed', full(data.optimism.first_false_pass.observed_ns))}</div>
 <p class="hint">A false pass counts once per set. Optimism alone does not imply a deadline miss.</p><br>
 <button id="jump">Replay this case ${icon('arrow')}</button></section></div>
 <section class="panel"><div class="table-top"><h2>Mutation witnesses</h2><p class="hint">Each observed response exceeds the deliberately broken prediction. Values in nanoseconds.</p></div>
 <div class="scroll"><table><thead><tr><th>Mutation</th><th>Seed</th><th>Mutant</th><th>Observed</th><th>Corrected</th></tr></thead><tbody>
 ${tests.map(([name, m]) => `<tr><td>${name.replace(/([a-z])([A-Z])/g, '$1 $2')}</td><td>${m.seed}</td><td>${fmt(m.mutant_ns, 0)}</td><td>${fmt(m.observed_ns, 0)}</td><td>${fmt(m.corrected_ns, 0)}</td></tr>`).join('')}</tbody></table></div></section>
 <footer>The property test and the frequency sweep use different workloads. Passing the sampled cases does not prove the bound for every possible set.</footer>`;
  const intervals = document.querySelectorAll('[data-bin]');
  function inspectBin(i) {
    intervals.forEach((button, j) => button.setAttribute('aria-pressed', i === j));
    const b = bins[i];
    // Aggregate counts only. Sorting by outcome avoids implying trial order.
    const marks = Array.from({ length: b.trials }, (_, j) =>
      j < b.false_passes ? 'false-pass' : j < b.optimistic ? 'optimistic' : '',
    );
    $('#trials').innerHTML =
      `<div class="row"><b>${b.optimistic} of ${fmt(b.trials, 0)} underestimated</b><span class="neg">${b.false_passes} false passes</span></div>
    <div class="trials" aria-hidden="true">${marks.map((c) => '<i class="' + c + '"></i>').join('')}</div>
    <p class="hint">One square per set, grouped by outcome. Teal marks underestimates without a false pass. Red marks false passes.</p>`;
  }
  intervals.forEach((button, i) => (button.onclick = () => inspectBin(i)));
  inspectBin(bins.length - 1);
  $('#jump').onclick = () => {
    runId = 1;
    step = 0;
    location.hash = 'replay';
  };
  $('#export').onclick = () => download('validation', bins);
}
/* FD_LAB */
function render() {
  stop();
  redraw = null;
  tip.hidden = true;
  view = Object.hasOwn(views, location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  $('nav').innerHTML = Object.entries(views)
    .map(
      ([k, label]) =>
        `<a href="#${k}" ${k === view ? 'class="on" aria-current="page"' : ''}>${icon(k)}${label}</a>`,
    )
    .join('');
  $('#source').innerHTML =
    icon('db') + (['overview', 'lab'].includes(view) ? 'ROAD ambient' : 'Test cases');
  if (view === 'fd') $('#source').innerHTML = icon('db') + 'Synthetic';
  $('#help').onclick = view === 'fd' ? fdHelp : showOverviewHelp;
  document.body.dataset.view = view;
  document.title = views[view] + ' · CAN Timing';
  ({ overview, fd, lab, replay, tests: validation })[view]();
  $('#vehicle')?.setAttribute(
    'title',
    'Illustrative vehicle · drag to rotate, double-click to reset',
  );
  if ($('#rate'))
    $('#rate').onchange = (e) => {
      rate = +e.target.value;
      loadIndex = -1;
      page = 0;
      render();
    };
}
function theme(light) {
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  $('#theme').innerHTML = icon(light ? 'moon' : 'sun');
  $('#theme').title = light ? 'Dark theme' : 'Light theme';
  if (redraw) redraw();
}
let initialLight = false;
try {
  initialLight = localStorage.getItem('canTimingTheme') === 'light';
} catch {}
theme(initialLight);
$('#theme').onclick = () => {
  theme(document.documentElement.dataset.theme !== 'light');
  try {
    localStorage.setItem('canTimingTheme', document.documentElement.dataset.theme);
  } catch {}
};
window.onhashchange = () => {
  render();
  window.scrollTo(0, 0);
};
window.onresize = () => {
  if (redraw) redraw();
};
window.onscroll = () => (tip.hidden = true);
render();
