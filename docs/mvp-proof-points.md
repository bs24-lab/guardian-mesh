# Guardian Mesh MVP Proof Points

This note defines what the current Guardian Mesh MVP can already prove,
demonstrate, and inspect convincingly.

It is intentionally practical. It is not a roadmap and not a marketing page.

## What Guardian Mesh Can Already Do Today

The current MVP can already:

- inspect untrusted context before it would continue toward a host runtime
- emit frontline-agent findings for AI Context Security signals
- resolve policy-backed `allow`, `quarantine`, and `block`
- enforce a local execution-boundary outcome
- persist replay events for local inspection
- render runs in a React Flow God View with playback
- show Origin Trace for immediate source-of-harm context
- accept OpenClaw-style local proxy requests through a distinct host-runtime wedge
- forward allowed host-runtime requests to a local mock upstream
- withhold normal passthrough when the boundary decides to quarantine or block

## What The MVP Demonstrates Convincingly

The project can already demonstrate these product claims credibly:

### 1. AI Context Security is a real control-plane domain

Guardian Mesh is not treating prompt injection, retrieval poisoning, tool risk,
and memory persistence as isolated quirks. It shows them as one boundary
problem inside AI application context handling.

### 2. Boundary behavior can be made visible

The God View, replay timeline, and boundary outcome panels make the path from
ingress to decision legible. The MVP already shows:

- what entered the system
- what was flagged
- which policy outcome was chosen
- what the execution boundary did
- what was ultimately returned

### 3. Replay improves inspection quality

The MVP is already strong as a replay-driven demo and debugging surface. A run
can be inspected after the fact rather than inferred from logs or hidden model
behavior.

### 4. Host-runtime traffic can be intercepted locally

The OpenClaw-style wedge now demonstrates a meaningful boundary:

- request received
- inspection performed
- policy decided
- forwarding allowed or withheld
- local passthrough, guarded, or denied response returned

### 5. Immediate source-of-harm context can be surfaced

Origin Trace is not full attribution, but it already provides useful immediate
inspection context:

- source type
- source reference
- carrier type
- carrier reference
- source segment
- ingress path hint

## What Is Still Prototype-Level

The current MVP is still prototype-level in these areas:

- the host-runtime wedge is local and repo-defined
- the upstream target is a local mock service
- replay is local-first and not a live runtime stream
- the God View is replay-derived rather than backed by a richer execution graph
- policy is intentionally narrow and mode-driven
- the current agent logic is still MVP-scale, not comprehensive security logic

## What Is Not Yet Implemented

Not yet implemented:

- live OpenClaw integration
- streaming request/response interception
- full bidirectional proxy behavior
- tool callback bridging
- live memory-write interception against a real runtime
- live retrieval-reuse interception against a real runtime
- Trusted Packs
- additional security domains beyond AI Context Security

## What The MVP Can Credibly Claim In Public

Guardian Mesh can credibly claim that it is:

- a visual, modular security control plane for AI applications
- currently focused on AI Context Security
- already able to demonstrate replayable boundary inspection
- already able to demonstrate policy-backed `allow`, `quarantine`, and `block`
- already able to demonstrate Origin Trace for immediate source-of-harm context
- already able to demonstrate a local host-runtime wedge with forwarded vs
  withheld behavior

Guardian Mesh should not yet claim:

- full production readiness
- complete OpenClaw integration
- complete AI security coverage
- full provenance or trust resolution
- live runtime observability at production fidelity
