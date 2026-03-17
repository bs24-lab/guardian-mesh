# OPA

This folder holds Open Policy Agent inputs, policy files, and related notes.

OPA is the direct policy-engine candidate for the MVP.

The current v0.3 slice keeps policy logic intentionally narrow:
- a single Rego decision path for `fast`, `balanced`, and `strict`
- decision input shaped around current Guardian Mesh findings
- decision output limited to `allow`, `quarantine`, and `block`
