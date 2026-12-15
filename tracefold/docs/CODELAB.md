# Where did the fan cycle go?

## Diagnose a delayed message reply on QNX 8.0

A supply fan controller reads duct pressure from another service before updating its output. Its active work has a 5 ms budget in this exercise. A single slow iteration could come from a busy CPU, an unavailable receiver or a receiver that takes a long time to reply. You will use QNX thread states to decide which investigation to start.

**Allow 10 minutes** for the host exercise. The optional target experiment takes another 15–25 minutes with QNX SDP 8.0 and a QEMU guest already set up. You need a modern browser, a copy of this repository and Node.js 18 or newer. The example values are teaching inputs. Real budgets come from your controller's design.

## 1. Turn kernel events into a timeline

In the project root on Linux, run

```sh
npm start
```

Open [the local dashboard](http://127.0.0.1:3000). Choose **Play tour** for the optional 70-second introduction. Select **Open analyzer** to begin the exercise. In **Import trace**, select **Air handler 01**. You are looking at an authored 40 ms fixture in QNX traceprinter format. Check that the dashboard says **Synthetic trace**, **4 CPUs**, and **8 threads**.

Open **Limits**. Choose `fan_ctrl · 16394:1` as the periodic thread and set a cycle limit of 5 ms and a wait budget of 2 ms. Select **Apply limits**.

These thresholds test different things. The active cycle includes both work and waits after the fan thread wakes and before it sleeps again. The wait budget applies to individual intervals across the whole capture. Several short waits could add up to a late cycle.

## 2. Find the slow iteration

Select **Late cycles** and click **Cycle 4**. Select **Focus**. The trace window now covers the cycle and some context on either side. Look at the striped block on the fan thread.

| Observation | Relative timestamp |
|---|---:|
| Fan wakes and becomes READY | 15.20 ms |
| Client enters REPLY | 16.40 ms |
| Client resumes RUNNING | 21.22 ms |
| Fan enters NANOSLEEP | 22.03 ms |

Subtract the wake time from the next sleep time. The active interval is **6.83 ms**, which is 1.83 ms over the limit. The **4.82 ms** reply wait accounts for about 71% of that interval.

This model assumes one sleep between iterations. If a worker sleeps inside a job or waits on a channel between jobs, use the wait view and a separate application marker to identify its cycles.

## 3. Verify a finding from raw QNX records

Open **View trace evidence**. For the bundled [air handler text](../examples/ahu.txt), examine lines 132 and 161. On Linux, the following commands retrieve the same records.

```sh
sed -n '132p;161p' examples/ahu.txt
grep TRACE_CYCLES_PER_SEC examples/ahu.txt
```

The events identify the same PID and TID. The first state is THREPLY and the next is THRUNNING. To verify the duration yourself, subtract the cycle counters before converting units.

```sh
node -e 'const b=0x000000010143caa0n, a=0x0000000100fa3e80n; console.log(Number(b-a)*1000/1000000000, "ms")'
```

The clock frequency comes from this trace's header. A different target can report a different value. Subtraction in integer space preserves nearby timestamps even when the absolute counter is large.

### Why REPLY matters

When a QNX client calls [MsgSend](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/m/msgsend.html), a receiver may already be waiting in MsgReceive. In that case the sender can enter REPLY immediately. Otherwise the sender first spends time in SEND until the message is accepted.

| Observed state | First question to investigate |
|---|---|
| THSEND | Was a receiver available on the channel? |
| THREPLY | What work delayed the response after receipt? |
| THREADY | Which higher-priority work or affinity constraints affected dispatch? |
| THMUTEX | Which thread held the lock, and what did it do while holding it? |

This fan trace points to **work before the reply**. A running thread in the same window may belong to an unrelated service. Use additional communication events or application instrumentation to confirm the peer before attributing responsibility.

**Try a counterexample.** Close the evidence window, press 0 to reset zoom and choose **Waits over budget**. Select the 2.40 ms wait on `damper_io`. READY points to dispatch delay. Moving code out of a server's reply path would be a poor first experiment for that thread.

## 4. Check a proposed revision

Select **Compare** and choose **Air handler 01 · revised**. The peak fan cycle falls from 6.83 ms to 2.85 ms in the second synthetic trace. Both captures last 40 ms. The number of complete cycles changes from seven to eight. Keep the denominators with the results.

Run the same analysis from a second terminal in the project root.

```sh
node cli.js examples/ahu.txt --pid 16394 --loop 16394:1 --check
echo $?
node cli.js examples/revised.txt --pid 16394 --loop 16394:1 --check
echo $?
```

The first exit code is 1. The second is 0. To isolate the cycle test, raise the individual wait allowance to 6000 µs on the first command. The active cycle still exceeds 5000 µs, so the command still exits 1.

**Checkpoint.** Use **Export report → JSON report**. Locate `controlLoop.cycles[3].longestWait`. Verify the state, wait duration in microseconds and source lines against step 3. If you opened the revised example, switch back to the first one for this check.

## 5. Optional experiment on a QNX 8.0 test target

The earlier examples are reproducible on Linux. This separate experiment requires an activated QNX SDP 8.0 installation and a QNX OS 8.0 target. The [QNX quick start](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.qnxsdp.quickstart/topic/about.html) covers a first target setup. The commands below describe the intended target procedure. This project was developed without a live QNX target.

### Build and run a pressure service

On the Linux development host, source the environment script in your SDP installation. For example, if installed under your home directory, run

```sh
. "$HOME/qnx800/qnxsdp-env.sh"
make -C qnx
```

The Makefile selects `qcc -Vgcc_ntox86_64` for an x86_64 QEMU guest. Transfer the executable `qnx/reply_lab` to a writable executable directory using your normal deployment tool. In the first target shell, run

```sh
chmod +x reply_lab
./reply_lab slow
```

The main thread is the client. Note the printed PID. The [workload](../qnx/reply_lab.c) connects to a private channel within its own process using ConnectAttach with _NTO_SIDE_CHANNEL. A worker receives simulated pressure readings. On every fourth request in slow mode it sleeps for 8 ms **before** calling MsgReply. The main thread validates the returned correction. It sends no commands to real equipment.

### Capture while the worker is active

Prepare the second shell before starting the workload. On an authorized QNX test system, run the following as root while the program is running. Ensure the output filename is unused, the system has space and no other tracing session is active.

```sh
tracelogger -s 1 -F 1 -F 2 -F 6 -F 7 -f /tmp/slow.kev
```

The filters remove kernel-call, interrupt, communication and system classes to keep the exercise focused on thread and process events. Keep default timestamp ordering. Repeat with `./reply_lab fast` in the first shell and `/tmp/fast.kev` in the second. The PID may change. Copy the two .kev files back to the Linux host. Handle them as potentially sensitive diagnostic records.

### Export and analyze

In the activated host shell, convert both captures with the QNX utility.

```sh
traceprinter -f slow.kev -p 'c:0x%016c CPU:%02C %-16Z:%-18z' -o slow.txt
traceprinter -f fast.kev -p 'c:0x%016c CPU:%02C %-16Z:%-18z' -o fast.txt
```

Import `slow.txt`. Pick the PID printed by the client and TID 1 in **Limits**. Inspect THREPLY intervals. In slow mode, look for a recurring longer wait from the deliberate delay. Compare with `fast.txt`. The exact numbers vary with timer resolution, CPU load and virtual-machine scheduling. The eight-thread fixtures model a larger system and will not match this two-thread exercise.

If process names are absent, identify the thread by PID and TID separately in each capture. For example, read the client PID at the prompt and check that process only.

```sh
printf 'Client PID from slow run? '
read -r pid
node cli.js slow.txt --pid "$pid" --loop "$pid:1" --budget-us 2000 --limit-us 5000 --check
```

## Troubleshooting

- **No THREAD events.** Confirm the workload ran during collection. Leave thread events enabled and keep the header.
- **Clock goes backwards.** Re-export with the full-cycle format above. Check target counter synchronization and capture ordering. Never force invalid timestamps into order to make a check pass.
- **No complete cycles.** Verify the thread sleeps once per iteration. A capture beginning after wake or ending before sleep loses that partial cycle.
- **Trace too large.** Keep the filters, shorten the workload or select a quieter test system. The importer accepts up to 32 MiB of text.
- **CLI exits 2.** Check input format, PID selection and the presence of a complete measured interval. The check is inconclusive.

For the supported switches and event vocabulary, see the QNX 8.0 [tracelogger](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.utilities/topic/t/tracelogger.html) and [traceprinter](https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.utilities/topic/t/traceprinter.html) references.
