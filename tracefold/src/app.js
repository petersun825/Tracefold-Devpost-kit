'use strict';
const $ = (id) => document.getElementById(id);
const glyph = {
  play: 'M6 4l13 8-13 8z',
  pause: 'M8 5v14m8-14v14',
  back: 'M20 12H4m7-7-7 7 7 7',
  next: 'M4 12h16m-7-7 7 7-7 7',
  exit: 'M5 19 19 5H6m13 0v13',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  download: 'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  building: 'M3 21h18M6 21V3h10v18m0-13h4v13M9 7h1m2 0h1M9 11h1m2 0h1m-4 4h1m2 0h1',
  flask: 'M9 3h6m-5 0v7L4 19a1.5 1.5 0 0 0 1.5 2h13a1.5 1.5 0 0 0 1.5-2l-6-9V3M8 14h8',
  arrow: 'm6 9 6 6 6-6',
  check: 'm4 12 5 5L20 6',
  x: 'M6 6l12 12M6 18 18 6',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  cpu: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  stack: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  pulse: 'M2 12h5l3-9 4 18 3-9h5',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  fit: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  focus: 'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  filter: 'M3 5h18M6 12h12m-9 7h6',
  compare: 'M5 4v16m14-16v16M1 8l4-4 4 4m6 8 4 4 4-4',
  sliders: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  loop: 'M20 10a8 8 0 0 0-15-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 15 3l2-3m0 6v-6h-6',
  alert: 'M10.5 4.5q1.5-3 3 0L22 19q1 2-2 2H4q-3 0-2-2zM12 10v4m0 3v.5',
  thread: 'M3 6h9m-5 6h14M3 18h13',
  shield: 'M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8 12l3 3 5-6',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18',
  bulb: 'M9 18q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4zM10 22h4',
};
const icon = (name) =>
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  glyph[name] +
  '"/></svg>';
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const ms = (us) => (us / 1000).toFixed(2);
const fmt = (us) => (us > 0 && us < 100 ? +us.toFixed(3) + ' µs' : ms(us) + ' ms');
const type = (s) => ({ RUNNING: 'run', READY: 'ready', REPLY: 'ipc', SEND: 'ipc', MUTEX: 'mutex' })[s];
const tones = { run: '#5ad8b3', ready: '#6da6f7', ipc: '#ac8afb', mutex: '#f5bb61', over: '#ff806e' };
const badge = (s) => '<span class="state ' + type(s) + '">' + s + '</span>';
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const tf = Tracefold;
let trace, result, loop, title, sample, selected, currentCycle, tab, hidden, first, spanWidth;
let budget = 2000,
  limit = 5000,
  laneIndex = 0,
  page = 0;
for (const el of document.querySelectorAll('[data-icon]')) {
  if (el.tagName === 'BUTTON' && !el.hasAttribute('aria-label'))
    el.setAttribute('aria-label', el.textContent || el.title);
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
}
function dialog(name, body) {
  $('dialogTitle').textContent = name;
  $('content').innerHTML = body;
  $('dialog').showModal();
  $('dialog').scrollTop = 0;
}
const closeDialog = () => $('dialog').close();
$('close').onclick = closeDialog;
$('dialog').onclick = (e) => {
  if (e.target !== $('dialog')) return;
  const rect = e.target.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    closeDialog();
};
function loadTrace(data, name, index) {
  offset = 0;
  trace = data;
  title = name;
  sample = index;
  tab = 'waits';
  hidden = new Set();
  laneIndex = Math.max(
    0,
    trace.lanes.findIndex((l) => l.name === 'fan_ctrl' || l.name === 'pump_drive'),
  );
  first = 0;
  spanWidth = trace.duration;
  $('switch').innerHTML = '<span>' + esc(name) + '</span>' + icon('arrow');
  $('sample').hidden = !trace.synthetic;
  $('metadata').innerHTML = [
    ['cpu', trace.cpuCount + ' CPUs'],
    ['stack', trace.lanes.length + ' threads'],
    ['clock', fmt(trace.duration)],
    ['pulse', trace.events.length.toLocaleString('en-US') + ' events'],
  ]
    .map(([k, v]) => '<span>' + icon(k) + v + '</span>')
    .join('');
  $('warnings').textContent = trace.warnings.join(' ');
  $('warnings').hidden = !trace.warnings.length;
  update();
}
function loadSample(i) {
  loadTrace(tf.read(Samples.make(i)), Samples.scenarios[i][0], i);
}
function update() {
  result = tf.analyze(trace, budget);
  loop = tf.cycles(trace.lanes[laneIndex], limit);
  selected = result.waits[0] || trace.lanes.flatMap((l) => l.spans.find((s) => type(s.state)) || [])[0];
  currentCycle = null;
  page = 0;
  $('all').checked = !result.overruns.length;
  tab = 'waits';
  $('rows').scrollTop = 0;
  metrics();
  render();
  if (selected) reveal(selected);
}
function peak(cycles) {
  return cycles.all.reduce((max, x) => Math.max(max, x.us), 0);
}
function metrics() {
  const metric = (symbol, label, body) =>
    '<div class="metric"><div class="metriclabel">' +
    icon(symbol) +
    label +
    '</div><div class="metricval">' +
    body +
    '</div></div>';
  const value = (us, lim) =>
    (us
      ? '<span class="' +
        (us > lim ? 'danger' : '') +
        '">' +
        fmt(us).replace(' ', ' <span class="unit">') +
        '</span></span>'
      : '—') +
    ' <span class="sub">/ ' +
    fmt(lim) +
    '</span>';
  $('metrics').innerHTML =
    metric('pulse', 'Control loop', '<span class="mono ellipsis">' + esc(loop.lane.name) + '</span>') +
    metric('clock', 'Peak cycle', value(peak(loop), limit)) +
    metric(
      'loop',
      'Late cycles',
      loop.all.length
        ? '<span class="' +
            (loop.late.length ? 'danger' : 'good') +
            '">' +
            loop.late.length +
            '</span><span class="sub">/ ' +
            loop.all.length +
            ' cycles</span>'
        : '—',
    ) +
    metric('alert', 'Peak wait', value(result.waits[0]?.us, budget));
}
let offset = 0,
  visible = [],
  steps = 8,
  drag = null;
