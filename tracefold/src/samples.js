// Authored timing scenarios, in microseconds. No hardware measurements.
const Samples = (() => {
  const scenarios = [
    ['Air handler 01', 'ahu', 'Supply fan · slow reply'],
    ['Air handler 01 · revised', 'revised', 'Supply fan · shorter waits'],
    ['Chilled water pump', 'pump', 'Pump drive · CPU contention'],
  ];
  function make(index = 0) {
    const revised = index === 1;
    const pump = index === 2;
    const names = pump
      ? [
          'flow_read',
          'supply_temp',
          'valve_ctrl',
          'heat_meter',
          'pump_drive',
          'vfd_read',
          'bacnet_tx',
          'historian',
        ]
      : [
          'pressure_io',
          'fan_ctrl',
          'zone_bus',
          'airflow',
          'damper_io',
          'temp_read',
          'bacnet_tx',
          'historian',
        ];
    const events = [],
      cpu = [0, 1, 2, 3, 0, 1, 2, 3],
      pid = (i) => 12297 + i * 4097;
    const codes = { r: 'RUNNING', q: 'READY', p: 'REPLY', m: 'MUTEX', s: 'SEND', z: 'NANOSLEEP' };
    const add = (i, t, body) => events.push([t, cpu[i], body]);
    names.forEach((name, i) => {
      add(i, 0, 'PROCESS:PROCCREATE_NAME ppid:1 pid:' + pid(i) + ' name:/bin/' + name);
      add(i, 0, 'THREAD:THCREATE pid:' + pid(i) + ' tid:1');
    });
    const loop = pump ? 4 : 1;
    add(loop, 0, 'THREAD:THNANOSLEEP pid:' + pid(loop) + ' tid:1');
    function burst(i, t, spec) {
      for (const part of [...spec.split(' '), 'z0']) {
        add(i, t, 'THREAD:TH' + codes[part[0]] + ' pid:' + pid(i) + ' tid:1');
        t += Number(part.slice(1));
      }
    }
    for (let n = 0; n < 8; n++) {
      const t = n * 5000;
      burst(0, t + 120, ['q240 r1080 p670 r410', 'q420 r890 m650 r530', 'q170 r1420 p440 r280'][n % 3]);
      if (n !== 5 && !(pump && n === 6))
        burst(4, t + 2710, ['q330 r1040', 'q530 r740 p420 r300', 'q260 r1200'][n % 3]);
      burst(5, t + 3150, ['q180 r700 s480 r240', 'q440 r960', 'q380 r620 m450 r300'][n % 3]);
      burst(3, t + 220, ['q350 r1440 m670 r360', 'q310 r2340', 'q600 r1000 p710 r390'][n % 3]);
      burst(7, t + 3080, ['q440 r1080', 'q170 r520 p430 r490', 'q420 r890'][n % 3]);
    }
    const a = revised || pump;
    burst(1, 710, 'r850 p1250 r310');
    burst(1, 5290, 'q340 r910 p920 r360');
    burst(1, 10430, 'r1320 s330 p580 r310');
    burst(1, 15200, 'q260 r940 p' + (a ? '840' : '4820') + ' r810');
    if (a) burst(1, 20500, 'q340 r910 p920 r360');
    burst(1, 25540, 'q270 r700 p1140 r290');
    burst(1, 30500, 'r1110 m740 r450');
    burst(1, 35310, 'q220 r920 p1020 r450');
    burst(2, 1400, 'q540 r970 m' + (a ? '690' : '2860') + ' r850');
    burst(2, 9090, 'r1170 p870 r480');
    burst(2, 13330, 'q420 r1310');
    burst(2, 17600, 'q260 r1750 m470 r920');
    burst(2, 24340, 'q330 r1330 p760 r610');
    burst(2, 30060, 'r1720 m430 r340');
    burst(2, 35280, 'q220 r800');
    burst(4, 27490, 'q' + (pump ? '5310' : revised ? '460' : '2400') + ' r460');
    burst(6, 460, 'r540');
    burst(6, 7270, 'q350 r690 s510 r240');
    burst(6, 11660, 'q300 r1020');
    burst(6, 15530, 'r860 p680 r300');
    burst(6, 21670, 'q240 r1380 p650 r230');
    burst(6, 28050, 'q210 r1030');
    burst(6, 33000, 'r420 s' + (a ? '710' : '2180') + ' p790 r520');
    burst(6, 38110, 'q400 r890');
    add(0, 40000, 'CONTROL:TIME msb:0x00000001, lsb(offset):0x02625a00');
    const lines = [
      '-- SYNTHETIC TEACHING FIXTURE --',
      'TRACE_SYNTHETIC:: TRUE',
      'TRACE_CYCLES_PER_SEC:: 1000000000',
      'TRACE_CPU_NUM:: 4',
      'TRACE_SYS_RELEASE:: 8.0.0',
      'TRACE_MACHINE:: x86_64',
      '-- KERNEL EVENTS --',
    ];
    for (const [t, c, body] of events.sort((a, b) => a[0] - b[0])) {
      lines.push(
        'c:0x' + (0x100000000 + t * 1000).toString(16).padStart(16, '0') + ' CPU:0' + c + ' ' + body,
      );
    }
    return lines.join('\n') + '\n';
  }
  return { scenarios, make };
})();
if (typeof module !== 'undefined') module.exports = Samples;
