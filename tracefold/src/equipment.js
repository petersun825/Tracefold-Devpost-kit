'use strict';
(() => {
  // Manufacturer references identify models and options. Only a controller-specific
  // OS reference can supply a default kernel. A model number never establishes QNX support.
  const carrier = 'https://www.carrier.com/us/en/commercial/airside/';
  const trane =
    'https://www.trane.com/commercial/north-america/us/en/products-systems/airside-equipment/performance-air-handlers/';
  const daikin = 'https://www.daikinapplied.com/products/air-handlers/';
  const jci = 'https://www.johnsoncontrols.com/hvac-equipment/air-handling-units';
  const fanManual = [
    'MicroTech 4 manual, p. 33',
    'https://tahoeweb.daikinapplied.com/api/general/DownloadDocumentByName/media/OM%201329-3_051126.pdf/#page=33',
  ];
  const fanNote =
    'For the MicroTech 4 EC fan array option, look under About This Array → Main BSP. Ask Daikin to identify the OS behind that version. The array and main air handler may use different controllers.';
  const units = {
    Carrier: [
      {
        model: '39MN / 39MW · TruVu MPC',
        title: 'AERO 39M · Linux documented',
        note: 'Carrier lists the 39MN for indoor use and the 39MW for outdoors. Its TruVu MPC manual describes Linux starting up. This applies only to that controller option. The exact kernel version is unspecified.',
        url: carrier + '39m/',
        manual: [
          '39M-34SI, p. 33',
          'https://brandportal.carrier.com/asset/07215bc4-13b2-4a69-a935-356f79d51d56/39M-34SI.pdf#page=33',
        ],
        os: 'linux',
      },
      {
        model: '39MN / 39MW · UC Open XP',
        title: 'AERO 39M · UC Open XP',
        note: 'Carrier also lists UC Open XP controls for the 39M. Check the installed board and firmware with the controls team. The TruVu MPC operating system does not establish which OS this option runs.',
        url: carrier + '39m/',
      },
      {
        model: '39L · Low profile',
        title: 'AERO 39L · Indoor air handler',
        note: 'Find the controller that reads supply pressure and commands fan speed in the controls submittal. Ask the integrator for its board model, operating system and trace access.',
        url: carrier + '39l/',
      },
      {
        model: '39S · 39SH / 39SV / 39SM / 39SR',
        title: 'AERO 39S · Compact air handlers',
        note: '39SH is indoor horizontal, 39SV indoor vertical, 39SM indoor modular and 39SR outdoor. These codes describe the enclosure. Identify the controller running the fan sequence separately.',
        url: carrier + '39s/',
      },
      {
        model: '39CC · Custom',
        title: 'AERO 39CC · Custom air handler',
        note: 'Use the project’s controls drawings to find the processor that runs the fan loop. A local drive and a supervisory controller may run different operating systems.',
        url: carrier + '39cc/',
      },
      {
        model: '39DC · Data center',
        title: '39DC · Data center air handler',
        note: 'Check which controller coordinates airflow. Its timing data can only describe the code on that processor, even if it commands several fans.',
        url: carrier + '39dc/',
      },
    ],
    Trane: [
      {
        model: 'UCCA · Climate Changer',
        title: 'UCCA · Symbio 500',
        note: 'Trane documents a factory-mounted Symbio 500 controller. Confirm the installed hardware revision, OS and whether a developer can export kernel events.',
        url: trane + 'ucca.html',
      },
      {
        model: 'CSAA / PSCA · Climate Changer',
        title: 'Semi-custom · Optional Symbio 500',
        note: 'Check the submittal for the optional factory-mounted Symbio 500 or a field controller. Identify which one runs the supply fan sequence before checking its OS.',
        url: trane + 'csaa.html',
      },
    ],
    'Daikin Applied': [
      {
        model: 'CAH / CAC · Vision',
        title: 'Vision · Indoor air handler',
        note: fanNote,
        url: daikin + 'vision',
        manual: fanManual,
      },
      {
        model: 'OAH / OAC · Skyline',
        title: 'Skyline · Outdoor air handler',
        note: fanNote,
        url: daikin + 'skyline',
        manual: fanManual,
      },
    ],
    'Johnson Controls': [
      {
        model: 'AMI · Modular',
        title: 'AMI · Modular air handler',
        note: 'Use the controls schedule to identify the installed automation controller and ask for the firmware version. A modular unit designation alone cannot establish the OS.',
        url: jci + '/ami-modular-units',
      },
      {
        model: 'YORK Solution',
        title: 'YORK Solution · Air handler',
        note: 'Trace the supply fan command back to the controller running the control sequence. Ask the project integrator to confirm the OS and trace export options for that device.',
        url: jci,
      },
      {
        model: 'YORK MC · CRAH',
        title: 'MC · Computer room air handler',
        note: 'Check whether fan logic runs in the room controller or on the unit. For timing analysis you need a trace captured on the processor running that code.',
        url: jci,
      },
    ],
    Siemens: [
      {
        model: 'Desigo PXC4 / PXC5 / PXC7',
        title: 'Desigo PXC · Automation controllers',
        note: 'These building automation controllers can run HVAC sequences. Check which PXC runs yours and ask Siemens about the OS and tracing for its exact firmware.',
        url: 'https://www.siemens.com/en-us/products/desigo/pxc/',
      },
    ],
    'Other or custom': [
      {
        model: 'Field-installed controller',
        title: 'Custom controls or retrofit',
        note: 'Follow the control sequence to the board running it. Verify its OS from the system image or vendor documentation. For a custom QNX 8.0 build, confirm that kernel instrumentation is available.',
      },
    ],
  };

  const guide = $('equipment');
  const maker = $('maker');
  const unit = $('unit');
  const os = $('kernel');
  const capture = $('captureKind');
  const action = $('equipmentAction');
  const selectedUnit = () => units[maker.value][unit.selectedIndex];
  const isGateway = () => $('gateway').getAttribute('aria-pressed') === 'true';

  function verdict() {
    if (os.value === 'unknown')
      return [
        'Confirm the operating system',
        'Ask the controls engineer for the board model, firmware and OS version. Check whether it runs QNX OS 8.0 and permits kernel tracing.',
      ];
    if (os.value !== 'qnx')
      return [
        'No direct QNX 8.0 trace',
        isGateway()
          ? 'Tracefold needs QNX 8.0 thread events from the gateway itself.'
          : 'Tracefold cannot read kernel events from this controller. If a separate QNX gateway handles requests, check that device instead.',
      ];
    switch (capture.value) {
      case 'trend':
        return [
          'A kernel trace is required',
          'Building network logs show values and messages. They cannot tell you when a thread was waiting for a CPU or a reply.',
          'guide',
        ];
      case 'kev':
        return [
          'Convert the recording first',
          'Use QNX SDP 8.0 traceprinter to convert the .kev file to text with cycle timestamps and thread events. The browser accepts text only.',
          'guide',
        ];
      case 'text':
        return [
          'Candidate for text import',
          'Try the export with its clock header, CPU IDs, timestamps and THREAD events. An import checks the file format only.',
          'import',
        ];
      default:
        return [
          'Check access to kernel events',
          'On an authorized test system, confirm an instrumented QNX 8.0 kernel and permission to run tracelogger. Export the recording with traceprinter.',
          'guide',
        ];
    }
  }

  function updateResult() {
    const [heading, note, next] = verdict();
    $('captureRow').hidden = os.value !== 'qnx';
    $('fitHeading').textContent = heading;
    $('fitNote').textContent = note + (isGateway() ? ' Only the gateway’s own threads are visible.' : '');
    $('fitResult').dataset.state = next || os.value;
    action.hidden = !next;
    action.textContent = next === 'import' ? 'Import trace' : 'Open capture guide';
    action.onclick = () => {
      if (!next) return;
      guide.close();
      if ($('analyzer').hidden) $('skipTour').click();
      $(next).click();
    };
  }

  function selectDevice(gateway) {
    $('controller').setAttribute('aria-pressed', String(!gateway));
    $('gateway').setAttribute('aria-pressed', String(gateway));
    const documented = !gateway && selectedUnit().os;
    os.value = documented || 'unknown';
    os.disabled = Boolean(documented);
    capture.value = 'none';
    updateResult();
  }

  function showUnit() {
    const item = selectedUnit();
    $('unitName').textContent = item.title;
    $('unitNotes').textContent = item.note;
    const sources = $('unitSources');
    sources.replaceChildren();
    if (item.url) {
      const references = [['Product page', item.url]];
      if (item.manual) references.push(item.manual);
      for (const [label, url] of references) {
        const a = document.createElement('a');
        a.textContent = label;
        a.insertAdjacentHTML('beforeend', icon('exit'));
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        sources.append(a);
      }
    }
    selectDevice(false);
  }

  function showMaker(index = 0) {
    unit.replaceChildren(...units[maker.value].map(({ model }) => new Option(model)));
    unit.selectedIndex = index;
    showUnit();
  }

  for (const [brand, options] of Object.entries(units)) {
    options.forEach((item, index) => {
      if (!item.url) return;
      const row = document.createElement('button');
      const status = item.os === 'linux' ? 'Linux' : 'OS unknown';
      row.innerHTML =
        '<span>' +
        esc(brand) +
        '</span><b>' +
        esc(item.model) +
        '</b><small>' +
        status +
        '</small>' +
        icon('next');
      row.onclick = () => {
        maker.value = brand;
        showMaker(index);
        $('modelList').open = false;
        unit.focus({ preventScroll: true });
        guide.scrollTop = 0;
      };
      $('modelRows').append(row);
    });
  }
  maker.replaceChildren(...Object.keys(units).map((name) => new Option(name)));
  maker.onchange = () => showMaker();
  unit.onchange = showUnit;
  $('controller').onclick = () => {
    if (isGateway()) selectDevice(false);
  };
  $('gateway').onclick = () => {
    if (!isGateway()) selectDevice(true);
  };
  os.onchange = () => {
    capture.value = 'none';
    updateResult();
  };
  capture.onchange = updateResult;
  showMaker();

  for (const link of document.querySelectorAll('#kernelHelp a'))
    link.insertAdjacentHTML('beforeend', icon('exit'));
  function openGuide() {
    if (guide.open) return;
    guide.dispatchEvent(new Event('openGuide'));
    guide.showModal();
    guide.scrollTop = 0;
  }
  $('equipmentButton').onclick = openGuide;
  $('equipmentClose').onclick = () => guide.close();
  guide.onclose = () => {
    if (location.hash === '#equipment') history.replaceState(null, '', location.href.split('#')[0]);
  };
  function followHash() {
    if (location.hash === '#equipment') openGuide();
    else if (guide.open) guide.close();
  }
  window.addEventListener('hashchange', followHash);
  followHash();
})();
