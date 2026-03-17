# OPA Policies

This folder holds the first mode-aware Rego policy for Guardian Mesh v0.3.

- Policy package: `guardian_mesh.policy`
- Decision path: `/v1/data/guardian_mesh/policy/decision`
- Inputs: operating mode plus the current run's findings and severity counts
- Outputs: `allow`, `quarantine`, or `block` with explicit reason codes

The current policy is intentionally narrow and only evaluates the MVP demo findings.
