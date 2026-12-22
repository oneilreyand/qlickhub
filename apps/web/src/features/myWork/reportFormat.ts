/** Date and list wording shared by the "Laporan Saya" mappers. */
const dayMonth = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const WEEKDAY = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAY_MS = 86_400_000;

export const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const formatDayMonth = (iso: string) => dayMonth.format(asDate(iso));
export const weekdayLabel = (iso: string) => WEEKDAY[asDate(iso).getUTCDay()];

/** "16 – 21 Des", "28 Des – 3 Jan", or one date. */
export function formatDayRange(from: string, to: string): string {
  if (from === to) return formatDayMonth(to);
  const isSameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${isSameMonth ? asDate(from).getUTCDate() : formatDayMonth(from)} – ${formatDayMonth(to)}`;
}

/** "hari ini", "besok", "kemarin", otherwise the date. */
export function relativeDay(iso: string, today: string): string {
  const days = Math.round((asDate(iso).getTime() - asDate(today).getTime()) / DAY_MS);
  if (days === 0) return 'hari ini';
  if (days === 1) return 'besok';
  if (days === -1) return 'kemarin';
  return formatDayMonth(iso);
}

/** "A", "A dan B", "A, B, dan C". */
export function joinNames(names: string[]): string {
  if (names.length < 3) return names.join(' dan ');
  return `${names.slice(0, -1).join(', ')}, dan ${names[names.length - 1]}`;
}

export const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
