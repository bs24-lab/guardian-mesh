# Security Engine Candidates

This note reviews open-source engines and adjacent projects that Guardian Mesh could borrow from or integrate with. It is scoped to the current Guardian Mesh concept: a Docker-first local MVP for AI Context Security, not a broad security platform.

Licensing notes below are based on public repo metadata as of 2026-03-16 and should be re-verified before shipping.

## Evaluation Rule

For the MVP, prompt and retrieval security plus tool gating matter more than artifact scanning. Artifact scanning is relevant, but it should remain secondary unless the demo explicitly includes uploaded repos, archives, or executable artifacts.

## Direct MVP Integration Candidates

| Project | Area | Why it fits | Main caution | License |
|---|---|---|---|---|
| Open Policy Agent (OPA) | tool/runtime gating | Strong fit for `Policy Coordinator` and `Execution Boundary`; sidecar-friendly; explicit policy separation | Rego adds policy-language overhead | Apache-2.0 |
| Promptfoo | prompt/retrieval security evaluation | Good for attack corpus, regression tests, and demo scenario hardening around prompt injection and RAG | Not a runtime control engine; use for testing, not core enforcement | MIT |
| Trivy | artifact scanning, only if demo needs it | Good Docker story; useful for repo/filesystem/secrets/misconfig scanning in a local pipeline | Not AI-context-specific; easy to let it distract from the MVP | Apache-2.0 |

## Inspiration Only

| Project | Area | Why it is useful | Why not direct MVP integration | License |
|---|---|---|---|---|
| garak | adversarial testing | Strong LLM vulnerability scanner with broad probe coverage | Evaluation-focused, not runtime enforcement | Apache-2.0 |
| Rebuff | prompt injection detection | Useful historical reference for layered prompt-injection detection patterns | Archived in 2025 and explicitly marked prototype quality | Apache-2.0 |
| Semgrep Community Edition | artifact/code scanning | Good mental model for rule-driven scanning and explainable findings | Better for code and static artifacts than AI context flow; LGPL may also be an extra consideration | LGPL-2.1 |

## Future Integration Candidates

| Project | Area | Why it is interesting later | Why it is later, not now | License |
|---|---|---|---|---|
| Cedar Policy | tool/runtime gating, trust policy | Strong schema-aware authorization model; attractive for typed trust and policy surfaces | More integration work than OPA for a fast local MVP | Apache-2.0 |
| NeMo Guardrails | prompt/retrieval/execution rails | Broad programmable rail model across input, retrieval, execution, and output | Heavy, broad, and Python-centered relative to the current narrow MVP | Apache-2.0 |
| OpenShield | proxy-style AI security layer | Useful proxy pattern and rule-chain reference | Risks pushing Guardian Mesh toward a generic AI firewall shape | Apache-2.0 |
| ClamAV | artifact scanning | Mature malware scanner for uploaded files and binary artifacts | GPL-2.0 and not AI-native; better as a separate later process if needed | GPL-2.0 |
| Snyk Agent Scan | skill/MCP supply-chain scanning | Good future reference for scanning agent components, prompts, and tool descriptions | Depends on Snyk service flow and is not the right foundation for the narrow MVP | Apache-2.0 |

## Area-by-Area Take

### Prompt / Retrieval Security

There is no obvious open-source runtime engine that should become the core of Guardian Mesh's MVP. The best move is to keep `Rule Precheck Agent` and `Injection & Retrieval Risk Agent` first-party, while borrowing attack cases, evaluation patterns, and rail ideas from Promptfoo, garak, and NeMo Guardrails.

### Tool / Runtime Gating

OPA is the cleanest direct candidate for the MVP if Guardian Mesh wants an external policy decision point quickly. Cedar is the more structurally attractive future option if the project later wants stronger typed authorization and trust-policy semantics.

### Artifact Scanning

Artifact scanning should stay optional in the MVP. If a demo scenario includes uploaded repos, archives, or binaries, Trivy is the cleanest first add-on. ClamAV and Semgrep are more likely later additions for specific artifact lanes.

## Recommended MVP Short List

1. OPA for explicit policy decisions at the `Policy Coordinator` and `Execution Boundary`.
2. Promptfoo for red-team and regression coverage around prompt injection and RAG scenarios.
3. First-party Guardian Mesh logic for the frontline agents, informed by garak and NeMo Guardrails rather than replaced by them.
4. Trivy only if the MVP demo explicitly includes filesystem or uploaded-artifact scanning.

## Final Recommendation

Do not build the MVP around a generic external guardrails framework. Use OPA as the main direct integration candidate, use Promptfoo for scenario hardening, and keep the actual AI Context Security control path first-party.
