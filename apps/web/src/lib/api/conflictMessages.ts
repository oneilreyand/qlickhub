/**
 * Indonesian explanations for 409 CONFLICT messages from the QA, Bug, and release workflows
 * (UX-POLISH-AUDIT UXP-2). Each entry matches a lower-case fragment of the API message and says
 * what blocked the action and what to do next, so a QA or Developer is not left with a generic
 * "data telah berubah" message. Messages not listed here keep the generic fallback.
 */
const CONFLICT_MESSAGES: ReadonlyArray<readonly [fragment: string, message: string]> = [
  // Test Case and Test Cycle
  [
    'test case revision requirements must all belong to the test cycle readiness baseline',
    'Test Case ini memakai Requirement di luar Baseline Kesiapan siklus uji yang aktif. Perbarui Test Case agar hanya memakai Requirement dari baseline itu, atau minta PO membuat baseline baru.',
  ],
  [
    'an active test case revision is required for a new scoped test run',
    'Test Case ini tidak punya revisi aktif. Aktifkan Test Case dulu sebelum menjalankan uji.',
  ],
  [
    'an in-progress test cycle owned by the assigned qa is required',
    'Belum ada siklus uji yang berjalan untuk QA penanggung jawab. Mulai siklus uji (build dan lingkungan) dari halaman subtask QA.',
  ],
  [
    'a persisted feature readiness baseline is required before creating a scoped test cycle',
    'Siklus uji belum bisa dimulai karena Feature belum punya Baseline Kesiapan. Minta PO menyetujui Brief Produk Feature ini.',
  ],
  [
    'test run scope must exactly match the selected test cycle candidate, build, and environment',
    'Build atau lingkungan uji berbeda dengan siklus uji yang dipilih. Pilih siklus uji yang sesuai, atau mulai siklus baru untuk build ini.',
  ],
  [
    'acceptance criteria can only be mapped on a draft test case revision',
    'Kriteria Penerimaan hanya bisa diubah pada Test Case draf. Buat revisi baru Test Case untuk mengubahnya.',
  ],
  [
    'test case tidak dapat dihapus karena sudah memiliki riwayat eksekusi pengujian',
    'Test Case ini sudah pernah dijalankan sehingga tidak bisa dihapus. Nonaktifkan Test Case bila tidak dipakai lagi.',
  ],
  [
    'test case tidak dapat dihapus karena dipakai sebagai tindak lanjut bug production',
    'Test Case ini dipakai sebagai tindak lanjut Bug production. Ganti dulu Test Case tindak lanjut di Bug itu, lalu hapus lagi.',
  ],
  [
    'external reference',
    'Kode referensi eksternal ini sudah dipakai Test Case lain di Workspace ini. Gunakan kode lain.',
  ],
  [
    'assigned qa subtask must belong to a root feature',
    'Subtask QA harus berada di bawah sebuah Feature.',
  ],
  ['subtask qa harus memiliki parent feature', 'Subtask QA harus berada di bawah sebuah Feature.'],
  // Test Run and Result
  [
    'this test run already has an immutable result',
    'Hasil uji untuk run ini sudah tersimpan dan tidak bisa diubah. Muat ulang halaman untuk melihat hasilnya, atau jalankan uji baru.',
  ],
  [
    'this test run is already finalized and cannot be overwritten',
    'Run uji ini sudah selesai dan tidak bisa ditimpa. Jalankan uji baru bila perlu mengulang.',
  ],
  [
    'duplicate evidence link detected in test result payload',
    'Ada tautan bukti yang sama lebih dari sekali. Hapus tautan yang dobel lalu simpan lagi.',
  ],
  [
    'this evidence link is already attached to this test result',
    'Tautan bukti ini sudah terpasang di hasil uji ini.',
  ],
  [
    'scoped test result has no sealed initial evidence manifest',
    'Hasil uji ini belum punya paket bukti yang terkunci. Jalankan uji baru untuk mencatat hasil dengan bukti.',
  ],
  // Bug fix and retest
  [
    'bug must be in progress before a resolution is recorded',
    'Mulai kerjakan Bug ini dulu sebelum mengirim perbaikan.',
  ],
  [
    'bug must have a pending developer resolution before retest',
    'Retest baru bisa dicatat setelah Developer mengirim perbaikan untuk Bug ini.',
  ],
  [
    'bug has no resolution event to retest',
    'Belum ada perbaikan dari Developer yang bisa diretest.',
  ],
  [
    'create an in-progress test cycle for candidate',
    'Retest membutuhkan siklus uji yang berjalan untuk build perbaikan ini. Mulai siklus uji untuk build tersebut di halaman subtask QA, lalu coba lagi.',
  ],
  [
    'contextual retest requires the originating test case and revision to remain active',
    'Test Case asal Bug ini sudah tidak aktif, jadi retest belum bisa dimulai. Aktifkan kembali Test Case itu dulu.',
  ],
  [
    'the originating test case revision is outside the matching test cycle baseline',
    'Test Case asal Bug ini berada di luar baseline siklus uji yang cocok. Minta PO membuat baseline baru atau perbarui Test Case.',
  ],
  [
    'retest result for this resolution is already recorded',
    'Hasil retest untuk perbaikan ini sudah tercatat. Muat ulang halaman untuk melihatnya.',
  ],
  [
    'retest result is already recorded',
    'Hasil retest untuk perbaikan ini sudah tercatat. Muat ulang halaman untuk melihatnya.',
  ],
  [
    'this resolution event already has a different retest result',
    'Perbaikan ini sudah punya hasil retest lain. Muat ulang halaman untuk melihat hasil terbaru.',
  ],
  [
    'retest result must',
    'Hasil retest harus berasal dari run retest untuk perbaikan Bug ini. Mulai retest dari halaman Bug.',
  ],
  [
    'legacy bug evidence has no deterministic scoped run for contextual retest',
    'Bug ini tidak berasal dari hasil uji, jadi belum bisa di-retest. Statusnya tetap Menunggu retest.',
  ],
  [
    'originating run does not belong to this bug feature',
    'Run uji asal tidak berasal dari Feature Bug ini.',
  ],
  [
    'bug retest attempt references a missing test result',
    'Hasil uji untuk retest ini tidak ditemukan. Muat ulang halaman lalu coba lagi.',
  ],
  [
    'this evidence link is already attached to this bug',
    'Tautan bukti ini sudah terpasang di Bug ini.',
  ],
  [
    'only a bug waiting for triage can be triaged',
    'Bug ini sudah ditriase. Muat ulang halaman untuk melihat statusnya.',
  ],
  [
    'only a verified bug can be reopened this way',
    'Hanya Bug yang sudah terverifikasi yang bisa dibuka kembali dengan cara ini.',
  ],
  // Assignment, review, and membership (FLOW-014, AUTH-022)
  [
    'completed or canceled subtasks cannot change assignment',
    'Pelaksana Subtask yang sudah selesai atau dibatalkan tidak bisa diganti. Buka kembali Subtask-nya dulu.',
  ],
  [
    'developer work can be approved or returned only while it is in review',
    'Kerjaan Developer baru bisa disetujui atau dikembalikan setelah dikirim ke QA.',
  ],
  [
    'active work before changing their role',
    'Anggota ini masih memegang kerjaan. Alihkan atau selesaikan dulu, lalu ubah perannya.',
  ],
  [
    'active work before removal',
    'Anggota ini masih memegang kerjaan. Alihkan atau selesaikan dulu, lalu keluarkan dari Workspace.',
  ],
  // Permanent deletion (DATA-003, DATA-004)
  [
    'permanent deletion is allowed only when every selected requirement is linked exclusively',
    'Ada Requirement yang juga dipakai di Task atau Subtask lain. Lepaskan dari sana dulu, atau tandai tidak berlaku.',
  ],
  [
    'permanent deletion cannot remove requirements used by delivery history',
    'Requirement ini sudah dipakai Test Case, Bug, Baseline Kesiapan, atau Temuan, jadi tidak bisa dihapus permanen. Tandai tidak berlaku saja.',
  ],
  [
    'workspace must be archived before permanent deletion',
    'Arsipkan Workspace dulu sebelum menghapusnya secara permanen.',
  ],
  // QA Sign-off and Release Decision
  [
    'qa sign-off requires the assigned qa subtask to be completed first',
    'Selesaikan subtask QA dulu sebelum mencatat Persetujuan QA.',
  ],
  [
    'a rejected qa sign-off requires the assigned qa subtask to be in progress or completed',
    'Penolakan QA hanya bisa dicatat saat subtask QA sedang dikerjakan atau sudah selesai.',
  ],
  [
    'qa sign-off candidate does not match the current scoped evidence',
    'Bukti uji berubah sejak Persetujuan QA disiapkan. Muat ulang halaman lalu catat persetujuan lagi.',
  ],
  ['qa sign-off has already been cancelled', 'Persetujuan QA ini sudah dibatalkan.'],
  [
    'cancel the related release decision before cancelling this qa sign-off',
    'Batalkan Keputusan Rilis yang memakai Persetujuan QA ini terlebih dahulu.',
  ],
  [
    'qa subtask completion is blocked by persisted feature evidence',
    'Subtask QA belum bisa diselesaikan karena bukti uji Feature belum lengkap. Lihat daftar syarat di panel Persetujuan QA.',
  ],
  [
    'cannot record a release decision against a cancelled qa sign-off',
    'Persetujuan QA yang dipakai sudah dibatalkan. Minta QA mencatat persetujuan baru.',
  ],
  [
    'release decision must reference the latest active qa sign-off',
    'Ada Persetujuan QA yang lebih baru. Muat ulang halaman lalu catat Keputusan Rilis lagi.',
  ],
  [
    'release decision requires a scoped qa sign-off created after the evidence-gate cutover',
    'Keputusan Rilis membutuhkan Persetujuan QA versi baru. Minta QA mencatat persetujuan ulang.',
  ],
  ['release decision has already been cancelled', 'Keputusan Rilis ini sudah dibatalkan.'],
];

/** Returns the Indonesian explanation for a 409 message, or `undefined` when none is known. */
export function explainConflict(serverMessage: string): string | undefined {
  const normalized = serverMessage.toLowerCase();
  return CONFLICT_MESSAGES.find(([fragment]) => normalized.includes(fragment))?.[1];
}
