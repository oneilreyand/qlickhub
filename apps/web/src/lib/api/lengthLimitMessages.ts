/** Field names the API reports, as the user sees them in the forms. */
const FIELD_LABELS: Record<string, string> = {
  description: 'Deskripsi',
  title: 'Judul',
};

/**
 * Turns the API's length-limit detail ("description: String must contain at most 20000
 * character(s)") into a sentence that names the field and the limit. Returns undefined for any
 * other message, so the caller keeps its generic copy.
 */
export function explainLengthLimit(serverMessage: string): string | undefined {
  const match = /(?:^|[\s,;])(?:([\w.]+): )?String must contain at most (\d+) character/i.exec(
    serverMessage,
  );
  if (!match) return undefined;
  const label = FIELD_LABELS[match[1] ?? ''] ?? 'Salah satu isian';
  const limit = Number(match[2]).toLocaleString('id-ID');
  return `${label} terlalu panjang. Maksimal ${limit} karakter; ringkas isinya lalu simpan lagi.`;
}
