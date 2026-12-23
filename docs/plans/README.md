# Plans and Proposals

**Status:** Navigation index
**Scope:** Planning artifacts, proposals, and recovery runbooks.

Plans are not policy and are not an automatic implementation queue. Start from the
[Product Knowledge Map](../0_PRODUCT_KNOWLEDGE_MAP.md), the active [TODO](../../TODO.md), and the
relevant Feature Card. A plan may explain a prior approach, a proposal, or a pending decision; its
own status line defines whether it is active, blocked, implemented, or retained only as history.

Before implementing from a plan, confirm that its assumptions still match the current SSoT,
contracts, and code. Where they conflict, the SSoT and explicit user instruction win. Historical
plans remain here for decision traceability and must not silently restore obsolete routes, models,
or workflows.

The attachment recovery plan is retained as a historical recovery runbook because its migrations
and verification commands remain in the repository. It does not create new attachment policy.

New Feature work records its plan in the Feature folder stages (`problem.md` to `breakdown.md`)
under [Agent Guidelines §2B](../4_AGENT_DEV_GUIDELINES.md#2b-tahap-sdlc-feature-staged-feature-sdlc).
Small changes on the Quick path use the [Quick Card template](QUICK_CARD_TEMPLATE.md).

Rencana [Qlick Hub Product MCP](../features/QLICKHUB-PRODUCT-MCP/README.md) mencatat satu server MCP
untuk semua role dari agent pilihan, rilis bertahap v1–v3; perluasan semua role ada di
[rencana perluasan](QLICKHUB_MCP_ALL_ROLES_PLAN.md) (Owner memilih K1–K8, 2026-11-18). OAuth
provider, host, ADR/SSoT Apply dan write agent, serta breakdown implementasi masih menunggu keputusan.
[Rencana spike OAuth dan hosting](QLICKHUB_MCP_OAUTH_HOSTING_SPIKE_PLAN.md) menunggu persetujuan Owner.

Aktif: [Semua kerjaan yang belum beres, per fase](REMAINING_WORK_PHASES_PLAN.md) — urutan kerja dan
keputusan yang masih terbuka (2026-12-23).

Aktif: [Rencana lanjutan F1–F4](QLICKHUB_FOLLOWUP_F1_F4_PLAN.md) — jadwal subtask, referensi & media,
perubahan Brief, dan alur rilis (2026-11-07).
