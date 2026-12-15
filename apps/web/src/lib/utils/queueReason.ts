import type { WorkQueueItem } from '@qlick/contracts';

/**
 * Catatan revisi yang sama sudah tampil di kotak pesan; alasan cukup menyebut bahwa perbaikan
 * diminta agar catatan tidak tercetak dua kali (F21).
 */
export function queueReasonText(item: Pick<WorkQueueItem, 'reason' | 'lastMessage'>): string {
  const note = item.lastMessage?.body.trim();
  const prefix = 'Perbaikan diminta: ';
  if (note && item.reason.startsWith(prefix) && item.reason.slice(prefix.length).trim() === note) {
    return 'Perbaikan diminta; lihat catatan di bawah.';
  }
  return item.reason;
}
