# AGENTS.md

This file guides Codex and future contributors working in the `guardian-mesh` repository.

## Source of Truth

Treat these documents as the primary concept sources for the repository:

- `docs/project-brief.md`
- `docs/working-paper.md`

If older language or unfinished files conflict with those documents, prefer the project brief and working paper.

## Project Mission

Guardian Mesh is a visual, modular security control plane for AI applications.

The repository should be built toward a Docker-first local MVP that sits in front of the primary agent or runtime, inspects untrusted context before it reaches the agent, memory, tools, or retrieval pipeline, applies explicit policy, and makes the resulting security flow visible through God View and replay.

This repository is not building a generic cybersecurity platform and not building a generic distributed-systems or resilience framework.

## MVP Focus

The MVP has one active domain:

- AI Context Security

The MVP is specifically focused on these four risk classes:

1. indirect prompt injection
2. RAG or retrieved-content poisoning
3. unsafe tool escalation
4. memory contamination or unsafe persistence

Keep the MVP narrow. If a proposed change does not directly improve this control path, it is probably either out of scope or a future-phase concept.

## Architecture Guardrails

Build Guardian Mesh as a layered security control plane with these layers:

1. Untrusted Sources
2. Ingress Gateway
3. Security Agent Mesh
4. Policy Coordinator
5. Execution Boundary
6. Trust Layer
7. Observability Layer

Keep the role of each layer distinct:

- `Ingress Gateway` labels, segments, and routes incoming context
- `Security Agent Mesh` analyzes risk from multiple defensive perspectives
- `Policy Coordinator` resolves policy outcomes
- `Execution Boundary` enforces what may execute, persist, or propagate
- `Trust Layer` is the attachment point for provenance and later trust-gated extension adoption
- `Observability Layer` powers God View, replay, and policy legibility

In this repository, "mesh" means a modular set of cooperating defensive agents. Do not drift into generic mesh-network or distributed-resilience language.

## MVP Frontline Agents

The first implementation should preserve the MVP frontline path:

- `Rule Precheck Agent`: cheap deterministic first filter for normalization, rule checks, and obvious policy issues
- `Injection & Retrieval Risk Agent`: inspects untrusted text and retrieved content for indirect prompt injection, poisoning, and instruction-data confusion
- `Tool Intent & Memory Gate Agent`: evaluates tool calls, retrieval reuse, and memory writes near the execution boundary
- `Optional Safety Classifier`: optional second-pass review for ambiguous or higher-risk paths, especially in stricter modes

Do not treat the Optional Safety Classifier as mandatory for the MVP value proposition.

## Core Product Value

Preserve the project's defining value proposition:

- explicit trust boundaries instead of hidden assumptions
- a visual God View that shows what was scanned, flagged, quarantined, downgraded, or blocked
- replayable scenarios that make policy and failures inspectable
- a modular control plane that can grow without bloating the first implementation

If a change improves scanning but weakens observability or replay, treat that as a regression unless there is a clear reason otherwise.

## Implementation Guidance

When writing code in this repository:

- prefer small, incremental changes over large speculative rewrites
- optimize for a Docker-first local MVP
- keep interfaces explicit and typed
- keep code modular and domain-oriented
- prefer deterministic and cheap checks before higher-cost model-assisted checks
- preserve clean boundaries between policy, execution, trust, and observability
- make event and decision flows inspectable so the God View and replay model remain possible

Assume the first good version is local, legible, and testable before it is large.

## How To Approach Changes

Start from the end-to-end control path:

1. untrusted input enters
2. ingress labels and segments it
3. frontline agents analyze it
4. policy is resolved
5. the execution boundary decides what may happen
6. the decision is recorded for observability and replay

When adding or changing behavior:

- ask which layer owns the change
- avoid collapsing multiple responsibilities into one component
- keep policy logic separate from enforcement logic
- keep trust metadata separate from policy outcomes
- keep observability as a first-class output, not an afterthought

If a feature crosses several layers, make the interfaces explicit instead of passing loose, ambiguous state between components.

## Documentation Guidance

New or revised docs should be practical and scoped.

Each substantial design document should clearly state:

- purpose
- what is in scope
- what is out of scope
- how it relates to the layered architecture
- what is decided
- what remains open

When writing docs:

- do not overclaim security coverage
- do not use generic distributed-systems language to describe Guardian Mesh
- do not present future ecosystem ideas as current MVP requirements
- prefer concrete product language over abstract platform language
- keep terminology stable across the repo

## Keeping The MVP Narrow

The first implementation should prove the value of AI Context Security controls, not solve every adjacent problem.

Avoid adding unrelated domains into the MVP. In particular, do not let the first implementation sprawl into:

- generalized infrastructure security
- broad trust-and-identity systems
- generic policy engines detached from the four MVP risk classes
- future ecosystem mechanics before the local control plane is credible

If a proposed addition is valuable but not necessary for the first local control path, capture it as a later-phase concept instead of forcing it into the MVP.

## Future Extensibility

Guardian Mesh should be extensible, but future extensibility should be designed through clear interfaces rather than through MVP bloat.

Future-phase concepts include:

- Trusted Packs
- future domain expansions beyond AI Context Security
- adversarial research or defense mining pipelines

These matter architecturally, but they are not MVP requirements.

The codebase should leave room for:

- trust-gated adoption of new defensive capability
- signatures, maintainership, compatibility metadata, revocation, and related trust mechanisms
- later specialist agents, scanning profiles, adapters, policy presets, and test cases

Do not assume trust is universally solved. The requirement is an architectural trust hook, not a finalized trust system.

## Non-Goals For Contributors

Unless explicitly requested, do not:

- overclaim what Guardian Mesh can protect against
- describe it as a generic resilient mesh or distributed-systems project
- collapse policy, execution boundary, trust layer, and observability into one opaque component
- treat Trusted Packs as an MVP dependency
- treat adversarial research or defense mining as a current feature requirement
- optimize for scale before the Docker-first local MVP is coherent

## Preferred Working Style For Codex

When acting as Codex in this repository:

- read the current source-of-truth docs before making conceptual changes
- prefer targeted edits over broad rewrites
- keep naming precise and stable
- surface trade-offs instead of hiding them
- leave comments and docs that help the next contributor understand the boundary decisions
- verify that changes still support God View, replay, and explicit policy enforcement

A good contribution makes the local MVP clearer, more modular, and more inspectable.
