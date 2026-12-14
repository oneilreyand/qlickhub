# LEGACY-AI-GENERATOR-REMOVAL — Tahap 5: Test & Review

**Status:** Menunggu persetujuan
**Gerbang:** G5 — verifier/CI
**Applicable Policy IDs:** TEST-001, SDLC-001

Database: PostgreSQL 17 sekali pakai (embedded, port 5432 lokal di VM kerja), `qa_management_test`
dibuat kosong lalu `npm run db:migrate:test` dari migrasi kanonis.

| AC     | Perintah                                                                               | Exit  | Hasil                                                                                                                                                                                                          | Level |
| ------ | -------------------------------------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| AC-1.1 | `node --test dist/modules/ai/__tests__/legacyAiGeneratorRemovedApiIntegration.test.js` | 0     | 4/4 lulus                                                                                                                                                                                                      | E3    |
| AC-2.1 | `node --test` untuk semua test `featureSpec*` dan `taskEffort*`                        | 0     | 95/95 lulus                                                                                                                                                                                                    | E3    |
| AC-2.1 | Suite API penuh (130 file, 5 batch paralel)                                            | 0 / 1 | 794/796 lulus; 2 gagal hanya saat paralel (`memberImportApiIntegration` hitungan 183≠184, `e2eDemonstration` error IPC runner) dan lulus saat dijalankan sendiri (4/4, 7/7); keduanya tidak menyentuh modul AI | E3    |
| AC-3.1 | `npm --prefix packages/contracts test`                                                 | 0     | 111/111 lulus                                                                                                                                                                                                  | E2    |
| AC-3.1 | `npm run typecheck` (contracts, api, web)                                              | 0     | lulus                                                                                                                                                                                                          | E2    |

## Quality review (§2A.H)

- Reuse: writer bersama `aiTaskDraftPersistence` dipertahankan untuk Feature Spec Apply.
- Duplikasi: klien Gemini ganda (`geminiClient.ts` vs `featureSpecAiClient.ts`) — yang lama dihapus.
- Kode usang: route, controller, service, skema chat/generate dihapus; tidak ditemukan pemakai lain (`grep`).
- Test: test generator lama dihapus bersama kodenya; diganti test 404.
- Dokumentasi: kartu AI Task Generator diarsipkan; kontrak SIMPLE-UI-DELIVERY-FLOW dicatat.

Verifier independen: belum — menunggu CI dan review Owner pada PR.
