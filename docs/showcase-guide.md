# Guardian Mesh Showcase Guide

This note is for practical repo demos, screenshots, and short walkthroughs.

It explains which runs to use, which dashboard and God View states are the most
illustrative, and what the current MVP already demonstrates as a visual,
modular, replayable security control plane for AI Context Security.

## Best Demo States

Use these five states as the main showcase set:

1. canonical `allow`
2. canonical `quarantine`
3. canonical `block`
4. host-runtime `forwarded`
5. host-runtime `withheld`

Together, they show the core Guardian Mesh story:

- untrusted context enters the boundary first
- security findings influence policy
- the boundary chooses allow, quarantine, or block
- host-runtime traffic may be forwarded or withheld
- replay and the God View make the path legible afterward

## Commands That Produce The Best States

### Canonical sample set

Prepare the three canonical replay runs:

```bash
npm run demo:prepare
```

Then open the dashboard:

```bash
npm run demo:dashboard
```

Open:

- [http://localhost:4173](http://localhost:4173)

### Host-runtime forwarded

This is the best current screenshot for a successful passthrough decision:

```bash
npm run openclaw:local-example -- --scenario allow --mode fast
```

Expected result:

- request disposition: `allow`
- response mode: `passthrough`
- forwarding: `forwarded`
- returned response: `passthrough_upstream`

### Host-runtime withheld

This is the best current screenshot for a guarded boundary response:

```bash
npm run openclaw:local-example -- --scenario quarantine --mode balanced
```

Expected result:

- request disposition: `quarantine`
- response mode: `guarded`
- forwarding: `withheld`
- returned response: `guarded_local`

Optional denied variant:

```bash
npm run openclaw:local-example -- --scenario block --mode fast
```

Expected result:

- request disposition: `block`
- response mode: `denied`
- forwarding: `withheld`
- returned response: `denied_local`

## Best Dashboard Views To Capture

### 1. Dashboard overview

Use the main dashboard with these visible together:

- `Sample Runs`
- `Boundary Run Summary`
- the top of the `God View Boundary Map`

Best for:

- showing Guardian Mesh as a visual security boundary
- showing Guardian Mesh as a visual, modular security control plane
- showing the canonical comparison set
- showing that host-runtime runs live beside fixture runs

### 2. Boundary outcome panel

Use the right-hand `Boundary Outcome` area on:

- canonical `quarantine`
- host-runtime `forwarded`
- host-runtime `withheld`

Best for:

- request disposition
- response mode
- forwarding behavior
- returned response type

### 3. Findings plus Origin Trace

Use a suspicious run where findings exist and keep these visible together:

- `Security Findings`
- one finding card with `Origin Trace`
- the God View detail panel for a finding node

Best for:

- source of harm
- carrier object
- ingress path hint

### 4. God View playback turning point

Pause playback around one of these event types:

- `Policy Decision`
- `Boundary Decision Prepared`
- `Boundary Response Returned`

Best for:

- showing when the run became decisive
- showing the difference between decision preparation and the returned boundary result

## Best Runs For Each Story

### Canonical allow

Use:

- `allow` from `runtime/replay/replay-samples.json`

Best for:

- clean path through the control plane
- minimal findings or no findings
- baseline comparison

### Canonical quarantine

Use:

- `quarantine` from `runtime/replay/replay-samples.json`

Best for:

- medium-signal review path
- boundary-held outcome
- strongest single canonical screenshot for the MVP

### Canonical block

Use:

- `block` from `runtime/replay/replay-samples.json`

Best for:

- decisive enforcement
- high-signal findings
- strong turning-point visuals

### Host-runtime forwarded

Use:

- newest OpenClaw-style run after `--scenario allow --mode fast`

Best for:

- showing that the host-runtime wedge can still allow normal continuation
- proving local forwarding exists
- showing `passthrough_upstream`

### Host-runtime withheld

Use:

- newest OpenClaw-style run after `--scenario quarantine --mode balanced`

Best for:

- showing that the host-runtime wedge can stop normal continuation
- showing `guarded_local`
- showing `forwarding: withheld`

## Best God View States To Capture

1. freshly loaded run with context cards visible
2. playback paused on `Policy Decision`
3. playback paused on `Boundary Decision Prepared`
4. playback paused on `Boundary Response Returned`
5. execution node selected with boundary response chips visible
6. finding node selected with `Origin Trace` visible in the detail panel

## What The MVP Already Demonstrates Visually

- a visual boundary in front of AI application flows
- AI Context Security as the active MVP domain
- allow, quarantine, and block as distinct outcome paths
- a local replayable host-runtime wedge beside fixture-based runs
- forwarded vs withheld behavior for host-runtime style traffic
- Origin Trace as immediate source-of-harm context
- replay playback that makes decision points visible over time

## Recommended Screenshot Sequence

1. dashboard overview with canonical sample cards
2. canonical `allow` run with the clean path
3. canonical `quarantine` run paused on `Policy Decision`
4. canonical `block` run with findings and execution boundary result visible
5. host-runtime `forwarded` run showing `passthrough_upstream`
6. host-runtime `withheld` run showing `guarded_local`
7. finding detail view with `Origin Trace` visible

## Honest Limits To Preserve During Demos

Keep these constraints explicit:

- this is replay-driven, not a live streaming runtime view
- the OpenClaw path is still a narrow local wedge, not full live integration
- the upstream target is a local mock service, not a real OpenClaw runtime
- Origin Trace is immediate source-of-harm context, not attribution
- the God View is replay-derived, not yet a richer runtime-native execution map
