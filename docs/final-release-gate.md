# Final release gate

Staging is temporary, isolated from production D1. Keep it until the exact candidate has passed live browser inference and owner OAuth/account restore; retirement is a separate owner-approved operation. Never delete the production database or migrate staging learner records into production.

Evidence to inspect:
- Learn Step verification: all 614 bilingual lesson routes, 349 independent labs plus guided project, real SQLite/.NET/WebContainer, four-agent network, desktop/mobile UX, settings and account tests.
- D1 local integration: real local D1 and account contract (not production).
- Account browser test: simulated OAuth destination and two isolated browser devices, synthetic certificate issuance/print view/restore. Actual Google sign-in requires the account owner on the approved deployment.
- Final model artifacts: previous 24 per-profile bilingual cases plus six new Arabic cases. Selection is not counted as generated text; automated acceptance is not semantic proof. Inspect raw text and timings.
- Three real weekly local-model UI choices from different synthetic 14-day journals. The statistical diagnosis is deterministic, while the model ranks three curated workouts using aggregate weekly evidence. Sparse evidence must not trigger model choice. No actual learner data is used. This checks meaningful differences in recommendations for different error families, not independent clinical diagnosis or free-form long-term analysis.
- Live staging workflow: exact release marker, isolated account health, model digests, online/offline real inference and unchanged candidate identity.

No merge until required checks and owner staging sign-in pass. A local preview or an older staging deployment is not evidence of this candidate. If Arabic generation remains unreliable, retain rule-based hints and accurately label selected vs generated content.