const chunk = 48;
function render() {
  visible = trace.lanes.filter((l) => !hidden.has(l.key));
  offset = Math.min(Math.floor(offset / chunk) * chunk, Math.floor((visible.length - 1) / chunk) * chunk);
  $('tip').hidden = true;
  $('rows').innerHTML = visible
    .slice(offset, offset + chunk)
    .map(
      (l) =>
        '<div class="timeline" data-lane="' +
        l.key +
        '"><button class="thread ' +
        (l.key === laneIndex ? 'isloop' : '') +
        '" title="Inspect ' +
        esc(l.name) +
        ' · ' +
        l.id +
        '">' +
        icon(l.key === laneIndex ? 'pulse' : 'thread') +
        '<span class="ellipsis">' +
        esc(l.name) +
        '</span><span class="tag">T' +
        l.tid +
        '</span></button>' +
        '<div class="track"><canvas></canvas></div></div>',
    )
    .join('');
  $('filter').classList.toggle('on', !!hidden.size);
  $('filterBar').hidden = !hidden.size && visible.length <= chunk;
  $('filterBar').innerHTML =
    'Showing ' +
    (offset + 1) +
    '–' +
    Math.min(visible.length, offset + chunk) +
    ' of ' +
    visible.length +
    ' threads' +
    (hidden.size ? '<button class="quiet" id="clearFilter">Show hidden (' + hidden.size + ')</button>' : '') +
    (visible.length > chunk
      ? '<button class="quiet" id="prevThreads">Previous</button><button class="quiet" id="nextThreads">Next</button>'
      : '');
  if ($('clearFilter'))
    $('clearFilter').onclick = () => {
      hidden.clear();
      offset = 0;
      render();
    };
  if ($('prevThreads')) {
    $('prevThreads').disabled = offset === 0;
    $('nextThreads').disabled = offset + chunk >= visible.length;
    $('prevThreads').onclick = () => {
      offset -= chunk;
      render();
      $('rows').scrollTop = 0;
    };
    $('nextThreads').onclick = () => {
      offset += chunk;
      render();
      $('rows').scrollTop = 0;
    };
  }
  for (const row of document.querySelectorAll('.timeline')) {
    const l = trace.lanes[+row.dataset.lane],
      track = row.lastElementChild;
    row.firstElementChild.onclick = () => laneInfo(l);
    track.onpointermove = (e) => hover(e, track, l);
    track.onpointerleave = () => ($('tip').hidden = true);
    track.onpointerdown = (e) => {
      if (e.button !== 0) return;
      track.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, start: timeAt(track, e.clientX), end: timeAt(track, e.clientX) };
    };
    track.onpointercancel = () => {
      drag = null;
      paint();
    };
    track.onpointerup = (e) => {
      if (!drag) return;
      const d = drag;
      drag = null;
      $('tip').hidden = true;
      if (Math.abs(d.x - e.clientX) > 6) {
        zoom(Math.abs(d.start - d.end), (d.start + d.end) / 2);
      } else {
        const s = findSpan(l, d.start);
        if (s) select(s);
        else paint();
      }
    };
  }
  draw();
  list();
  inspector();
}
function timeAt(track, x) {
  const rect = track.getBoundingClientRect();
  return first + clamp((x - rect.left) / rect.width, 0, 1) * spanWidth;
}
function findSpan(l, time) {
  return l.spans.find((s) => s.start <= time && s.end > time && type(s.state));
}
function hover(e, track, l) {
  const t = timeAt(track, e.clientX),
    tip = $('tip');
  if (drag) {
    drag.end = t;
    paint();
    tip.textContent = fmt(Math.abs(drag.start - t)) + ' · Release to zoom';
  } else {
    const s = findSpan(l, t);
    if (!s) {
      tip.hidden = true;
      return;
    }
    tip.innerHTML =
      esc(l.name) +
      ' · ' +
      badge(s.state) +
      ' · ' +
      fmt(s.us) +
      '<br>' +
      fmt(s.start) +
      ' – ' +
      fmt(s.end) +
      ' · CPU ' +
      s.cpu;
  }
  tip.hidden = false;
  tip.style.left = clamp(e.clientX + 14, 5, innerWidth - tip.offsetWidth - 6) + 'px';
  tip.style.top =
    (e.clientY > tip.offsetHeight + 20 ? e.clientY - tip.offsetHeight - 12 : e.clientY + 20) + 'px';
}
const isOver = (s) => tf.WAIT.has(s.state) && s.us > budget;
function draw() {
  const w = $('rows').querySelector('.track')?.clientWidth || 600;
  steps = w < 300 ? 2 : w < 560 ? 4 : w < 800 ? 5 : 8;
  const ticks = [];
  const unit = spanWidth / steps < 1000 ? 1 : 1000;
  for (let i = 0; i <= steps; i++) {
    const v = (first + (i / steps) * spanWidth) / unit;
    ticks.push(
      '<span style="left:' +
        (i / steps) * 100 +
        '%">' +
        +v.toFixed(spanWidth / steps < 1 ? 3 : 2) +
        (unit === 1 ? ' µs' : ' ms') +
        '</span>',
    );
  }
  for (let i = 0; i <= steps * 4; i++) ticks.push('<i style="left:' + (i / (steps * 4)) * 100 + '%"></i>');
  $('axis').innerHTML =
    '<div class="axisLabel">Thread <span class="count">' +
    visible.length +
    '</span></div><div class="ruler">' +
    ticks.join('') +
    '</div>';
  const z = trace.duration / spanWidth;
  $('out').disabled = z <= 1;
  $('in').disabled = z >= 9999;
  $('factor').textContent = +z.toFixed(z < 10 ? 1 : 0) + '×';
  $('pan').hidden = z <= 1;
  $('pan').querySelector('input').value = Math.round((first / (trace.duration - spanWidth || 1)) * 10000);
  paint();
}
function paint() {
  const dpr = window.devicePixelRatio || 1;
  const highlight = currentCycle || selected;
  for (const row of document.querySelectorAll('.timeline')) {
    const l = trace.lanes[+row.dataset.lane],
      c = row.querySelector('canvas');
    row.classList.toggle('selected', highlight?.key === l.key);
    const w = c.clientWidth,
      h = c.clientHeight;
    if (!w || !h) continue;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const pos = (t) => ((t - first) / spanWidth) * w;
    const bar = (x, y, width, height, r = 3) => {
      g.beginPath();
      g.roundRect(x, y, width, height, Math.min(r, width / 2));
      g.fill();
    };
    g.fillStyle = '#222933';
    g.fillRect(0, Math.floor(h / 2), w, 1);
    g.fillStyle = '#29303a';
    for (let i = 1; i <= steps; i++) g.fillRect(Math.round((w * i) / steps) - 1, 0, 1, h);
    if (highlight) {
      const x = pos(highlight.start),
        end = pos(highlight.end);
      const late = currentCycle ? currentCycle.us > limit : isOver(highlight);
      g.fillStyle = late ? '#ff806e0c' : '#7efbd00d';
      g.fillRect(x, 0, end - x, h);
      g.strokeStyle = late ? '#ee887980' : '#7efbd077';
      g.setLineDash([3, 3]);
      g.beginPath();
      for (const t of [x, end]) {
        g.moveTo(t, 0);
        g.lineTo(t, h);
      }
      g.stroke();
      g.setLineDash([]);
    }
    const bh = h < 40 ? 16 : 19,
      y = Math.round((h - bh) / 2);
    for (const s of l.spans) {
      if (s.start > first + spanWidth) break;
      if (s.end <= first || !type(s.state)) continue;
      const x = pos(s.start),
        sw = Math.max(1, pos(s.end) - x - 1.6);
      const over = isOver(s);
      g.fillStyle = tones[over ? 'over' : type(s.state)];
      bar(x, y, sw, bh);
      if (over && sw > 5) {
        g.save();
        g.clip();
        g.strokeStyle = '#a339304d';
        g.lineWidth = 2;
        g.beginPath();
        for (let t = Math.max(x, -bh); t < Math.min(x + sw, w + bh); t += 6) {
          g.moveTo(t, y + bh);
          g.lineTo(t + bh, y);
        }
        g.stroke();
        g.restore();
        if (sw > 66) {
          g.fillStyle = '#29120e';
          g.textAlign = 'center';
          g.font = '650 11px Mono,monospace';
          g.textBaseline = 'middle';
          g.fillText(fmt(s.us), x + sw / 2, y + bh / 2 + 0.5);
        }
      }
      if (s === selected) {
        g.beginPath();
        g.roundRect(x - 1.6, y - 2, sw + 3.2, bh + 4, 4);
        g.strokeStyle = '#fff';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    if (drag) {
      g.fillStyle = '#8acaff30';
      g.fillRect(pos(drag.start), 0, pos(drag.end) - pos(drag.start), h);
    }
  }
}
function zoom(width, center) {
  spanWidth = clamp(width, trace.duration / 10000, trace.duration);
  first = clamp(center - spanWidth / 2, 0, trace.duration - spanWidth);
  draw();
}
const center = () => (selected ? (selected.start + selected.end) / 2 : first + spanWidth / 2);
$('in').onclick = () => zoom(spanWidth / 2, center());
$('out').onclick = () => zoom(spanWidth * 2, center());
$('fit').onclick = $('factor').onclick = () => zoom(trace.duration, trace.duration / 2);
$('focus').onclick = () => {
  const s = currentCycle || selected;
  if (s) {
    reveal(s);
    zoom(s.us * 2.3, (s.start + s.end) / 2);
    document.querySelector('.chart').scrollIntoView({ block: 'nearest' });
  }
};
$('pan').querySelector('input').oninput = (e) => {
  first = (e.target.value / 10000) * (trace.duration - spanWidth);
  draw();
};
window.onkeydown = (e) => {
  if (
    $('equipment').open ||
    $('analyzer').hidden ||
    $('dialog').open ||
    e.ctrlKey ||
    e.metaKey ||
    e.target.matches('input')
  )
    return;
  const id = { '+': 'in', '=': 'in', '-': 'out', 0: 'fit' }[e.key];
  if (id) $(id).click();
};
function reveal(s) {
  if (hidden.has(s.key) || !document.querySelector('[data-lane="' + s.key + '"]')) {
    hidden.delete(s.key);
    offset = trace.lanes.filter((l) => l.key < s.key && !hidden.has(l.key)).length;
    render();
  }
  const r = document.querySelector('[data-lane="' + s.key + '"]');
  const dy = r.getBoundingClientRect().top - $('rows').getBoundingClientRect().top;
  if (dy < 0 || dy + r.offsetHeight > $('rows').clientHeight) $('rows').scrollTop += dy - 42;
}
function select(s, cycle = null) {
  selected = s;
  currentCycle = cycle;
  const sel = cycle || s;
  if (!sel) return;
  reveal(sel);
  if (sel.start < first || sel.end > first + spanWidth)
    zoom(Math.max(spanWidth, sel.us * 1.6), (sel.start + sel.end) / 2);
  else paint();
  list();
  inspector();
}
let listed = [];
function list() {
  const cyc = tab === 'cycles',
    all = $('all').checked;
  $('waits').innerHTML = 'Waits over budget <span class="count">' + result.overruns.length + '</span>';
  $('cycles').innerHTML = 'Late cycles <span class="count">' + loop.late.length + '</span>';
  $('waits').classList.toggle('active', !cyc);
  $('cycles').classList.toggle('active', cyc);
  listed = cyc ? (all ? loop.all : loop.late) : all ? result.waits : result.overruns;
  if (!listed.length) {
    const any = cyc ? loop.all.length : result.waits.length;
    $('results').innerHTML =
      '<div class="empty"><h3>' +
      (any ? 'All within limits' : 'No complete ' + (cyc ? 'cycles' : 'waits')) +
      '</h3><p>' +
      (any
        ? 'Select Show all to inspect each interval.'
        : cyc
          ? 'Choose a periodic thread in Limits.'
          : 'No paired wait transitions in this trace.') +
      '</p></div>';
    return;
  }
  const rows = listed
    .slice(page * 100, page * 100 + 100)
    .map((s, i) => {
      const threshold = cyc ? limit : budget;
      const name = cyc ? 'Cycle ' + (loop.all.indexOf(s) + 1) : esc(trace.lanes[s.key].name);
      return (
        '<tr tabindex="0" data-line="' +
        (page * 100 + i) +
        '" class="' +
        (s === (cyc ? currentCycle : selected) ? 'chosen' : '') +
        '"><td class="mono ellipsis">' +
        name +
        '</td><td>' +
        (cyc ? (s.peak ? badge(s.peak.state) : '—') : badge(s.state)) +
        '</td><td class="num">' +
        fmt(s.start) +
        '</td><td class="num ' +
        (s.us > threshold ? 'danger' : '') +
        '">' +
        fmt(s.us) +
        '</td><td>' +
        (s.us > threshold ? '+' + fmt(s.us - threshold) : '—') +
        '</td></tr>'
      );
    })
    .join('');
  $('results').innerHTML =
    '<table><thead><tr><th>' +
    (cyc ? 'Iteration' : 'Thread') +
    '</th><th>' +
    (cyc ? 'Peak wait' : 'State') +
    '</th><th class="num">Start</th><th class="num">Duration</th><th>Excess</th></tr></thead><tbody>' +
    rows +
    '</tbody></table>' +
    (listed.length > 100
      ? '<div class="pair"><button id="prior">Previous</button>Page ' +
        (page + 1) +
        ' of ' +
        Math.ceil(listed.length / 100) +
        '<button id="next">Next</button></div>'
      : '');
  if ($('prior')) {
    $('prior').disabled = !page;
    $('next').disabled = (page + 1) * 100 >= listed.length;
    $('prior').onclick = () => {
      page--;
      list();
      $('results').scrollTop = 0;
    };
    $('next').onclick = () => {
      page++;
      list();
      $('results').scrollTop = 0;
    };
  }
  for (const row of $('results').querySelectorAll('tr[data-line]')) {
    row.onclick = () => {
      const s = listed[+row.dataset.line];
      cyc ? select(s.peak, s) : select(s);
    };
    row.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        row.click();
      }
    };
  }
}
function changeTab(id) {
  tab = id;
  page = 0;
  const arr = id === 'cycles' ? loop.late : result.overruns;
  $('all').checked = !arr.length;
  const s = arr[0] || (id === 'cycles' ? loop.all[0] : result.waits[0]);
  if (s) id === 'cycles' ? select(s.peak, s) : select(s);
  else list();
}
$('waits').onclick = () => changeTab('waits');
$('cycles').onclick = () => changeTab('cycles');
$('all').onchange = () => {
  page = 0;
  list();
};
function inspector() {
  const s = selected,
    cy = currentCycle;
  $('focus').disabled = !s && !cy;
  if (!s && !cy) {
    $('inspector').textContent = 'Select a colored interval to inspect its QNX events.';
    return;
  }
  const lane = trace.lanes[(s || cy).key];
  const cycle = cy || (lane === loop.lane && loop.all.find((c) => c.start <= s.start && c.end >= s.end));
  const note = cycle
    ? 'Cycle ' +
      (loop.all.indexOf(cycle) + 1) +
      ' took ' +
      fmt(cycle.us) +
      ', ' +
      fmt(Math.abs(cycle.us - limit)) +
      (cycle.us > limit ? ' over' : ' within') +
      ' the ' +
      fmt(limit) +
      ' limit. '
    : '';
  const [meaning, next] = tf.advice[s?.state] || ['', 'Inspect the wake and sleep events.'];
  $('inspector').innerHTML =
    '<div class="info"><span class="ellipsis">' +
    esc(lane.name) +
    '</span>' +
    (s ? badge(s.state) : '') +
    (s ? '<strong class="' + (isOver(s) ? 'danger' : '') + '">' + fmt(s.us) + '</strong>' : '') +
    '</div><p>' +
    note +
    meaning +
    '</p><div class="hint">' +
    icon('bulb') +
    next +
    '</div>' +
    '<button id="source" class="link">' +
    icon('code') +
    'View trace evidence</button>';
  $('source').onclick = () => evidence(s || cy);
}
function evidence(s, data = trace) {
  const lane = data.lanes[s.key];
  const rows = tf
    .overlap(data, s)
    .slice(0, 5)
    .map(
      (o) =>
        '<tr><td class="mono">' +
        esc(data.lanes[o.key].name) +
        '</td><td>' +
        data.lanes[o.key].id +
        '</td><td>' +
        fmt(o.us) +
        '</td></tr>',
    )
    .join('');
  dialog(
    'Trace evidence',
    '<div class="info">' +
      esc(lane.name) +
      ' · ' +
      lane.id +
      '</div><p>' +
      fmt(s.start) +
      ' to ' +
      fmt(s.end) +
      ' · ' +
      fmt(s.us) +
      '</p>' +
      [s.line, s.endLine]
        .map((line) => '<h3>Line ' + line + '</h3><pre>' + esc(data.lines[line - 1]) + '</pre>')
        .join('') +
      '<h3>Running in the same window</h3><p>Overlap alone cannot identify a server or lock owner.</p>' +
      (rows
        ? '<table><thead><tr><th>Thread</th><th>PID:TID</th><th>Overlap</th></tr></thead>' + rows + '</table>'
        : 'No other complete running intervals overlap.'),
  );
}
function laneInfo(l) {
  const sums = {};
  for (const s of l.spans) sums[s.state] = (sums[s.state] || 0) + s.us;
  const n = tf.cycles(l, limit).all.length;
  dialog(
    'Thread details',
    '<div class="info">' +
      esc(l.name) +
      ' · ' +
      l.id +
      '</div><p>' +
      l.events.length +
      ' events · ' +
      n +
      ' complete control cycles</p>' +
      '<table><thead><tr><th>State</th><th>Total observed</th></tr></thead>' +
      Object.entries(sums)
        .map(([state, total]) => '<tr><td>' + state + '</td><td>' + fmt(total) + '</td></tr>')
        .join('') +
      '</table>' +
      '<div class="tools"><button id="pick" class="solid">Use as control loop</button></div>',
  );
  $('pick').onclick = () => {
    laneIndex = l.key;
    closeDialog();
    update();
    changeTab('cycles');
  };
}
$('filter').onclick = () => {
  dialog(
    'Filter threads',
    '<input type="search" aria-label="Search threads" id="search" placeholder="Search by name or PID:TID">' +
      '<p>Filter timeline rows only. Reports still cover the full capture.</p><div class="choices">' +
      trace.lanes
        .map(
          (l) =>
            '<label class="check"><input type="checkbox" value="' +
            l.key +
            '" ' +
            (!hidden.has(l.key) ? 'checked' : '') +
            '>' +
            esc(l.name) +
            ' <span>' +
            l.id +
            '</span></label>',
        )
        .join('') +
      '</div><div class="tools"><button id="reset">Select all</button><button class="solid" id="apply">Apply filter</button></div>',
  );
  const choices = [...document.querySelectorAll('.choices input')];
  $('search').oninput = (e) =>
    choices.forEach(
      (el) =>
        (el.parentElement.hidden = !el.parentElement.textContent
          .toLowerCase()
          .includes(e.target.value.toLowerCase())),
    );
  $('reset').onclick = () => {
    choices.forEach((el) => {
      el.checked = true;
      el.parentElement.hidden = false;
    });
    $('search').value = '';
  };
  $('apply').onclick = () => {
    const h = new Set(choices.filter((el) => !el.checked || el.parentElement.hidden).map((el) => +el.value));
    if (h.size === trace.lanes.length) {
      $('apply').textContent = 'Select a thread first';
      return;
    }
    hidden = h;
    offset = 0;
    closeDialog();
    render();
  };
};
$('settings').onclick = () => {
  dialog(
    'Timing limits',
    '<form id="limits"><label>Periodic control thread<select id="loop">' +
      trace.lanes
        .map(
          (l) =>
            '<option value="' +
            l.key +
            '" ' +
            (l.key === laneIndex ? 'selected' : '') +
            '>' +
            esc(l.name) +
            ' · ' +
            l.id +
            '</option>',
        )
        .join('') +
      '</select></label>' +
      '<div class="formgrid"><label>Cycle limit (ms)<input type="number" min=".001" step=".001" required id="limit" value="' +
      limit / 1000 +
      '"></label>' +
      '<label>Wait budget (ms)<input type="number" min=".001" step=".001" required id="budget" value="' +
      budget / 1000 +
      '"></label></div>' +
      '<p>A cycle starts when the selected thread wakes from THNANOSLEEP into READY or RUNNING. It ends at the next THNANOSLEEP. Use this for workers that sleep once per iteration.</p>' +
      '<p>The wait budget applies separately to every READY, SEND, REPLY and MUTEX interval on all threads. Limits are examples. Set them to your controller’s requirements.</p>' +
      '<div class="tools"><button type="button" id="defaults">Defaults</button><button class="solid">Apply limits</button></div></form>',
  );
  $('defaults').onclick = () => {
    $('limit').value = 5;
    $('budget').value = 2;
  };
  $('limits').onsubmit = (e) => {
    e.preventDefault();
    limit = Math.round(1000 * Number($('limit').value));
    budget = Math.round(1000 * Number($('budget').value));
    laneIndex = +$('loop').value;
    first = 0;
    spanWidth = trace.duration;
    offset = 0;
    hidden.clear();
    closeDialog();
    update();
  };
};
function download(name, body, mime = 'text/plain') {
  const el = document.createElement('a');
  const url = URL.createObjectURL(new Blob([body], { type: mime }));
  el.href = url;
  el.download = name;
  el.click();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
$('export').onclick = () => {
  const r = tf.report(trace, result, loop);
  const base = title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  dialog(
    'Export report',
    '<p>' +
      esc(title) +
      ' · ' +
      r.overruns.length +
      ' waits over budget · ' +
      loop.late.length +
      ' late cycles</p>' +
      '<button class="choice" id="json">' +
      icon('code') +
      '<span>JSON report<small>Timing limits, source lines, findings and cycles</small></span></button>' +
      '<button class="choice" id="text">' +
      icon('book') +
      '<span>Markdown summary<small>For a bug report or design review</small></span></button>' +
      (trace.synthetic
        ? '<button class="choice" id="raw">' +
          icon('download') +
          '<span>Sample trace<small>Original synthetic traceprinter text</small></span></button>'
        : '') +
      '<p>Reports include process names and timing information. Review before sharing.</p>',
  );
  $('json').onclick = () => {
    download(base + '.report.json', JSON.stringify(r, null, 2), 'application/json');
    closeDialog();
  };
  const md = (str) =>
    esc(str)
      .replace(/[|*_\x60\[\]\\]/g, '\\$&')
      .replace(/[\r\n]/g, ' ');
  $('text').onclick = () => {
    const lines = [
      '# Tracefold — ' + md(title),
      '',
      trace.synthetic ? 'Synthetic fixture' : 'Imported trace',
      '',
      r.completedWaits + ' completed waits, ' + r.overruns.length + ' over ' + budget + ' µs.',
      'Control thread ' +
        md(loop.lane.name) +
        ' (' +
        loop.lane.id +
        '). ' +
        loop.late.length +
        ' of ' +
        loop.all.length +
        ' complete cycles over ' +
        limit +
        ' µs.',
      '',
      ...r.warnings.map(md),
      '',
      '|Thread|PID:TID|State|Start (µs)|Wait (µs)|Lines|',
      '|---|---|---|---:|---:|---|',
      ...r.overruns.map(
        (s) =>
          '|' +
          [
            md(s.name),
            s.pid + ':' + s.tid,
            s.state,
            s.startUs,
            s.waitUs,
            s.entryLine + '–' + s.exitLine,
          ].join('|') +
          '|',
      ),
      '',
      '## Late cycles',
      '',
      ...loop.late.map(
        (c) =>
          '- ' + fmt(c.us) + ' starting at ' + fmt(c.start) + ' (lines ' + c.line + '–' + c.endLine + ').',
      ),
    ];
    download(base + '.md', lines.join('\n'), 'text/markdown');
    closeDialog();
  };
  if ($('raw'))
    $('raw').onclick = () => {
      download(base + '.txt', trace.lines.join('\n'));
      closeDialog();
    };
};
function openFile(mode) {
  const comparing = mode === 'compare';
  dialog(
    comparing ? 'Compare with another trace' : 'Open trace',
    '<input id="file" type="file" hidden><button class="file" id="drop">' +
      icon('upload') +
      'Drop traceprinter text here or choose a file</button>' +
      '<p>Up to 32 MiB · Processed locally in this browser</p><p class="error" id="error" role="alert"></p>' +
      '<h3>Synthetic examples</h3>' +
      Samples.scenarios
        .map(
          ([name, , desc], i) =>
            '<button data-sample="' +
            i +
            '" class="choice">' +
            icon('building') +
            '<span>' +
            name +
            '<small>' +
            desc +
            '</small></span>' +
            (sample === i ? '<span class="tick">' + icon('check') + '</span>' : '') +
            '</button>',
        )
        .join('') +
      '<details><summary>How do I convert a .kev file?</summary><pre>' +
      tf.convert +
      '</pre>Keep the clock header and use full cycle counts.</details>',
  );
  for (const el of document.querySelectorAll('[data-sample]'))
    el.onclick = () => {
      const i = +el.dataset.sample;
      if (comparing) comparison(tf.read(Samples.make(i)), Samples.scenarios[i][0], i);
      else {
        closeDialog();
        loadSample(i);
      }
    };
  $('drop').onclick = () => $('file').click();
  $('drop').ondragover = (e) => e.preventDefault();
  $('drop').ondrop = (e) => {
    e.preventDefault();
    readFile(e.dataTransfer.files[0]);
  };
  $('file').onchange = (e) => readFile(e.target.files[0]);
  async function readFile(file) {
    if (!file) return;
    const error = $('error');
    try {
      if (file.size > tf.MAX_BYTES) throw Error('File exceeds 32 MiB. Capture a shorter interval.');
      const text = await file.text();
      if (!error.isConnected || !$('dialog').open) return;
      const data = tf.read(text);
      if (comparing) comparison(data, file.name);
      else {
        offset = 0;
        closeDialog();
        loadTrace(data, file.name);
      }
    } catch (e) {
      error.textContent = e.message;
    }
  }
}
$('import').onclick = $('switch').onclick = () => openFile('open');
$('compare').onclick = () => openFile('compare');
function comparison(data, name, index) {
  const candidates = data.lanes.filter((l) => l.name === loop.lane.name && l.tid === loop.lane.tid);
  const other = candidates.length === 1 ? tf.cycles(candidates[0], limit) : null;
  const b = tf.analyze(data, budget);
  const row = (label, a, b, display = String) => {
    const change = a == null || b == null || a === b ? '' : b < a ? 'good' : 'danger';
    return (
      '<tr><td>' +
      label +
      '</td><td>' +
      (a == null ? '—' : display(a, false)) +
      '</td><td class="' +
      change +
      '">' +
      (b == null ? '—' : display(b, true)) +
      '</td></tr>'
    );
  };
  dialog(
    'Timing comparison',
    '<p>Using a ' +
      fmt(budget) +
      ' wait budget and a ' +
      fmt(limit) +
      ' cycle limit.</p>' +
      '<table><thead><tr><th>Metric</th><th>' +
      esc(title) +
      (trace.synthetic ? ' (sample)' : '') +
      '</th><th>' +
      esc(name) +
      (data.synthetic ? ' (sample)' : '') +
      '</th></tr></thead>' +
      row('Peak wait', result.waits[0]?.us, b.waits[0]?.us, fmt) +
      row('Over budget', result.overruns.length, b.overruns.length) +
      row('Peak cycle', peak(loop) || null, (other && peak(other)) || null, fmt) +
      row(
        'Late cycles',
        loop.all.length ? loop.late.length / loop.all.length : null,
        other?.all.length ? other.late.length / other.all.length : null,
        (_, second) => {
          const ref = second ? other : loop;
          return ref.late.length + ' / ' + ref.all.length;
        },
      ) +
      '</table><p>Cycle comparison matches ' +
      esc(loop.lane.name) +
      ' · T' +
      loop.lane.tid +
      ' by process name and thread ID. ' +
      (!other ? 'No unique match in the second trace.' : '') +
      '</p>' +
      '<p>Capture lengths are ' +
      fmt(trace.duration) +
      ' and ' +
      fmt(data.duration) +
      '. Compare equivalent workloads. ' +
      esc(data.warnings.join(' ')) +
      '</p>' +
      '<div class="tools"><button id="back">Choose another</button><button class="solid" id="use">Open second trace</button></div>',
  );
  $('back').onclick = () => openFile('compare');
  $('use').onclick = () => {
    offset = 0;
    closeDialog();
    loadTrace(data, name, index);
    if (other) {
      laneIndex = other.lane.key;
      update();
    }
  };
}
$('guide').onclick = () => {
  dialog(
    'Capture guide',
    '<h3>1. Record a short control run</h3><p>On a QNX 8.0 test target or QEMU guest, use an authorized root shell. Run only one tracing session. Start the workload first.</p><pre>' +
      tf.capture +
      '</pre>' +
      '<h3>2. Convert to readable events</h3><p>Copy /tmp/run.kev to your host as run.kev. In an activated QNX SDP 8.0 shell, run</p><pre>' +
      tf.convert +
      '</pre>' +
      '<h3>3. Import and inspect</h3><p>Open run.txt here. Choose the periodic fan or pump thread in Limits. Set the cycle limit and wait budget from your design. Use the cycle check only for one sleep per iteration.</p>' +
      '<details><summary>How to read the timeline</summary><p>Green marks CPU execution. Blue shows runnable time. Purple covers SEND and REPLY. Gold marks mutex waits. Striped coral overrides color for waits above budget. Gaps can be sleep, other states or incomplete data.</p><p>Click a bar for evidence or drag to zoom. Use + and − to change scale, 0 to reset. Click a thread name for its state totals.</p></details>' +
      '<div class="tools"><button class="solid" id="openFromGuide">Import trace</button></div>',
  );
  $('openFromGuide').onclick = () => openFile('open');
};
loadSample(0);
new ResizeObserver(draw).observe($('rows'));
document.fonts.ready.then(draw);
