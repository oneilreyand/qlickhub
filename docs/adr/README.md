# Architecture Decision Records

**Status:** Active index
**Scope:** Approved architectural and product decisions. An ADR explains _why_ a decision was
made; the affected SSoT documents remain the canonical operating rules.

Read the current Architecture, Workflow, and Policy Registry first. Use an ADR when a task needs
the decision history, then follow its links to the canonical rule and implementation evidence.

| ADR                                                                           | Decision                                                               |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [ADR-001](ADR-001-CORE-DOMAIN-AND-COLLABORATION-DECISIONS.md)                 | Core domain, RBAC, traceability, and evidence storage                  |
| [ADR-002](ADR-002-DEVELOPER-SPECIALTIES-AND-DELIVERY-ASSIGNMENT.md)           | Developer specialties and delivery-area assignment                     |
| [ADR-003](ADR-003-DISTRIBUTED-LINK-PREVIEW-RATE-LIMIT.md)                     | Distributed link-preview rate limiting                                 |
| [ADR-004](ADR-004-CREDENTIAL-RESET-SESSION-REVOCATION.md)                     | Credential reset and session revocation                                |
| [ADR-005](ADR-005-CREDENTIAL-SECURITY-AUDIT.md)                               | Credential security audit                                              |
| [ADR-006](ADR-006-POSTGRESQL-LINK-PREVIEW-RATE-LIMIT.md)                      | PostgreSQL link-preview rate limiting                                  |
| [ADR-007](ADR-007-TASK-SCHEDULE-DATE-PAIR.md)                                 | Complete Task and Subtask timeline date pairs                          |
| [ADR-008](ADR-008-WORKSPACE-PERMANENT-DELETION.md)                            | Workspace permanent deletion                                           |
| [ADR-009](ADR-009-DISCUSSION-AUTHOR-ONLY-MUTATION.md)                         | Author-only Discussion mutation                                        |
| [ADR-010](ADR-010-PRODUCT-BRIEF-REQUIREMENT-CONTEXT-OWNERSHIP.md)             | Product Brief and Requirement context ownership                        |
| [ADR-011](ADR-011-QA-SUBTASK-LIFECYCLE-ALIGNMENT.md)                          | QA Subtask execution lifecycle without self-review                     |
| [ADR-012](ADR-012-GUARDED-MISTAKEN-REQUIREMENT-DELETION.md)                   | Guarded mistaken Requirement deletion                                  |
| [ADR-013](ADR-013-SDLC-READINESS-TRIAGE-REVIEW-AND-LEGACY-GOVERNANCE.md)      | SDLC readiness, triage, review, and legacy governance                  |
| [ADR-014](ADR-014-QA-EVIDENCE-EXECUTION-AND-RELEASE-ASSURANCE.md)             | QA evidence execution and release assurance                            |
| [ADR-015](ADR-015-QA-DIRECT-TEST-CASE-ACTIVATION.md)                          | Direct QA Test Case activation                                         |
| [ADR-016](ADR-016-VENDOR-NEUTRAL-AI-WORK-ASSURANCE.md)                        | Vendor-neutral AI Work Assurance Protocol                              |
| [ADR-017](ADR-017-AI-PLAN-APPROVAL-AND-EVIDENCE-OUTCOMES.md)                  | AI plan approval and evidence outcomes                                 |
| [ADR-018](ADR-018-AI-STEP-APPROVAL-AND-QUALITY-REVIEW.md)                     | AI step approval and evidence-backed quality review                    |
| [ADR-019](ADR-019-CROSS-LAYER-QUALITY-PERFORMANCE-AND-AI-TECHNOLOGY-GATES.md) | Cross-layer quality, performance, and AI technology gates              |
| [ADR-020](ADR-020-VERIFIABLE-AGENT-CHANGE-APPROVAL-ENFORCEMENT.md)            | Verifiable agent change-approval enforcement                           |
| [ADR-021](ADR-021-TASK-BOUND-AGENT-WRITE-BROKER.md)                           | Task-bound agent write broker for the QlickHub pilot                   |
| [ADR-022](ADR-022-FEATURE-KNOWLEDGE-TREE.md)                                  | Feature documentation tree, role paths, and diagram entry              |
| [ADR-023](ADR-023-DELIVERY-CAPACITY-TIMELINE.md)                              | Delivery-capacity Timeline semantics and detail disclosure             |
| [ADR-024](ADR-024-WORKLOAD-CONFLICT-AND-CROSS-WORKSPACE-PRIVACY-BOUNDARY.md)  | Workload conflict and cross-Workspace privacy boundary                 |
| [ADR-025](ADR-025-APPROVAL-WINDOWS-FOR-AGENT-WORK.md)                         | Approval Windows for bounded agent work                                |
| [ADR-026](ADR-026-CONCISE-AGENT-DELIVERY-FLOW.md)                             | Concise delivery flow with one bounded approval                        |
| [ADR-027](ADR-027-AUTONOMOUS-AGENT-OPERATIONS.md)                             | Policy-bound autonomous agent operations (Proposed — not in force)     |
| [ADR-028](ADR-028-TIERED-AUTO-MERGE.md)                                       | Tiered auto-merge for agent pull requests                              |
| [ADR-029](ADR-029-STAGED-FEATURE-SDLC.md)                                     | Staged feature SDLC with visible stage gates                           |
| [ADR-030](ADR-030-SDLC-GATE-ENFORCEMENT.md)                                   | SDLC gate enforcement in CI                                            |
| [ADR-031](ADR-031-QA-REJECTION-AND-UNVERIFIED-BUG-GATE.md)                    | QA rejection while gates fail; all-severity Bug gate                   |
| [ADR-032](ADR-032-AUTO-READINESS-BASELINE-AND-QA-TEST-CASE-LIFECYCLE.md)      | Automatic readiness baseline; QA Test Case auto-active, delete, edit   |
| [ADR-033](ADR-033-DOCUMENTATION-COMPLETENESS-RATCHET.md)                      | Documentation completeness ratchet and local developer portal          |
| [ADR-034](ADR-034-UI-THEME-CONTRACT-AND-COVERAGE-GATE.md)                     | Light/Dark theme contract and coverage gate                            |
| [ADR-035](ADR-035-SIMPLIFIED-SHELL-AND-FEATURE-DETAIL-PAGE.md)                | Simplified shell and Feature detail as a page                          |
| [ADR-036](ADR-036-FEATURE-SPEC-REQUIRED-FIELDS-AND-AGENT-READY-WRITES.md)     | Feature Spec, server-enforced required fields, agent-ready writes      |
| [ADR-037](ADR-037-DESIGN-ASSET-WORKFLOW.md)                                   | Design asset workflow: canvas source and WebP exports                  |
| [ADR-038](ADR-038-FULLSTACK-ASSIGNMENT-AND-OPEN-CLAIM.md)                     | Fullstack assignment and atomic open claims                            |
| [ADR-039](ADR-039-PRODUCTION-MIGRATION-GATE.md)                               | Production migration gate via the public health check                  |
| [ADR-040](ADR-040-SCHEDULED-JOBS-VIA-SUPABASE-CRON.md)                        | Scheduled jobs via Supabase Cron and a backend-only bearer secret      |
| [ADR-041](ADR-041-QA-READINESS-PER-REQUIREMENT-AND-SERVER-SIDE-QA-FLOW.md)    | QA readiness per Requirement and a server-side QA flow                 |
| [ADR-042](ADR-042-SUBTASK-SCHEDULE-WITHIN-FEATURE.md)                         | Subtask schedule within Feature                                        |
| [ADR-043](ADR-043-TASK-SCOPED-READ-ACCESS.md)                                 | Task-scoped reads follow task-level access                             |
| [ADR-044](ADR-044-WORK-CALENDAR-EFFORT-AND-CAPACITY.md)                       | Work calendar, effort points, personal capacity                        |
| [ADR-045](ADR-045-TASK-BLOCKERS-AND-FEATURE-HEALTH.md)                        | Task blockers and Feature health                                       |
| [ADR-046](ADR-046-MEMBER-ACCESS-HUB-AND-TIME-BOUND-MEMBERSHIP.md)             | Member & Access hub, time-bound membership                             |
| [ADR-047](ADR-047-CROSS-WORKSPACE-TASK-RELATIONS.md)                          | Cross-workspace task relations and redaction                           |
| [ADR-048](ADR-048-BUG-SOURCES-AND-TRIAGE.md)                                  | Bug sources, developer-reported bugs and triage (Accepted)             |
| [ADR-049](ADR-049-USER-TICKETS-SUPPORT-ROLE.md)                               | User tickets, the support role and reporter data (Accepted)            |
| [ADR-050](ADR-050-SUPABASE-DATA-API-LOCKDOWN.md)                              | Supabase Data API lockdown: RLS on, API roles revoked (Accepted)       |
| [ADR-051](ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md)                            | MCP OAuth 2.1 (`oidc-provider`), Express hosting, hardening (Accepted) |
| [ADR-052](ADR-052-MCP-AGENT-CONFIRMATION-AND-AI-001.md)                       | MCP agent confirmation & AI-001 / K3 = a boundaries (Accepted)         |
| [ADR-053](ADR-053-OWNER-ONLY-ADMIN-ROLE.md)                                   | Only the Workspace Owner grants, changes or removes Admin (Accepted)   |
| [ADR-054](ADR-054-QA-KPI-DATA-AND-PRODUCT-RELEASES.md)                        | QA KPI work data, product Releases (Accepted)                          |
| [ADR-055](ADR-055-ROLE-REPORTS.md)                                            | Role reports: hand-off punctuality, waiting on others (Accepted)       |
| [ADR-056](ADR-056-ROLE-WORKLOAD.md)                                           | Role workload: work still left ÷ capacity still left (Accepted)        |
| [ADR-057](ADR-057-ACTIVE-TEST-CASE-NEEDS-CRITERIA.md)                         | A Test Case needs a mapped AC before it is active (Accepted)           |
| [ADR-058](ADR-058-QA-ONLY-TEST-CASE-IMPORT.md)                                | Only QA imports Test Cases; new Test Cases start as drafts (Accepted)  |
| [ADR-059](ADR-059-BUG-VERIFICATION-WITHOUT-TEST-RESULT.md)                    | Bugs without a Test Result are verified with evidence (Accepted)       |
| [ADR-060](ADR-060-CALM-BLUE-ACCENT.md)                                        | Calm blue replaces lime as the accent color (Accepted)                 |
| [ADR-061](ADR-061-THREE-STATUS-COLORS.md)                                     | Three colors: blue, amber, rose; areas are neutral (Accepted)          |
| [ADR-062](ADR-062-FEATURE-CONTENT-READ-ACCESS.md)                             | Feature content follows Feature access on every door (Accepted)        |
| [ADR-063](ADR-063-WORK-CHANGES-FOLLOW-RESPONSIBILITY.md)                      | Work is changed by the person responsible for it                       |
| [ADR-064](ADR-064-TEST-CASE-WITH-EVERY-CHANGE.md)                             | Every application change names its Test Cases (Accepted)               |
