# Tracefold

**Tracefold shows where a QNX 8.0 building controller spent its time when a control cycle ran late.** Drop in a text export from `traceprinter`, pick a periodic thread and follow the longest wait back to its kernel events.

**[▶ Launch the live demo](https://petersun825.github.io/Tracefold-Devpost-kit/)** · [Equipment guide](https://petersun825.github.io/Tracefold-Devpost-kit/#equipment) · [Open the analyzer](https://petersun825.github.io/Tracefold-Devpost-kit/#analyzer) · [Download the offline demo (ZIP)](https://github.com/petersun825/Tracefold-Devpost-kit/raw/refs/heads/main/Tracefold-demo.zip)

[![Open the Tracefold analyzer showing a 4.82 ms reply wait](docs/dashboard.png)](https://petersun825.github.io/Tracefold-Devpost-kit/#analyzer)

A fan controller asks a service for a pressure reading. The fan update runs late. Was the controller waiting for a receiver, waiting for a reply or ready to run but off the CPU? Each observation leads to a different investigation.

Tracefold is a **Linux host tool** for the QNX Global Hackathon, Developer Tooling & Host Tools category. The browser and CLI share a single analysis engine. GitHub Pages serves the static demo. The browser analyzes traces locally without uploading them. No API key or backend service is required.

## Watch the demonstration

[Watch the 2:17 walkthrough](https://petersun825.github.io/Tracefold-Devpost-kit/watch/) or [play the 1:19 trailer](https://petersun825.github.io/Tracefold-Devpost-kit/watch/?cut=trailer). Both include English captions. In the walkthrough, use the chapter list to jump to the QNX microkernel, inspect the two original thread events, check a hypothetical gateway or review the host import steps. The recording uses synthetic data. The optional target capture and live SDK decoding remain unverified.

## Start the guided demo

[Open Tracefold on GitHub Pages](https://petersun825.github.io/Tracefold-Devpost-kit/) and choose **Play tour**. No download, account or QNX installation is required.

The 70-second walkthrough includes synthesized narration and on-screen captions. You can also use the four step buttons or the left and right arrow keys. The tour opens with a synthetic fan trace. Inspect the late cycle, open its two original events, lower the retest limit to 2.5 ms and edit the estimate in **Impact**.

Select **Open analyzer** or press Escape to exit the tour at any time. To start in the analyzer directly, append `#analyzer` to the URL. **Guided demo** reopens the walkthrough without replacing an imported trace. The standalone build includes its own fonts, graphics, narration and sample data.

[![Launch the interactive commissioning walkthrough](docs/onboarding.png)](https://petersun825.github.io/Tracefold-Devpost-kit/)

## Run locally

Open `index.html` in a modern desktop browser. To use the local server with Node.js 18 or newer, run the following from the `tracefold/` directory containing `package.json`.

```sh
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). No package installation is necessary. To produce one portable file, run `npm run build` and open `dist/Tracefold.html`. The build also regenerates the text fixtures.

## Business impact

A commissioning engineer can hand the firmware team a specific time interval and two trace events with the first report. That could reduce the effort of reproducing faults, and a repeatable build check could help catch a regression before rollout.

The **Impact** screen estimates annual engineering capacity from a team's assumptions. At 8 investigations per month and 45 minutes saved per investigation, the calculation is `8 × 45 ÷ 60 × 12 = 72` hours per year. At a loaded hourly cost of $100, that represents $7,200 of staff time. All three inputs are editable. This scenario excludes travel and adoption costs. No customer savings have been measured.

For a pilot, compare similar tickets with and without the tool. For each, sum the engineering minutes spent from initial report to first testable hypothesis, including capture and handoff. Use the difference in average effort as the time input. Check repeat visits separately and account for setup and training before estimating net value.

## Explore the full analyzer

1. Start with **Air handler 01**. The 5 ms active-cycle limit and 2 ms individual wait budget are illustrative.
2. Select **Late cycles**, then **Focus**. Cycle 4 took 6.83 ms. Its largest wait was a 4.82 ms REPLY on `fan_ctrl`.
3. Open **View trace evidence**. The two source lines show where the client entered and left REPLY. Running threads in the same interval are context only.
4. Choose **Compare → Air handler 01 · revised**. Both inputs are synthetic 40 ms examples. The revised example has eight complete cycles within the limit.
5. Use **Import trace** for a text file or another example. Select a thread name to see state totals. Drag a range to zoom, use the slider to pan, or press `+`, `−` and `0` to change scale. Export a JSON report or Markdown summary.

| Fixture | Control thread | Peak active cycle | Late / complete | Longest wait across all threads |
|---|---|---:|---:|---:|
| [Air handler](examples/ahu.txt) | fan_ctrl · 16394:1 | 6.83 ms | 1 / 7 | 4.82 ms REPLY |
| [Revised air handler](examples/revised.txt) | fan_ctrl · 16394:1 | 2.85 ms | 0 / 8 | 1.25 ms REPLY |
| [Chilled water pump](examples/pump.txt) | pump_drive · 28685:1 | 5.77 ms | 1 / 7 | 5.31 ms READY |

The fixtures are generated by [src/samples.js](src/samples.js). They model scheduler events for teaching. The numbers are examples, never hardware measurements or recommended HVAC limits.

## Check a capture in CI

```sh
node cli.js examples/ahu.txt --loop 16394:1 --limit-us 5000 --budget-us 2000 --check
# Expected exit 1. Four waits and one cycle exceed their limits.
node cli.js examples/revised.txt --loop 16394:1 --check
# Expected exit 0.
node cli.js examples/ahu.txt --pid 16394 --loop 16394:1 --json > fan.report.json
```

| Option | Meaning |
|---|---|
| `--budget-us N` | Flag each completed READY, SEND, REPLY or MUTEX interval strictly longer than N µs. Default 2000. |
| `--pid PID` | Restrict wait analysis to this process. The default covers all processes. |
| `--loop PID:TID` | Enable the periodic cycle check for one observed thread. |
| `--limit-us N` | Active-cycle limit in µs. Default 5000. Requires `--loop`. |
| `--json` | Print a structured report with evidence line numbers and cycle details. |
| `--check` | Return 1 on a limit violation, 0 on a clean check, 2 for invalid or inconclusive input. Without this flag, valid reports return 0. |

A check needs full cycle timestamps and at least one completed wait in scope. A selected loop also needs at least one complete iteration. Review boundary warnings. A passing check only covers completed intervals in the supplied window.

## Identify the controller and kernel

Open the [Equipment guide](https://petersun825.github.io/Tracefold-Devpost-kit/#equipment) from the tour or analyzer. **Browse all manufacturers and models** compares Carrier, Trane, Daikin Applied, Johnson Controls / YORK and Siemens. The [catalog and decision logic](src/equipment.js) include product references and a separate path for custom controllers. The page works offline. Following manufacturer links requires internet access.

The model describes the equipment. The installed controller determines which operating system runs the control sequence. For example, Carrier documents both TruVu MPC and UC Open XP for the [39MN and 39MW](https://www.carrier.com/us/en/commercial/airside/39m/). The [TruVu MPC manual, page 33](https://brandportal.carrier.com/asset/07215bc4-13b2-4a69-a935-356f79d51d56/39M-34SI.pdf#page=33) specifies Linux startup. That finding applies only to the documented MPC option. The guide leaves the OS unknown for all other entries until you supply installation details. None of the listed hardware has been tested with Tracefold.

1. Identify the device that runs the code you want to measure. Check the board and firmware against the vendor’s documentation. On an authorized QNX test system, `uname -a` reports the release.
2. Choose **Controller** or **Separate gateway** and supply the verified OS. An instrumented QNX 8.0 gateway can reveal how its own threads respond to a request. It cannot show a remote fan controller’s internal scheduling. BACnet points and Modbus trends contain no QNX thread transitions.
3. For QNX 8.0, choose the available data. The guide offers capture instructions for missing events, conversion steps for binary recordings, or text import. A successful import only establishes that Tracefold can parse that file.

The [QNX microkernel](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.sys_arch/topic/kernel.html) schedules threads and provides timers and interprocess messaging. QNX OS 8.0 ships [`procnto-smp-instr`](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.utilities/topic/p/procnto.html) with [kernel instrumentation](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.sys_arch/topic/trace.html). In the synthetic fan example the client enters REPLY at 16.40 ms and resumes at 21.22 ms. Its 4.82 ms wait is observable even though the cause of that delay remains unknown.

## Use QNX 8.0 data

The host UI and CLI run without a QNX installation. For a new capture, use the following setup.

- **Target** — QNX OS 8.0 on an x86_64 QEMU guest or supported hardware. Use a test system with synchronized cycle counters, an instrumented kernel and permission to run `tracelogger` as root.
- **Host** — Linux with activated QNX SDP 8.0 tools for `traceprinter` and the optional C workload. The host analyzer uses a current Chromium browser or Node.js 18+.
- **Optional build** — Source the SDP environment script, then run `make -C qnx`. This invokes `qcc -Vgcc_ntox86_64`. For a supported 64-bit Arm target use `make -B -C qnx VARIANT=gcc_ntoaarch64le`. Copy `qnx/reply_lab` to an executable location on the guest and run `./reply_lab slow` or `./reply_lab fast`.

On the target, start the workload, then record one second from a second shell. Use a fresh filename and only one tracing session.

```sh
tracelogger -s 1 -F 1 -F 2 -F 6 -F 7 -f /tmp/run.kev
```

Transfer the file to the SDP host as `run.kev`. Keep the header. The format requests 64-bit hexadecimal cycle timestamps to avoid low-word ambiguity.

```sh
traceprinter -f run.kev -p 'c:0x%016c CPU:%02C %-16Z:%-18z' -o run.txt
node cli.js run.txt
```

With the licensed decoder on your PATH, the CLI can also launch it directly. Run `node cli.js run.kev --json` from an activated SDP host shell. This uses an argument array and reads the printer output into memory. Its source line numbers refer to the equivalent text export. The adapter was tested with a stand-in process response. Live SDK decoding remains to be verified.

Open `run.txt` in the UI. In **Limits** choose your client thread and set budgets from the controller design. For detailed steps, expected results and troubleshooting, follow the [QNX 8.0 codelab](docs/CODELAB.md).

## How it works

- [src/trace.js](src/trace.js) reads `TRACE_CYCLES_PER_SEC`, CPU IDs, process name records and QNX `THREAD:TH*` transitions. It subtracts the initial 64-bit counter using BigInt before converting to relative microseconds. CPU migration preserves PID/TID identity. It rejects backwards timestamps and separates reused IDs when a new THCREATE is observed.
- `cycles()` brackets active work between a wake from THNANOSLEEP into READY or RUNNING and the next THNANOSLEEP. Use it only if the worker sleeps once per iteration. It excludes sleep time and cannot measure periodic release jitter or skipped activations. For other workers, use the wait analysis alone.
- `analyze()` checks individual waits separately. SEND is the interval before receipt. REPLY starts once a message is received. A client can skip SEND when a receiver is already available. READY is time waiting to be dispatched. MUTEX is a lock wait. An idle server in RECEIVE is expected and excluded.
- `overlap()` intersects the selected interval with observed RUNNING spans. These can include interrupt time. A thread trace alone does not identify the specific server, lock owner or root cause.
- [qnx/reply_lab.c](qnx/reply_lab.c) uses a private QNX channel, a side-channel connection and synchronous MsgSend / MsgReceive / MsgReply. It simulates a pressure service without touching any building hardware.
- [src/app.js](src/app.js) renders high-DPI canvas tracks and links each selection to original source lines. Timeline filters only change the view. Comparison matches one process name and TID across inputs.

## Verification and limits

```sh
npm test
# Optional browser suite, with npm start running and Python Playwright + Chromium installed
python tests/browser.py
```

The host tool was exercised on Linux with Node.js 24 and Chromium. The parser was also checked against the legacy-format excerpt in the QNX 8.0 utility reference. No actual QNX 8.0 target or licensed SDK was available during development. The optional C workload and live trace workflow remain unverified on QNX. The demo runs the Linux tool with explicitly labeled synthetic input.

Each text file is limited to 32 MiB. Shorten busy captures before conversion. The browser accepts converted text only. Use the documented cycle format, since custom microsecond layouts are unsupported. Short default counters require CONTROL:TIME anchors and are for exploration only. Traces with lost events, clock skew or truncated headers can lead to invalid conclusions. Gaps on the chart may be sleep, other states, or an incomplete interval. Validate findings with repeated captures. Use this tool for development diagnostics only. It cannot certify real-time performance or control actuators.

## References and licensing

[QNX tracelogger](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.utilities/topic/t/tracelogger.html) · [traceprinter](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.utilities/topic/t/traceprinter.html) · [MsgSend](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/m/msgsend.html) · [QNX Everywhere](https://qnx.software/en/developers/get-started/qnx-everywhere)

The guided demo in [src/tour.js](src/tour.js) uses the shared analysis engine on separate synthetic traces. Its editable business estimate uses the three form inputs only. The dashboard and tour screenshots show synthetic data. AI tools assisted implementation, design, documentation, sample generation and media. The four audio files in `assets/tour/` are original scripted narration synthesized locally using Kokoro-82M and the af_heart voice. No model or voice weights are distributed.

Original code and graphics are licensed under [MIT](LICENSE). Bundled Geist and Geist Mono Latin variable fonts come from Fontsource 5.3.1 under the SIL Open Font License. See [Geist](assets/geist-LICENSE.txt) and [Geist Mono](assets/geist-mono-LICENSE.txt). No QNX software or SDK files are bundled.
