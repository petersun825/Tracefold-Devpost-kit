# Tracefold

Tracefold is a Linux host tool for teams developing building controls on QNX 8.0. It helps engineers trace a missed deadline back to the thread that waited and the kernel events that show how long it waited.

## [▶ Launch the live demo](https://petersun825.github.io/Tracefold-Devpost-kit/)

Open the demo on GitHub Pages in your browser. No download, account or QNX installation is required.

**[Watch the 2:17 walkthrough](https://petersun825.github.io/Tracefold-Devpost-kit/watch/)** · [Watch the 1:19 trailer](https://petersun825.github.io/Tracefold-Devpost-kit/watch/?cut=trailer)

Both videos have English captions. In the walkthrough, jump to **0:24** for the QNX microkernel, **0:46** for the two trace events, **1:01** for the equipment guide or **1:44** for the editable business case.

- **Guided tour** — Choose **Play tour** for a 70-second walkthrough with narration and captions. Investigate a synthetic air handler trace, test a stricter deadline and edit the business impact estimate.
- **[Equipment guide](https://petersun825.github.io/Tracefold-Devpost-kit/#equipment)** — Browse 14 equipment and controller configurations, check the trace source and see what the kernel does.
- **[Open the analyzer](https://petersun825.github.io/Tracefold-Devpost-kit/#analyzer)** — Skip the tour to inspect a timeline, compare traces or export a report. Imported traces stay in your browser.
- **[Download the offline demo (ZIP)](https://github.com/petersun825/Tracefold-Devpost-kit/raw/refs/heads/main/Tracefold-demo.zip)** — Run the same demo without an internet connection.

Click the preview to start the demo. The hosted version was tested in WebKit, the browser engine used by Safari.

[![Launch Tracefold and investigate the late supply fan update in cycle 4](tracefold/docs/onboarding.png)](https://petersun825.github.io/Tracefold-Devpost-kit/)

<details>
<summary><strong>Download the videos and subtitles</strong></summary>

| Video | Download | English captions |
|---|---|---|
| Walkthrough · 2:17 | [MP4](https://petersun825.github.io/Tracefold-Devpost-kit/Tracefold-guided-demo.mp4) | [SRT](Tracefold-guided-demo.en.srt) |
| Trailer · 1:19 | [MP4](https://petersun825.github.io/Tracefold-Devpost-kit/Tracefold-trailer.mp4) | [SRT](Tracefold-trailer.en.srt) |

Both videos use the Linux host tool, synthetic traces, synthesized narration and original sound design. The gateway is a hypothetical configuration. The capture guide shows the commands for a QNX target. The file imported in the video is the bundled [air handler example](tracefold/examples/ahu.txt).

</details>

## Try the investigation

The supply fan controller has 5 ms to finish each update. Cycle 4 took 6.83 ms. Choose **Inspect cycle 4** in the demo to see where the time went.

<details>
<summary><strong>Reveal the finding and check the original events</strong></summary>

The controller spent **4.82 ms** waiting for a reply, about 71% of the cycle. The service had already received the request. A useful next step is to measure what the service did before answering.

Compare [line 132](tracefold/examples/ahu.txt#L132) with [line 161](tracefold/examples/ahu.txt#L161) or choose **View trace evidence** in the demo. The thread moves from `THREPLY` to `THRUNNING`.

</details>

Choose **Compare runs** and move the deadline down to 2.5 ms. Then choose **Estimate impact** to explore what faster diagnosis could be worth to your team.

<details>
<summary><strong>Run the demo offline, including in Safari</strong></summary>

1. [Download Tracefold-demo.zip](https://github.com/petersun825/Tracefold-Devpost-kit/raw/refs/heads/main/Tracefold-demo.zip). It contains a single HTML file.
2. Open **Downloads** and extract the ZIP if your browser hasn't already done so.
3. Open the extracted `Tracefold.html` in a modern browser. GitHub's raw file view displays HTML as plain text.

</details>

[Source code](tracefold/) · [Download the source ZIP](https://github.com/petersun825/Tracefold-Devpost-kit/raw/refs/heads/main/Tracefold-source.zip) · [Codelab](tracefold/docs/CODELAB.md)

## Which air handlers can I investigate?

The operating system belongs to the device running the control software. A fan drive, air handler controller and building gateway can each run a different OS. **No physical unit has been verified with Tracefold.** These are examples for checking an installation. The demo uses synthetic events.

| Equipment or controller | What the documentation tells us |
|---|---|
| Carrier [39MN and 39MW](https://www.carrier.com/us/en/commercial/airside/39m/) with TruVu MPC | [Carrier 39M-34SI, page 33](https://brandportal.carrier.com/asset/07215bc4-13b2-4a69-a935-356f79d51d56/39M-34SI.pdf#page=33) describes Linux startup. That controller cannot supply a direct QNX trace. The manual does not identify the kernel version. |
| Carrier 39MN or 39MW with UC Open XP, [39L](https://www.carrier.com/us/en/commercial/airside/39l/), [39S](https://www.carrier.com/us/en/commercial/airside/39s/), [39CC](https://www.carrier.com/us/en/commercial/airside/39cc/) and [39DC](https://www.carrier.com/us/en/commercial/airside/39dc/) | OS unverified. Confirm the installed controls package and firmware. |
| Trane [UCCA](https://www.trane.com/commercial/north-america/us/en/products-systems/airside-equipment/performance-air-handlers/ucca.html), [CSAA and PSCA](https://www.trane.com/commercial/north-america/us/en/products-systems/airside-equipment/performance-air-handlers/csaa.html) | Check for the Symbio 500 controller. Its OS is unverified here. |
| Daikin Applied [Vision](https://www.daikinapplied.com/products/air-handlers/vision) and [Skyline](https://www.daikinapplied.com/products/air-handlers/skyline) | For the MicroTech 4 EC fan array option, [OM 1329-3, page 33](https://tahoeweb.daikinapplied.com/api/general/DownloadDocumentByName/media/OM%201329-3_051126.pdf/#page=33) explains how to find the OS version under **About This Array → Main BSP**. Confirm the OS family with the vendor. |
| [Johnson Controls AMI, YORK Solution and MC CRAH](https://www.johnsoncontrols.com/hvac-equipment/air-handling-units) | OS unverified. Check which controller runs the fan sequence. |
| [Siemens Desigo PXC4, PXC5 and PXC7](https://www.siemens.com/en-us/products/desigo/pxc/) | Building automation controllers. The OS and access to kernel tracing need confirmation. |

[Open the equipment guide](https://petersun825.github.io/Tracefold-Devpost-kit/#equipment) and choose **Browse all manufacturers and models**. For a retrofit, select **Other or custom**. To try a hypothetical QNX gateway, select **Separate gateway → QNX OS 8.0 → QNX traceprinter text**. Tracefold will offer to import a file. A gateway trace shows only the gateway’s threads. It cannot reveal the internal timing of a controller connected over BACnet or Modbus.

### What does the kernel do?

The [QNX OS 8.0 microkernel](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.sys_arch/topic/kernel.html) schedules work on the CPU, handles timers and passes messages between processes. Its [instrumented version](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.sys_arch/topic/trace.html), `procnto-smp-instr`, can record when a thread runs or waits. In the example, the fan software asks for a pressure reading. After the service accepts the request, the fan thread spends 4.82 ms waiting for a reply. The trace tells the engineer where to investigate. It cannot establish why the service took that long.

Tracefold runs on the host. To investigate your own controller, follow the [capture instructions](tracefold/README.md#use-qnx-80-data) to record QNX events with `tracelogger` and convert the recording to text with `traceprinter`. Building trend logs alone do not contain those events.

## Why it matters

A commissioning engineer can attach the timing and source events to the first bug report. That could reduce time spent reproducing a fault or arranging another site visit. The demo models eight investigations a month and 45 minutes saved per case. At $100 an hour, that represents 72 hours or $7,200 in engineering capacity per year. These assumptions are illustrative. Customer savings have not been measured.

## Run from source

With Node.js 18 or newer, run these commands from the repository root. No package installation is required.

```sh
cd tracefold
npm test
npm run build
npm start
```

Open [the local app](http://127.0.0.1:3000/) or use the generated `tracefold/dist/Tracefold.html` on its own. See the [developer guide](tracefold/README.md) for CLI checks, QNX capture instructions and limitations.

The host demo needs no QNX installation. The optional target workload and live QNX SDP decoding remain unverified.
