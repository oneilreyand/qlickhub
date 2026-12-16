# FEAT-PO-CLICKUP-FLOW — Tahap 5: Test & Review

**Status:** Berjalan
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, UI-001, UI-002, UI-003, UI-004, UI-005, DOC-005

Level bukti mengikuti `docs/4_AGENT_DEV_GUIDELINES.md` §2A.C: E0 klaim · E1 inspeksi · E2 dieksekusi ·
E3 persisten (PostgreSQL) · E4 runtime/UAT.

## 1. Matriks AC → bukti

| AC     | Phase | Bukti dibutuhkan | Bukti tercapai | Unit/UI                                                                  | API/PostgreSQL | UAT/runtime                         | Status   |
| ------ | ----- | ---------------- | -------------- | ------------------------------------------------------------------------ | -------------- | ----------------------------------- | -------- |
| AC-1.1 | P1    | E2               | E2             | `FeaturePropertiesBar.test.tsx`, `TaskDetailDrawer.test.tsx` (1049/1049) | N/A (FE only)  | Menunggu browser/preview post-PR    | Kandidat |
| AC-1.2 | P1    | E2               | E2             | `FeatureContextRail.test.tsx`, `FeatureDetailPage.test.tsx`              | N/A (FE only)  | Menunggu browser/preview post-PR    | Kandidat |
| AC-1.3 | P1    | E2/E4            | E2             | `theme:check`, `lint`, `apps/web typecheck`, `build:web`                 | N/A (FE only)  | Responsive E4 menunggu preview/prod | Gap E4   |

## 2. Outcome pemeriksaan

| Perintah / observasi                  | Environment | Exit code | Pass / fail / skip / warn                                                                                                                                                                      | AC          | Outcome           | Tindak lanjut                                                   |
| ------------------------------------- | ----------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------- | --------------------------------------------------------------- |
| `npm --prefix apps/web run test`      | local       | 0         | 182 files, 1049 passed, 0 failed                                                                                                                                                               | AC-1.1..1.3 | sukses            | —                                                               |
| `npm --prefix apps/web run typecheck` | local       | 0         | 0 errors                                                                                                                                                                                       | AC-1.1..1.3 | sukses            | —                                                               |
| `npm run build:web`                   | local       | 0         | 1882 modules transformed                                                                                                                                                                       | AC-1.3      | sukses            | —                                                               |
| `npm run validate`                    | local       | 2         | `docs:check`, `docsys:test` (25/29, 4 browser skip), `docs:completeness`, `theme:check`, `lint` pass; `apps/api` typecheck fail (37 missing `@modelcontextprotocol/*` in local `node_modules`) | AC-1.3      | gagal (env lokal) | Tidak mengubah lockfile/API; verifikasi penuh berjalan di CI PR |

## 3. Bukti UI (bila UI berubah)

| Layar / state               | Phone                                                                               | Tablet            | Desktop           | Keyboard & a11y                                                                                   | Link screenshot |
| --------------------------- | ----------------------------------------------------------------------------------- | ----------------- | ----------------- | ------------------------------------------------------------------------------------------------- | --------------- |
| `/work/features/:featureId` | Gap (layout CSS & test unit terverifikasi; bukti visual E4 menunggu deploy/browser) | Gap (menunggu E4) | Gap (menunggu E4) | `aria-label`, `role="tablist"`, `min-h-[44px]` mobile, `useDismissableLayer` Escape/click-outside | —               |

## 4. Quality review (AI-010)

| Dimensi                     | Metode & scope                                                                        | Temuan                                                                                                                                                                                            | Status                   |
| --------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Reuse / DRY                 | Inspeksi `atoms/`, `molecules/`, `taskDetail/`, `utils/`                              | Memakai ulang `TaskStatusBadge`, `ReleaseReadinessSignal`, `FeatureBugRail`, `TaskCommentBox`, `HandoffTimeline`, `summarizeFeatureBugs`, `getTaskScheduleValidationIssue`, `useDismissableLayer` | resolved                 |
| Duplikasi / tumpang tindih  | Inspeksi `TaskDetailDrawer.tsx` & `FeatureStagePanels.tsx`                            | Saat `showFeatureSplitRail` aktif, `FeatureStageLayout` tidak digandakan; stage rail dialirkan ke `FeatureContextRail`; `FeatureSpecDraftPanel` memakai `stackLayout` agar tidak muncul 3 kolom   | resolved                 |
| Kode usang / tidak terpakai | `eslint` + `tsc --noEmit` + inspeksi `FeatureDetailPage.tsx`                          | `ReleaseAssurancePanel` wrapper lama di bawah halaman diganti prop `releasePanel` ke rail; tidak ada import/export mati                                                                           | none found               |
| Boundary & best practice    | Inspeksi `FeaturePropertiesBar.tsx`, `FeatureContextRail.tsx`, `TaskDetailDrawer.tsx` | Mutasi inline dibatasi ke `canPlan`, error 409 mempertahankan draft popover, `theme:check` dan `docs:check` lulus                                                                                 | resolved                 |
| Bukti regresi               | Vitest full `apps/web` + `typecheck` + `build:web`                                    | 182 files / 1049 passed, 0 failed; E4 visual viewport dicatat sebagai gap sampai verifikasi preview/Production                                                                                    | resolved (dengan gap E4) |

## 5. Hasil verifier

| Phase | Verifier (bukan pelaksana) | Bukti primer yang dicek ulang | Hasil   | AC terdampak / gap                                          |
| ----- | -------------------------- | ----------------------------- | ------- | ----------------------------------------------------------- |
| P1    | Menunggu CI / Review       | Menunggu check PR GitHub      | Pending | E4 visual 3 viewport & Light/Dark serta CI `validate` penuh |
