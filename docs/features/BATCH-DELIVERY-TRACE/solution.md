# BATCH-DELIVERY-TRACE — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner, 2026-12-21 ("ok lanjutkan")
**Problem:** [problem.md](problem.md)
**ADR:** Tidak perlu — tidak mengubah kebijakan produk, skema, atau authorization (`AUTH-013` tetap sama).

## Opsi yang Dievaluasi

| Opsi                                                                                                     | Pro                                                                                                                                  | Kontra                                                            | Keputusan   |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ----------- |
| A. Endpoint batch ringkasan `/workspaces/:workspaceId/delivery-trace-summary` (pola `release-readiness`) | 1 HTTP request, payload kecil (`structural` + `execution` saja), query SQL konstan, `AUTH-013` per Feature, endpoint lama tetap utuh | Menambah 1 endpoint & schema additive (`DOC-006`)                 | **Dipilih** |
| B. Lazy-load saat hover/expand                                                                           | Tanpa endpoint baru                                                                                                                  | Menghilangkan sinyal status gagal/coverage dari daftar Task Hub   | Ditolak     |
| C. Tidak dikerjakan                                                                                      | Tanpa perubahan kode                                                                                                                 | Fan-out N+1 HTTP/DB tetap memburuk linear terhadap jumlah Feature | Ditolak     |
