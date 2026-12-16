# FEAT-PO-CLICKUP-FLOW — QA Path

**Applicable Policy IDs:** DOC-005, AUTH-002, AUTH-009, QA-001, RELEASE-001, RELEASE-002

## Inputs and preconditions

- Terautentikasi sebagai `qa` pada Workspace aktif dan terhubung dengan Subtask QA pada Feature terkait.

## Actions and evidence

- Membaca properti Feature (mode baca-saja), memeriksa cakupan, dan meninjau bug serta aktivitas pada `FeatureContextRail`.
- Mengakses tab Diskusi untuk koordinasi dengan PO/Developer tanpa dapat mengedit planning field (`FLOW-002`) atau mengambil alih Keputusan Rilis PO (`RELEASE-002`).

## Outputs and handoff

- Menyampaikan status uji, bug/retest, dan QA Sign-off agar muncul langsung pada panel kesiapan rilis di `FeatureContextRail`.
