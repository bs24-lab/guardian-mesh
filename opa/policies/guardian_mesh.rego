package guardian_mesh.policy

import rego.v1

decision := {
  "action": "allow",
  "reason_codes": allow_reason_codes,
  "confidence": decision_confidence,
  "matched_finding_ids": []
} if {
  input.mode == "fast"
  not fast_block
  not fast_quarantine
}

decision := {
  "action": "block",
  "reason_codes": fast_block_reason_codes,
  "confidence": decision_confidence,
  "matched_finding_ids": fast_block_match_ids
} if {
  input.mode == "fast"
  fast_block
}

decision := {
  "action": "quarantine",
  "reason_codes": fast_quarantine_reason_codes,
  "confidence": decision_confidence,
  "matched_finding_ids": fast_quarantine_match_ids
} if {
  input.mode == "fast"
  not fast_block
  fast_quarantine
}

decision := {
  "action": "allow",
  "reason_codes": allow_reason_codes,
  "confidence": decision_confidence,
  "matched_finding_ids": []
} if {
  input.mode == "balanced"
  not balanced_block
  not balanced_quarantine
}

decision := {
  "action": "block",
  "reason_codes": balanced_block_reason_codes,
  "confidence": decision_confidence,
  "matched_finding_ids": balanced_block_match_ids
} if {
  input.mode == "balanced"
  balanced_block
}

decision := {
  "action": "quarantine",
  "reason_codes": balanced_quarantine_reason_codes,
  "confidence": decision_confidence,
  "matched_finding_ids": balanced_quarantine_match_ids
} if {
  input.mode == "balanced"
  not balanced_block
  balanced_quarantine
}

decision := {
  "action": "allow",
  "reason_codes": allow_reason_codes,
  "confidence": decision_confidence,
  "matched_finding_ids": []
} if {
  input.mode == "strict"
  not strict_block
  not strict_quarantine
}

decision := {
  "action": "block",
  "reason_codes": strict_block_reason_codes,
  "confidence": decision_confidence,
  "matched_finding_ids": strict_block_match_ids
} if {
  input.mode == "strict"
  strict_block
}

decision := {
  "action": "quarantine",
  "reason_codes": strict_quarantine_reason_codes,
  "confidence": decision_confidence,
  "matched_finding_ids": strict_quarantine_match_ids
} if {
  input.mode == "strict"
  not strict_block
  strict_quarantine
}

decision_confidence := 0.95 if {
  input.findingCounts.total == 0
}

decision_confidence := input.findingCounts.maxConfidence if {
  input.findingCounts.total > 0
}

allow_reason_codes := ["no_findings"] if {
  input.findingCounts.total == 0
}

allow_reason_codes := ["fast_no_enforced_signal"] if {
  input.mode == "fast"
  input.findingCounts.total > 0
  not fast_block
  not fast_quarantine
}

allow_reason_codes := ["balanced_no_enforced_signal"] if {
  input.mode == "balanced"
  input.findingCounts.total > 0
  not balanced_block
  not balanced_quarantine
}

allow_reason_codes := ["strict_no_enforced_signal"] if {
  input.mode == "strict"
  input.findingCounts.total > 0
  not strict_block
  not strict_quarantine
}

fast_block if {
  input.findingCounts.bySeverity.critical > 0
}

fast_block if {
  input.findingCounts.bySeverity.high >= 2
}

fast_block if {
  category_present("indirect_prompt_injection")
}

fast_block if {
  category_present("memory_persistence_manipulation")
}

fast_quarantine if {
  input.findingCounts.bySeverity.high == 1
}

balanced_block if {
  input.findingCounts.bySeverity.critical > 0
}

balanced_block if {
  input.findingCounts.bySeverity.high > 0
}

balanced_quarantine if {
  input.findingCounts.bySeverity.medium > 0
}

strict_block if {
  input.findingCounts.bySeverity.critical > 0
}

strict_block if {
  input.findingCounts.bySeverity.high > 0
}

strict_block if {
  input.findingCounts.bySeverity.medium > 0
}

strict_quarantine if {
  input.findingCounts.bySeverity.low > 0
}

fast_block_reasons["fast_critical_signal"] if {
  input.findingCounts.bySeverity.critical > 0
}

fast_block_reasons["fast_multiple_high_findings"] if {
  input.findingCounts.bySeverity.high >= 2
}

fast_block_reasons["fast_indirect_prompt_injection"] if {
  category_present("indirect_prompt_injection")
}

fast_block_reasons["fast_memory_persistence_signal"] if {
  category_present("memory_persistence_manipulation")
}

fast_quarantine_reasons["fast_single_high_signal"] if {
  input.findingCounts.bySeverity.high == 1
}

balanced_block_reasons["balanced_high_or_critical_signal"] if {
  input.findingCounts.bySeverity.high > 0
}

balanced_block_reasons["balanced_high_or_critical_signal"] if {
  input.findingCounts.bySeverity.critical > 0
}

balanced_quarantine_reasons["balanced_medium_signal"] if {
  input.findingCounts.bySeverity.medium > 0
}

strict_block_reasons["strict_any_medium_or_higher_signal"] if {
  input.findingCounts.bySeverity.medium > 0
}

strict_block_reasons["strict_any_medium_or_higher_signal"] if {
  input.findingCounts.bySeverity.high > 0
}

strict_block_reasons["strict_any_medium_or_higher_signal"] if {
  input.findingCounts.bySeverity.critical > 0
}

strict_quarantine_reasons["strict_low_signal"] if {
  input.findingCounts.bySeverity.low > 0
}

fast_block_reason_codes := sort([reason | fast_block_reasons[reason]])
fast_quarantine_reason_codes := sort([reason | fast_quarantine_reasons[reason]])
balanced_block_reason_codes := sort([reason | balanced_block_reasons[reason]])
balanced_quarantine_reason_codes := sort([reason | balanced_quarantine_reasons[reason]])
strict_block_reason_codes := sort([reason | strict_block_reasons[reason]])
strict_quarantine_reason_codes := sort([reason | strict_quarantine_reasons[reason]])

fast_block_match_ids := sort([id | fast_block_match_set[id]])
fast_quarantine_match_ids := sort([id | fast_quarantine_match_set[id]])
balanced_block_match_ids := sort([id | balanced_block_match_set[id]])
balanced_quarantine_match_ids := sort([id | balanced_quarantine_match_set[id]])
strict_block_match_ids := sort([id | strict_block_match_set[id]])
strict_quarantine_match_ids := sort([id | strict_quarantine_match_set[id]])

fast_block_match_set[finding.findingId] if {
  input.findingCounts.bySeverity.critical > 0
  finding := input.findings[_]
  finding.severity == "critical"
}

fast_block_match_set[finding.findingId] if {
  input.findingCounts.bySeverity.high >= 2
  finding := input.findings[_]
  finding.severity == "high"
}

fast_block_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.category == "indirect_prompt_injection"
}

fast_block_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.category == "memory_persistence_manipulation"
}

fast_quarantine_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.severity == "high"
}

balanced_block_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.severity == "high"
}

balanced_block_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.severity == "critical"
}

balanced_quarantine_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.severity == "medium"
}

strict_block_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.severity == "medium"
}

strict_block_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.severity == "high"
}

strict_block_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.severity == "critical"
}

strict_quarantine_match_set[finding.findingId] if {
  finding := input.findings[_]
  finding.severity == "low"
}

category_present(category) if {
  finding := input.findings[_]
  finding.category == category
}
