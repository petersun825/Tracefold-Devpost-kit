# Tracefold

Tracefold helps building controls engineers find where a QNX 8.0 controller spent its time during a late update. It runs on a Linux development host. The demo uses synthetic traces and works offline.

**[Download the interactive demo (ZIP)](https://github.com/petersun825/Tracefold-Devpost-kit/raw/refs/heads/main/Tracefold-demo.zip)** · [Source code](tracefold/) · [Download the source ZIP](https://github.com/petersun825/Tracefold-Devpost-kit/raw/refs/heads/main/Tracefold-source.zip) · [Codelab](tracefold/docs/CODELAB.md)

## Try the demo

1. Download **Tracefold-demo.zip** above. It contains a single offline HTML file.
2. Open **Downloads**. If you still see the ZIP, double-click it to extract `Tracefold.html`. Safari may do this automatically.
3. Open the extracted `Tracefold.html` in Safari or another modern browser. Choose **Play tour** for a 70-second narrated walkthrough with captions, or step through at your own pace.

If you see HTML code on `raw.githubusercontent.com`, use the ZIP link above. GitHub serves raw HTML as plain text.

## What to explore

![Tracefold showing seven supply fan updates, with cycle 4 over the 5 ms limit](tracefold/docs/onboarding.png)

1. **Incident** — Find the supply fan update that took 6.83 ms against a 5 ms deadline.
2. **Diagnosis** — Inspect the 4.82 ms reply wait. Open **View trace evidence** to see the original QNX events.
3. **Retest** — Compare two runs. Lower the deadline to 2.5 ms to see how many cycles miss it.
4. **Impact** — Estimate the value of engineering time using your team's own assumptions.

Choose **Open analyzer** to inspect individual threads, compare traces or export a report. Trace data stays on your machine.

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
