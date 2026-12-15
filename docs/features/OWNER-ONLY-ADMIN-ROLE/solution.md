# OWNER-ONLY-ADMIN-ROLE — Tahap 1: Opsi Solusi

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner melalui chat, 2026-12-15 ("ok jalankan dengan rekomendasimu", D1 = b) dan 2026-12-16 (jawaban: memberi dan menghapus Admin juga khusus Owner)
**Applicable Policy IDs:** SDLC-001, AUTH-002, AUTH-018

## Opsi

| Opsi | Isi                                                                                        | Kelebihan                      | Kekurangan                                    |
| ---- | ------------------------------------------------------------------------------------------ | ------------------------------ | --------------------------------------------- |
| A    | Biarkan seperti sekarang                                                                   | Tanpa kerja                    | Admin saling menurunkan                       |
| B    | Guard server di semua jalur peran (ubah peran, undangan/template, impor) + UI menyesuaikan | Satu aturan, ditegakkan server | Admin perlu Owner untuk Admin baru            |
| C    | Hanya sembunyikan opsi di UI                                                               | Cepat                          | Bukan otorisasi (AUTH-002); API tetap terbuka |

## Decision Snapshot

Opsi B. Keputusan dan konsekuensi di [ADR-053](../../adr/ADR-053-OWNER-ONLY-ADMIN-ROLE.md); policy baru
AUTH-018 di [POLICY_REGISTRY](../../POLICY_REGISTRY.md).
