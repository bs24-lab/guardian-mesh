# Guardian Mesh

Guardian Mesh is a visual, modular security control plane for AI applications: it sits in front of the primary agent or runtime, inspects untrusted context before it reaches the agent, memory, tools, or retrieval flow, and makes the resulting boundary decisions visible.

Guardian Mesh started as an attempt to build a visual security control plane for AI applications. I shaped the concept, architecture, and an early MVP, but other projects took priority before I could take it further. Leaving it public in case the ideas, structure, or partial implementation help someone else.

## Why

AI is easier to use, more non-traditional builders are shipping with it, and that is a good thing. But security awareness does not automatically scale with accessibility.

Modern AI systems often mix natural-language data and natural-language instructions in the same operational channel. That creates trust-boundary failures that are easy to miss and hard to explain after the fact.

Guardian Mesh exists to make those trust boundaries explicit.

## Active MVP Domain

The current MVP is intentionally narrow:

- AI Context Security

Primary risk classes:

1. indirect prompt injection
2. RAG or retrieved-content poisoning
3. unsafe tool escalation
4. memory contamination or unsafe persistence

Guardian Mesh does not claim to solve all cybersecurity or all AI risk.

## What The MVP Demonstrates Today

Today, the repo already demonstrates:

- replayable inspection of suspicious AI-context runs
- policy-backed `allow`, `quarantine`, and `block`
- a React Flow God View with replay playback
- Origin Trace for immediate source-of-harm context
- a local OpenClaw-style host-runtime wedge
- forwarded vs withheld host-runtime behavior at the boundary

This is still a local, replay-driven MVP. It is not presented as a full production proxy or complete AI security platform.

## How It Works

The current control-plane path is:

```text
untrusted input -> ingress gateway -> frontline agents -> policy coordinator -> execution boundary -> replay / God View
```

Core layers:

1. Untrusted Sources
2. Ingress Gateway
3. Security Agent Mesh
4. Policy Coordinator
5. Execution Boundary
6. Trust Layer
7. Observability Layer

Current frontline agents:

- `Rule Precheck Agent`
- `Injection & Retrieval Risk Agent`
- `Tool Intent & Memory Gate Agent`
- `Optional Safety Classifier` as a future-sensitive extension point, not the core MVP path

## Local Demo Path

Canonical local sample runs:

- `allow`
- `quarantine`
- `block`

These are replayable in the dashboard and God View.

Host-runtime wedge demos:

- OpenClaw-style local proxy ingress
- local guarded boundary response
- local passthrough to a mock upstream when the request is allowed
- local withheld behavior when the request is quarantined or blocked

## Quickstart

Install dependencies:

```bash
npm install
```

Fastest production-like local preview:

```bash
npm run demo:preview
```

Open:

- [http://127.0.0.1:4174](http://127.0.0.1:4174)

Developer dev-server path:

```bash
npm run demo:prepare
npm run demo:dashboard
```

Open:

- [http://127.0.0.1:4173](http://127.0.0.1:4173)

If `localhost` does not open reliably on your machine, use `127.0.0.1` directly.

Prepare the canonical sample set only:

```bash
npm run demo:prepare
```

Run the OpenClaw-style local wedge example:

```bash
npm run openclaw:local-example
```

## Why It Feels Different

Guardian Mesh is not just another prompt guardrail.

The project is differentiated by:

- a visual God View that shows security happening
- replayable runs instead of hidden filter behavior
- an explicit boundary between untrusted context and execution
- policy visibility instead of opaque allow/block behavior
- Origin Trace for immediate source-of-harm context
- a narrow AI Context Security MVP instead of generic platform-security claims

## What The MVP Proves

The current repo is already strong enough to prove a few concrete things:

- AI Context Security can be treated as a distinct control-plane domain
- replay and visualization make boundary behavior easier to understand
- policy-backed `allow`, `quarantine`, and `block` can be inspected, not just asserted
- host-runtime-style traffic can be intercepted before normal continuation
- local forwarding can be allowed or withheld based on boundary decisions

## Current Limits

This MVP is still a prototype.

Not implemented yet:

- live streaming runtime inspection
- full live OpenClaw integration
- bidirectional proxy behavior
- tool callback bridging
- live memory interception
- live retrieval reuse interception
- Trusted Packs or additional security domains

## Why Open Source

One-person development can originate strong ideas, but not always harden and expand them fastest. Open source is part of the leverage model.

Guardian Mesh does not claim complete security knowledge. It aims to make defensive capability easier to inspect, extend, and improve as we learn more.

## Contact

Feedback and ideas are welcome via GitHub Issues.
For direct contact: [@MarkusFromGER](https://x.com/MarkusFromGER)

## Project Docs

- [Project Brief](./docs/project-brief.md)
- [Working Paper](./docs/working-paper.md)
- [MVP Build Plan](./docs/mvp-build-plan.md)
- [MVP Proof Points](./docs/mvp-proof-points.md)
- [Public Positioning](./docs/public-positioning.md)
- [Preview Guide](./docs/preview-guide.md)
- [Demo Runbook](./docs/demo-runbook.md)
- [Showcase Guide](./docs/showcase-guide.md)
- [Launch Assets](./docs/launch-assets.md)
- [OpenClaw Integration](./integrations/openclaw/README.md)
- [Roadmap](./ROADMAP.md)
