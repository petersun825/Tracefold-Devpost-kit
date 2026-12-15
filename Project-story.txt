## Inspiration

I wanted to see what happens in the milliseconds before a building adjusts its airflow. So I started with a supply fan.

In the demo, the fan controller asks a service for a duct pressure reading. It has 5 ms to finish its work, but one cycle takes 6.83 ms. Should the engineer investigate the CPU, the message queue, or the service that supplies the reading?

## What it does

**Tracefold** turns QNX 8.0 kernel events into an interactive timeline on a Linux laptop. Building controls engineers can see when each thread ran, when it waited, and which waits exceeded their budget.

In the synthetic air handler demo, selecting **Cycle 4** reveals that the fan controller spent **4.82 ms waiting for a reply**. That's about 71% of the entire cycle. The inspector links that number to two lines in the original trace.

Engineers can compare another run against the same limits, export the evidence for a bug report, or run the check automatically with each build. The trace stays on the engineer's machine.

## How we built it

The browser interface and the Node.js command-line tool share a JavaScript analysis engine. It reads QNX `traceprinter` output, groups events by process and thread, and converts 64-bit cycle counts into elapsed time. For threads that sleep once per iteration, the tool measures each cycle from wake-up to the next sleep, including any time spent waiting.

The parser and timing checks live in `src/trace.js`. To verify the 4.82 ms wait, open `examples/ahu.txt` and compare lines 132 and 161. The same thread moves from `THREPLY` to `THRUNNING`.

I used AI tools to help design and implement Tracefold, generate test data, write documentation and produce the narrated trailer.

## Challenges we ran into

One test caught two simulated threads running on the same CPU for 10 microseconds. The timeline looked plausible, but the schedule was impossible. The corrected schedule now passes a check that runs against every sample.

A more subtle problem was deciding what the evidence could support. Seeing another thread run during a delay doesn't prove it caused the delay. The inspector shows which threads were active without guessing which one handled the request.

## Accomplishments that we're proud of

I can click a late cycle in the browser, then run the same check in the terminal to catch a regression in a future build. In the revised synthetic example, the longest fan cycle is **2.85 ms**, and all eight observed cycles finish within the 5 ms limit.

All 14 automated checks passed on Linux. Browser tests also covered 11 screen widths.

## What we learned

The distinction between two QNX thread states changed the debugging question. In `SEND`, the client is waiting for someone to receive its request. In `REPLY`, the request has already arrived. For the fan controller, the next step is to measure what the service does between `MsgReceive()` and `MsgReply()`.

## What's next for Tracefold

I'd like to run the included C workload, `qnx/reply_lab.c`, on a QNX 8.0 target and compare its slow and fast modes. The demo uses synthetic traces. The target workload and live trace decoding with the QNX SDK remain untested.

After that, I plan to add communication events to identify the service on the other end of a request and support controllers that wake on QNX pulses.
