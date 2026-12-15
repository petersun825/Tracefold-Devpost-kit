## Inspiration

Imagine commissioning an office building. The supply fan controller misses an update deadline during a test. The controls engineer saw it happen on site. The firmware engineer, back at the office, needs to know which part of the software to investigate. Can they make progress before someone has to repeat the test?

That handoff is why I built **Tracefold**. I wanted the first bug report to give both engineers a place to start.

## What it does

Tracefold is a Linux host tool for teams developing building controls on QNX 8.0. It turns a kernel trace into a timeline of when each thread ran and when it waited.

The guided demo starts with a synthetic air handler. Cycle 4 takes **6.83 ms** against a **5 ms** deadline. The fan controller spends **4.82 ms**, about 71% of the cycle, waiting for a pressure reading after a service has accepted its request. Two lines in the trace show the start and end of that wait.

An engineer can attach those lines to a ticket, compare another run under the same deadline and check future builds from the command line.

The equipment guide helps the engineer decide where to record a trace. It lists 14 configurations across five manufacturers and distinguishes a unit controller from a separate gateway. A QNX gateway can show what happened to a request on that gateway. Its trace cannot explain what happened inside a remote controller. The guide links to manufacturer documentation and flags unknown operating systems. No physical units have been verified.

**Business impact**

For a building controls contractor, the immediate opportunity is to spend fewer engineering hours recreating intermittent faults during commissioning. For a controller manufacturer, running the same check on the bench could catch a regression before it reaches multiple sites. Avoiding even one repeat visit would also spare travel and coordination time.

The demo includes an editable estimate. If a team investigates **8 cases a month** and saves **45 minutes per case**, it frees **72 engineering hours a year**. At a loaded cost of **$100 per hour**, that time is worth **$7,200 a year**. These are illustrative assumptions. The estimate excludes travel and adoption costs. We have no measured customer savings yet.

## How we built it

The QNX 8.0 microkernel schedules threads and passes messages between processes. Its instrumentation can record when a thread starts waiting and when it next runs. The browser and Node.js command-line tool share an analysis engine in `tracefold/src/trace.js`. It reads QNX `traceprinter` text, groups events by process and thread, and converts 64-bit cycle counts to elapsed time. For threads that sleep once per iteration, it measures each active cycle from wake-up to the next sleep.

The standalone HTML file bundles the analyzer, sample traces, artwork and optional narration. You can open it offline and follow the four steps without an account or a QNX installation. Trace data stays on the host.

I used AI assistance for design, implementation, test data, documentation, artwork and synthesized narration.

## Challenges we ran into

An early test caught two simulated threads running on the same CPU for 10 microseconds. The timeline looked plausible. The schedule was impossible. Every sample now goes through a check for overlapping CPU assignments.

The other challenge was deciding how much a trace can tell us. A thread running during the delay may have nothing to do with the request. Tracefold shows the overlap and leaves identification of the service to further investigation.

## Accomplishments that we're proud of

Anyone can verify the 4.82 ms wait in `tracefold/examples/ahu.txt` at lines 132 and 161. In the revised synthetic run, the longest cycle is **2.85 ms** and **all eight cycles** meet the 5 ms limit. Move the deadline to 2.5 ms in the demo and both runs miss it.

All 14 automated checks passed on Linux. The browser tests also exercised offline playback, trace import, comparison and report export.

## What we learned

A single QNX state changes the next debugging question. In `SEND`, a client is waiting for a receiver. In `REPLY`, the receiver already has the request. For this fan controller, the next experiment is to time the work between `MsgReceive()` and `MsgReply()`.

## What's next for Tracefold

First, run the included C workload on a QNX 8.0 target and validate the capture and decoding workflow with QNX SDP 8.0. The current demo uses synthetic traces. The target workload and live SDK decoding remain unverified.

Then pilot Tracefold with a commissioning team. For comparable incidents, record total engineering minutes from the first report to the first testable hypothesis, with and without Tracefold. Include capture time, track repeat visits separately and replace the example estimate with observed results.
