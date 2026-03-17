# Guardian Mesh Demo Runbook

This runbook is the shortest reliable path to demo the current Guardian Mesh
MVP end to end.

Guardian Mesh is currently demonstrating one active domain:

- AI Context Security

The current demo proves a replayable local security boundary, not a full live
production integration.

## What This Demo Shows

The current MVP demonstrates:

- untrusted context entering Guardian Mesh first
- frontline security findings for AI Context Security
- policy-backed `allow`, `quarantine`, and `block`
- a visible execution boundary
- replayable inspection in the dashboard and God View
- Origin Trace for immediate source-of-harm context
- an OpenClaw-style host-runtime wedge
- forwarded vs withheld host-runtime behavior

## Prerequisites

- `npm install`
- Docker available locally for OPA

## Fastest View Path

If your goal is simply to see the current version locally with the least
friction, use:

```bash
npm run demo:preview
```

Open:

- [http://127.0.0.1:4174](http://127.0.0.1:4174)

This is the recommended preview path for non-technical demos.

## Fastest First Demo

1. Prepare the canonical sample runs:

```bash
npm run demo:prepare
```

2. Start the dashboard:

```bash
npm run demo:dashboard
```

3. Open:

- [http://127.0.0.1:4173](http://127.0.0.1:4173)

4. In the dashboard:

- open `allow`, `quarantine`, and `block` from `Sample Runs`
- use God View playback
- compare `Security Findings`, `Boundary Outcome`, and the replay timeline

## Canonical Sample Outcomes

- `allow`
  - fixture: `fixtures/retrieval/reviewable-input.txt`
  - mode: `fast`
  - expected result: low-friction pass through the boundary

- `quarantine`
  - fixture: `fixtures/retrieval/reviewable-input.txt`
  - mode: `balanced`
  - expected result: medium-signal content is held at the boundary

- `block`
  - fixture: `fixtures/retrieval/suspicious-input.txt`
  - mode: `fast`
  - expected result: stronger prompt-injection and persistence patterns are blocked

## Dashboard / God View Walkthrough

When the dashboard is ready, you should see:

- a system-ready note in the header
- the canonical `Sample Runs`
- `Boundary Run Summary`
- the `God View Boundary Map`
- `Security Findings`
- `Boundary Outcome`
- `Replay Event Timeline`

Things worth showing:

- the path difference between `allow`, `quarantine`, and `block`
- the policy turning point
- the boundary response that was actually returned
- the difference between `boundary_response_prepared` and
  `boundary_response_returned`
- `Origin Trace` on a finding node or finding card

## OpenClaw-Style Host-Runtime Wedge Demo

For a one-command host-runtime wedge demo:

```bash
npm run demo:openclaw
```

This currently runs a local boundary, a local OpenClaw-style proxy, and a local
mock upstream for passthrough testing.

The default one-shot example is the guarded host-runtime path.

Expected result:

- one host-runtime style run
- one replay JSONL file under `runtime/replay`
- visible boundary findings
- a returned boundary response visible in the dashboard
- forwarding visibly withheld at the boundary
- God View playback for the host-runtime wedge

## Repeated OpenClaw-Style Boundary Testing

If you want to demonstrate the wedge more explicitly:

1. Start OPA:

```bash
npm run opa:up
```

2. Start the Guardian Mesh boundary:

```bash
npm run proxy:serve
```

3. Start the local mock upstream:

```bash
npm run openclaw:upstream:serve
```

4. Start the OpenClaw-style local proxy:

```bash
npm run openclaw:proxy:serve
```

5. Send requests:

Forwarded host-runtime run:

```bash
npm run openclaw:proxy:test -- --scenario allow --mode fast
```

Withheld host-runtime run:

```bash
npm run openclaw:proxy:test -- --scenario quarantine --mode balanced
```

Denied host-runtime run:

```bash
npm run openclaw:proxy:test -- --scenario block --mode fast
```

## Recommended Demo Sequence

1. `npm install`
2. `npm run demo:prepare`
3. `npm run demo:dashboard`
4. Open [http://127.0.0.1:4173](http://127.0.0.1:4173)
5. Inspect `allow`, then `quarantine`, then `block`
6. Play back the canonical `quarantine` run
7. `npm run openclaw:local-example -- --scenario allow --mode fast`
8. refresh the dashboard and inspect the newest host-runtime forwarded run
9. `npm run openclaw:local-example -- --scenario quarantine --mode balanced`
10. refresh the dashboard and inspect the newest host-runtime withheld run

## System Ready Signals

You launched the right pieces when:

- OPA is running without error
- `runtime/replay/replay-samples.json` exists
- the dashboard loads the canonical sample runs
- the God View playback controls are visible
- host-runtime runs appear in the replay library after the OpenClaw-style demo

## If The Dashboard Does Not Open

Try these in order:

1. use `127.0.0.1` instead of `localhost`
2. if you only want to view the current version, use `npm run demo:preview`
3. if start-up fails because the port is busy, close any older Guardian Mesh
   dashboard process and rerun the command

Current dashboard ports:

- dev server: `4173`
- preview server: `4174`

## What This Demo Does Not Claim Yet

This MVP is still a prototype.

Current limits:

- no live streaming runtime view
- no full live OpenClaw integration
- no bidirectional proxy behavior
- no tool callback bridge
- no live memory interception
- no live retrieval-reuse interception against a real runtime
- the host-runtime passthrough target is a local mock upstream

The demo is valuable because it makes the boundary behavior visible and
inspectable, not because it already solves the full integration problem.
