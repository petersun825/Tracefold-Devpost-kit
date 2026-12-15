'use strict';

// A separate pair of traces keeps the demo independent of the user's imported data and settings.
(() => {
  const runs = [0, 1].map((i) => tf.read(Samples.make(i)));
  const fans = runs.map((run) => run.lanes.find((lane) => lane.name === 'fan_ctrl'));
  const baseline = tf.cycles(fans[0], 5000);
  const incident = baseline.late[0];
  const wait = incident.peak;
  const plot = $('cyclesPlot');
  plot.setAttribute(
    'aria-label',
    'Control cycles in milliseconds, 5 ms limit. ' +
      baseline.all.map((c, i) => 'Cycle ' + (i + 1) + ' took ' + ms(c.us)).join('. '),
  );
  plot.innerHTML =
    '<div class="deadline"><span>5 ms</span></div>' +
    baseline.all
      .map(
        (c, i) =>
          '<div class="cycleBar' +
          (c === incident ? ' missed' : '') +
          '" style="height:' +
          c.us / 80 +
          '%"><b>' +
          ms(c.us) +
          '</b><span>' +
          (i + 1) +
          '</span></div>',
      )
      .join('');
  $('lateNote').innerHTML =
    '<strong>Cycle 4</strong> took ' +
    fmt(incident.us) +
    ', exceeding the deadline by <strong>' +
    fmt(incident.us - baseline.limit) +
    '.</strong>';
  $('waitTitle').textContent = fmt(wait.us) + ' waiting for a reply';
  $('waitExplanation').textContent =
    'The reply wait took ' +
    Math.round((100 * wait.us) / incident.us) +
    '% of the ' +
    fmt(incident.us) +
    ' cycle.';
  const states = { READY: 'Ready for CPU', RUNNING: 'Running', REPLY: 'Waiting for reply' };
  for (const s of fans[0].spans.filter((s) => s.start >= incident.start && s.end <= incident.end)) {
    const color = tones[type(s.state)];
    $('stateStrip').insertAdjacentHTML(
      'beforeend',
      '<div style="background:' + color + ';flex:' + s.us + '"></div>',
    );
    $('stateKey').insertAdjacentHTML(
      'beforeend',
      '<div class="stateEntry" style="--stateColor:' +
        color +
        '"><span>' +
        states[s.state] +
        '</span><b class="mono">' +
        fmt(s.us) +
        '</b></div>',
    );
  }
  function compareRuns() {
    const us = Math.round($('testLimit').valueAsNumber * 1000);
    const checks = fans.map((lane) => tf.cycles(lane, us));
    $('limitValue').textContent = fmt(us);
    $('testLimit').setAttribute('aria-valuetext', fmt(us));
    $('testVerdict').textContent = checks[1].late.length
      ? 'Both runs miss the limit'
      : checks[0].late.length
        ? 'Only the revised run passes'
        : 'Both runs pass';
    $('runCompare').innerHTML = checks
      .map((check, i) => {
        const late = check.late.length;
        return (
          '<div class="testRow" style="--resultColor:var(' +
          (late ? '--red' : '--mint') +
          ')"><div class="rowLabel"><b>' +
          (i ? 'Revised' : 'Original') +
          '</b><span>' +
          late +
          ' of ' +
          check.all.length +
          ' late</span></div><div class="peakBar"><div style="width:' +
          peak(check) / 80 +
          '%"></div><i style="left:' +
          us / 80 +
          '%"></i></div><span class="mono">' +
          fmt(peak(check)) +
          '</span></div>'
        );
      })
      .join('');
  }
  const fields = [...$('estimates').querySelectorAll('input')];
  const usd = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
  function estimate() {
    const valid = fields.every((field) => field.validity.valid);
    const [cases, minutes, rate] = fields.map((field) => field.valueAsNumber);
    const hours = (cases * minutes * 12) / 60;
    $('dollars').textContent = valid ? usd.format(hours * rate) : '—';
    $('hours').textContent = valid
      ? hours.toLocaleString('en-US', { maximumFractionDigits: 2 }) +
        (hours === 1 ? ' hour' : ' hours') +
        ' per year'
      : 'Use values from 0 to 10,000 and whole cases.';
  }

  const steps = [...$('steps').children];
  const panels = document.querySelectorAll('.storyStep');
  const actions = ['Inspect cycle 4', 'Compare runs', 'Estimate impact', 'Open analyzer'];
  const voice = $('tourVoice');
  const tracks = $('recordings').content.querySelectorAll('source');
  // Cue times are relative to each recording, in seconds.
  const captions = [
    [
      [0.2, 'Welcome to Tracefold,'],
      [1.78, 'a QNX timing analyzer for building controls.'],
      [5.38, "Imagine you're commissioning an office building, and the supply fan updates late."],
      [9.9, 'These bars show seven cycles from a synthetic trace.'],
      [13.22, 'Cycle 4 crosses the 5 ms limit. Let’s open it.'],
    ],
    [
      [0.17, 'Each color shows what the fan controller was doing.'],
      [3.19, 'It spent 4.82 ms waiting for a reply.'],
      [7.11, 'That’s 71% of the cycle.'],
      [9.37, 'The service already had the request.'],
      [11.7, 'Check what it did before answering.'],
      [13.86, 'You can open the original events to verify the timing.'],
    ],
    [
      [0.17, 'Now compare two synthetic runs using the same limit.'],
      [3.91, 'In the revised example, the longest cycle takes 2.85 ms.'],
      [9.07, 'All eight cycles finish on time.'],
      [11.24, 'Move the limit to test a stricter requirement.'],
      [13.81, 'The data stays the same.'],
    ],
    [
      [0.14, 'What could faster diagnosis be worth?'],
      [2.5, 'If eight investigations per month each take 45 fewer minutes,'],
      [6.82, 'that frees 72 engineering hours a year.'],
      [9.68, 'At $100 an hour, that’s $7,200 in staff time.'],
      [14.06, 'These are example assumptions.'],
      [16.2, 'Replace them with your own, then open the analyzer.'],
    ],
  ];
  let index = 0;
  let playing = false;
  let finished = false;
  function subtitle() {
    if (!playing) return;
    const current = captions[index].filter(([time]) => time <= voice.currentTime).pop();
    $('spoken').textContent = (current || captions[index][0])[1];
    if (voice.duration)
      $('narrate').style.setProperty('--progress', (100 * voice.currentTime) / voice.duration + '%');
  }
  voice.ontimeupdate = subtitle;
  function showControl() {
    $('spoken').hidden = !playing;
    $('narrate').classList.toggle('listening', playing);
    if (playing) subtitle();
    $('narrate').innerHTML =
      icon(playing ? 'pause' : finished ? 'loop' : 'play') +
      (playing
        ? 'Pause tour'
        : finished
          ? 'Replay tour'
          : voice.currentTime > 0
            ? 'Resume tour'
            : 'Play tour');
  }
  function stop(reset = false) {
    playing = false;
    voice.pause();
    if (reset) {
      finished = false;
      if (voice.hasAttribute('src')) voice.currentTime = 0;
    }
    showControl();
  }
  function play() {
    playing = true;
    showControl();
    voice.play().catch((error) => {
      if (error.name === 'AbortError') return;
      stop();
      $('tourStatus').textContent = 'Audio unavailable. Continue with the step buttons.';
    });
  }
  function go(i, auto = false) {
    stop(true);
    if (i === steps.length) return openAnalyzer();
    index = i;
    for (const [j, button] of steps.entries()) {
      panels[j].hidden = j !== i;
      if (i === j) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
    $('prevStep').disabled = i === 0;
    $('nextStep').innerHTML = actions[i] + icon('next');
    $('tourHint').textContent = 'Step ' + (i + 1) + ' of ' + steps.length;
    $('tourStatus').textContent =
      i === 3
        ? 'Narration assumes 8 cases, 45 minutes and $100 per hour'
        : i === 2
          ? 'Narration assumes a 5 ms limit'
          : '70-second guided tour · Sound optional';
    voice.src = tracks[i].getAttribute('src');
    panels[i].querySelector('h1').focus({ preventScroll: true });
    window.scrollTo(0, 0);
    if (auto) play();
  }
  voice.onended = () => {
    if (!playing) return;
    if (index + 1 < steps.length) go(index + 1, true);
    else {
      stop();
      finished = true;
      showControl();
    }
  };
  $('narrate').onclick = () => {
    if (playing) stop();
    else if (finished) go(0, true);
    else play();
  };
  $('rawEvents').onclick = () => {
    stop();
    evidence(wait, runs[0]);
  };
  $('testLimit').oninput = () => {
    stop();
    compareRuns();
  };
  $('resetLimit').onclick = () => {
    $('testLimit').value = '5';
    compareRuns();
  };
  $('estimates').oninput = () => {
    stop();
    estimate();
  };
  $('resetCost').onclick = () => {
    for (const f of fields) f.value = f.defaultValue;
    estimate();
  };
  $('prevStep').onclick = () => go(index - 1);
  $('nextStep').onclick = () => go(index + 1);
  steps.forEach((button, i) => (button.onclick = () => go(i)));
  function openAnalyzer() {
    stop(true);
    $('tour').hidden = $('tourTools').hidden = true;
    $('analyzer').hidden = $('analyzerTools').hidden = false;
    $('skipTour').innerHTML = 'Return to analyzer ' + icon('exit');
    actions[3] = 'Return to analyzer';
    draw();
    window.scrollTo(0, 0);
    $('switch').focus({ preventScroll: true });
  }
  function start() {
    $('analyzer').hidden = $('analyzerTools').hidden = true;
    $('tour').hidden = $('tourTools').hidden = false;
    $('tip').hidden = true;
    go(0);
  }
  $('startTour').onclick = start;
  $('skipTour').onclick = openAnalyzer;
  $('equipment').addEventListener('openGuide', () => stop());
  window.addEventListener('keydown', (event) => {
    if (
      $('tour').hidden ||
      $('dialog').open ||
      $('equipment').open ||
      event.target.matches('input') ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    if (event.key === 'ArrowRight') go(index + 1);
    if (event.key === 'ArrowLeft' && index > 0) go(index - 1);
    if (event.key === 'Escape') openAnalyzer();
  });
  compareRuns();
  estimate();
  if (location.hash === '#analyzer') openAnalyzer();
  else start();
})();
