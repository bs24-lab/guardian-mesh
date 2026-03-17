# Guardian Mesh Architecture

## Purpose

This document describes the current architectural shape of Guardian Mesh and the most credible next extension path after the MVP.

Guardian Mesh is a visual, modular security control plane for AI applications. Its current active domain is AI Context Security. The architecture should therefore stay centered on context inspection, policy, execution boundaries, trust hooks, and observability rather than drifting into generic platform-security language.

## Current MVP Control Plane

The current model is layered:

1. Untrusted Sources
2. Ingress Gateway
3. Security Agent Mesh
4. Policy Coordinator
5. Execution Boundary
6. Trust Layer
7. Observability Layer

This layered shape exists to answer a narrow question: what should happen when untrusted context is about to influence an agent, retrieval flow, memory lane, or tool path?

In the MVP:

- the Ingress Gateway labels and segments context
- frontline agents evaluate prompt, retrieval, tool, and memory risks
- the Policy Coordinator resolves allow, quarantine, or block outcomes
- the Execution Boundary decides what may execute, persist, or propagate
- the Trust Layer remains an attachment point for future trust-governed capability
- the Observability Layer powers replay, the God View, and origin trace

## Current Runtime Paths

The current repo demonstrates two concrete ingress paths into the same control plane:

- a demo fixture path for local replayable scenarios
- a host-runtime wedge path through the current OpenClaw-style local proxy experiment

These paths differ in ingress source, but they converge into the same control-plane semantics:

- source artifact creation
- segmentation
- frontline findings
- policy decision
- execution-boundary result
- replay persistence

That convergence matters because future capability should attach to the same core semantics instead of creating disconnected subsystems.

## Future Capability: Context Hygiene

### Why It Fits

Context Hygiene is the recommended name for the next coherent post-MVP capability.

It fits Guardian Mesh because the AI Context Security thesis does not end at ingress. Harmful context can already exist inside the system:

- retrieval corpora
- uploaded documents
- stored memory entries
- previously ingested source collections
- suspicious source watchlists

If Guardian Mesh can inspect untrusted context before it enters, it can later apply the same trust-boundary logic to context that is already resident and still eligible for reuse.

### What It Would Do

A future Context Hygiene capability could support tasks such as:

- Corpus Scan Mode for retrieval corpora and uploaded source collections
- Retroactive Inspection when new detection logic becomes available and prior material needs to be rescanned
- Memory Hygiene for stored memory entries and unsafe persistence review
- Source Watchlist or Quarantine Queue management for suspicious carriers
- origin-trace surfacing for previously ingested harmful content

The purpose is not to create a second security product. The purpose is to keep AI Context Security meaningful after harmful content has already crossed the first boundary.

### How It Attaches to the Existing Architecture

Context Hygiene should reuse the same architectural layers rather than inventing a second pipeline.

Likely attachment model:

1. Stored sources are reintroduced as inspectable artifacts rather than implicitly trusted historical state.
2. The Ingress Gateway pattern is reused for segmentation, source labeling, and metadata attachment on previously ingested material.
3. The Security Agent Mesh rescans stored context using the same AI Context Security logic already used for live ingress.
4. The Policy Coordinator decides whether previously ingested material remains eligible for retrieval, reuse, persistence, or quarantine.
5. The Execution Boundary prevents suspicious stored content from propagating into future answers, tool use, or memory updates.
6. The Observability Layer exposes retroactive findings, origin traces, quarantine status, and rescan history in the God View and replay model.

This keeps the capability inside the same product world: visible control over context trust boundaries.

## Architectural Constraints

Context Hygiene should stay narrow and honest.

It is not:

- full trust attribution
- actor attribution
- general host, OS, or network security
- a replacement for endpoint protection or document DLP
- a claim that all harmful stored context can be found or cleaned perfectly

It is also not part of the current MVP implementation. It is a future extension path that should remain compatible with the existing control-plane model.

## Open Architecture Questions

Several questions remain open before Context Hygiene becomes buildable:

- What should be the smallest scan job model for corpora, documents, and memory entries?
- How should quarantine state be represented for suspicious carriers without creating a second policy system?
- When should rescans be scheduled versus operator-triggered?
- How should retroactive findings appear in replay and the God View without overwhelming the live-ingress narrative?
- Which trust hooks, if any, should govern the adoption of new hygiene logic, scanning packs, or rescoring rules?
