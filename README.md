# Tracefold

Tracefold is a Linux host tool for teams developing building controls on QNX 8.0. It helps engineers trace a missed deadline back to the thread that waited and the kernel events that show how long it waited.

## [▶ Launch the live demo](https://petersun825.github.io/Tracefold-Devpost-kit/)

Open the demo on GitHub Pages in your browser. No download, account or QNX installation is required.

- **Guided tour** — Choose **Play tour** for a 70-second walkthrough with narration and captions. Investigate a synthetic air handler trace, test a stricter deadline and edit the business impact estimate.
- **[Open the analyzer](https://petersun825.github.io/Tracefold-Devpost-kit/#analyzer)** — Skip the tour to inspect a timeline, compare traces or export a report. Imported traces stay in your browser.
- **[Download the offline demo (ZIP)](https://github.com/petersun825/Tracefold-Devpost-kit/raw/refs/heads/main/Tracefold-demo.zip)** — Run the same demo without an internet connection.

Click the preview to start the demo. The hosted version was tested in WebKit, the browser engine used by Safari.

[![Launch Tracefold and investigate the late supply fan update in cycle 4](tracefold/docs/onboarding.png)](https://petersun825.github.io/Tracefold-Devpost-kit/)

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
