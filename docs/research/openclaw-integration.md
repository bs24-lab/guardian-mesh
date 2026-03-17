# OpenClaw Integration Research

This note evaluates how Guardian Mesh could integrate with OpenClaw as a practical MVP wedge. It is based on the current Guardian Mesh concept docs plus public OpenClaw docs and repo metadata reviewed on 2026-03-16.

## OpenClaw-Relevant Facts

OpenClaw already provides a local-first Gateway boundary, skills, plugins, tool execution, approvals, and a Docker-friendly deployment path. That makes it a credible runtime to sit behind Guardian Mesh.

The key constraint is architectural: Guardian Mesh wants to inspect untrusted context before it reaches the primary agent, memory, tools, or retrieval flow. Any integration that happens only inside the agent runtime is therefore too late for the core MVP story.

## Approach 1: Skill or Plugin

### What it means

Package Guardian Mesh logic as an OpenClaw skill, plugin, or both.

### Pros

- lowest friction for OpenClaw-native distribution
- fits OpenClaw's existing extension model
- easy to reuse OpenClaw workspace, sessions, and local install flow

### Cons

- usually too late in the flow for Guardian Mesh's main claim
- risks becoming "just another runtime extension" instead of a distinct control plane
- hard to guarantee that all untrusted context is inspected before agent interpretation
- encourages coupling to OpenClaw-specific extension surfaces

### Verdict

Good later for packaging Trusted Packs or optional adapters. Not the best MVP wedge.

## Approach 2: Local Proxy

### What it means

Run Guardian Mesh as a local proxy in front of OpenClaw's primary ingress path, so Guardian Mesh receives untrusted inputs first and forwards only the allowed, redacted, sandboxed, or quarantined result downstream.

### Pros

- matches Guardian Mesh's intended product shape
- preserves the "drop-in security layer" story
- lets Guardian Mesh own ingress inspection and policy before OpenClaw sees the input
- works well with a Docker-first local MVP
- keeps integration narrow and runtime-agnostic
- gives a clean place to emit God View and replay events

### Cons

- does not automatically control every internal OpenClaw behavior
- adds another hop in the local path
- later tool and memory enforcement still need explicit integration points

### Verdict

Best MVP wedge.

## Approach 3: Wrapper Around Runtime

### What it means

Launch OpenClaw through a Guardian Mesh wrapper that controls process startup, config, session flow, or selected runtime calls.

### Pros

- deeper control over execution-sensitive behavior
- can potentially intercept more than ingress alone
- may simplify later memory and tool gating if tightly integrated

### Cons

- high coupling to OpenClaw internals and release changes
- harder to keep runtime-agnostic
- more fragile than a proxy boundary
- pushes the MVP toward infrastructure ownership instead of control-plane clarity

### Verdict

Too invasive for the first wedge.

## Approach 4: Sidecar Process

### What it means

Run Guardian Mesh alongside OpenClaw as a separate local process or container, sharing logs, events, session files, or a localhost network path.

### Pros

- good Docker story
- clean process isolation
- useful for observability, replay, and later policy services
- can evolve into a richer companion architecture

### Cons

- if it is only observing, it is not a real pre-agent control plane
- needs explicit IPC or proxy wiring to become authoritative
- more moving parts than a simple local proxy

### Verdict

Useful second step, but weaker than a direct proxy as the first MVP wedge.

## Recommendation

Use a local proxy as the MVP integration wedge.

The narrow practical shape is:

1. Guardian Mesh receives OpenClaw-bound input first.
2. Guardian Mesh runs `Rule Precheck Agent` and `Injection & Retrieval Risk Agent`.
3. Guardian Mesh applies an initial policy decision and forwards only the allowed form of the input to OpenClaw.
4. Guardian Mesh records the decision path for God View and replay.
5. For the earliest demo, reuse OpenClaw's existing approvals and allowlist-style controls for tool execution rather than replacing its runtime internals on day one.

If the MVP succeeds, a sidecar service can be added later for deeper observability and stronger execution-boundary integration.

## Final Recommendation

Start with a local proxy in front of OpenClaw. Do not start with a skill/plugin or runtime wrapper.
