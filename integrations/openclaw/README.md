# OpenClaw Integration

Guardian Mesh is still not doing full OpenClaw integration, but the current
local wedge is now a realistic guarded boundary experiment rather than a pure
inspection stub.

## What Is Now Possible

The current local path behaves like a guarded host-runtime boundary in front of
an OpenClaw-style runtime:

1. an OpenClaw-style request hits `POST /v1/chat`
2. Guardian Mesh sends the normalized host-runtime request through the boundary
3. policy decides `allow`, `quarantine`, or `block`
4. if the request is allowed, the proxy forwards it to a tiny local mock
   upstream at `POST /v1/chat`
5. if the request is quarantined or blocked, the proxy does not forward it and
   instead returns a local guarded or denied boundary response

That means the wedge now demonstrates both replayable inspection and controlled
local forwarding behavior.

## What Goes Into The Local Proxy Path

The proxy still accepts the repo-defined `OpenClawLocalProxyEnvelope`.

Important fields:

- `requestId`
- `mode`
- `messages`
- `retrievedContext`
- optional `content`, `contentRef`, `sourceType`, `sessionId`, `scenarioId`,
  and `requestPath`

Guardian Mesh treats that envelope as untrusted host-runtime context and runs it
through the same ingress -> security review -> policy -> execution boundary
flow as the rest of the AI Context Security MVP.

## What Comes Back Out

The local proxy now returns a structured boundary result with three layers:

- `boundary`
  - request disposition and response mode from Guardian Mesh
- `forwarding`
  - whether forwarding happened
  - whether the returned result is `passthrough_upstream`, `guarded_local`, or
    `denied_local`
  - a short caller-facing summary
- `upstreamResponse`
  - present only when Guardian Mesh allowed passthrough and the proxy forwarded
    to the local mock upstream

The full `inspection` block is still included for run id, findings, reason
codes, and replay file path.

## What Is Actually Forwarded Locally

Only the `allow` path forwards to the local upstream simulation.

Current behavior:

- `allow`
  - forwarded to the local mock upstream
  - returned as `passthrough_upstream`
- `quarantine`
  - not forwarded
  - returned as `guarded_local`
- `block`
  - not forwarded
  - returned as `denied_local`

This is the first local proof that Guardian Mesh can sit in front of a host
runtime, decide whether normal continuation is permitted, and make that
decision visible afterward in replay and the God View.

## Replay / Inspection Semantics

The replay path now records two boundary moments:

- `boundary_response_prepared`
  - the Guardian Mesh boundary prepared a local decision
- `boundary_response_returned`
  - the OpenClaw-style proxy resolved what was actually returned to the caller
    after deciding whether forwarding was allowed

That second event is where the replay can now show:

- forwarding happened
- forwarding was withheld
- a passthrough upstream response was returned
- a guarded local response was returned instead

## Main Files

- [local-proxy-adapter.ts](./local-proxy-adapter.ts)
  Defines the OpenClaw-style request envelope and the typed proxy response.
- [local-proxy-server.ts](./local-proxy-server.ts)
  Accepts `/v1/chat`, consults the boundary, and only forwards allowed traffic
  to the local upstream.
- [mock-upstream-server.ts](./mock-upstream-server.ts)
  Tiny local upstream simulation used only for passthrough testing.
- [serve-local-proxy.ts](./serve-local-proxy.ts)
  Starts the proxy for repeated local testing.
- [serve-mock-upstream.ts](./serve-mock-upstream.ts)
  Starts the local mock upstream.
- [send-local-request.ts](./send-local-request.ts)
  Sends `allow`, `quarantine`, or `block` example requests to a running local
  proxy.
- [run-local-example.ts](./run-local-example.ts)
  Starts boundary, proxy, and mock upstream together for a one-shot local test.

## Repeated Local Forwarding Tests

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

5. Send example requests:

Allow path:

```bash
npm run openclaw:proxy:test -- --scenario allow --mode fast
```

Quarantine path:

```bash
npm run openclaw:proxy:test -- --scenario quarantine --mode balanced
```

Block path:

```bash
npm run openclaw:proxy:test -- --scenario block --mode fast
```

## One-Shot Local Example

For a single command that starts the narrow local stack, sends one request, and
shuts down again:

```bash
npm run openclaw:local-example
```

Optional scenario override:

```bash
npm run openclaw:local-example -- --scenario allow --mode fast
```

```bash
npm run openclaw:local-example -- --scenario block --mode fast
```

The default one-shot example remains the guarded quarantine-style case because
it is the best current screenshot path for a boundary response that withheld
normal passthrough.

## What Is Still Simulated

This is still a local simulation in important ways:

- the request envelope is repo-defined, not imported from a real OpenClaw API
- the upstream target is a tiny local mock service, not a real OpenClaw runtime
- passthrough forwarding is still one-shot request/response only
- guarded and denied responses are local structured boundary results, not full
  host-runtime UX behavior

## What This Proves

This now proves four concrete things:

1. Guardian Mesh can receive OpenClaw-style ingress through a dedicated local
   proxy edge
2. the boundary decision can control whether normal continuation is forwarded
3. guarded or denied outcomes can stop normal passthrough and return a local
   boundary result instead
4. replay, dashboard inspection, and God View remain compatible with that
   forwarding-style wedge

This is enough to position the current OpenClaw path as a real host-runtime
wedge for the MVP, but not yet as a finished integration.

## What Still Separates This From A True OpenClaw Integration

Not implemented yet:

- no live forwarding to a real OpenClaw runtime
- no streaming token path
- no full bidirectional proxy behavior
- no tool callback bridge
- no live memory write interception
- no live retrieval reuse interception
- no session-synchronized interaction with a real host runtime

This repository step establishes the first realistic local guarded-forwarding
boundary, not the final integration.
