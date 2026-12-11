import type {
  DeveloperSpecialty,
  MemberAccessOverview,
  MemberAccessPerson,
  WorkspaceRole,
} from '@qlick/contracts';

/** MEMBER-ACCESS-HUB P2: labels and filters shared by the matrix and its cell dialog. */

export const MEMBER_ROLE_LABEL: Record<WorkspaceRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  po: 'Product Owner',
  dev: 'Developer',
  qa: 'QA',
  support: 'Support (CS)',
};

export const SPECIALTY_LABEL: Record<DeveloperSpecialty, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
  mobile: 'Mobile',
  fullstack: 'Fullstack',
};

/** P5: last day of access (the instant `expiresAt` minus 1 ms) as a short Indonesian date. */
export function expiryLastDay(expiresAt: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(Date.parse(expiresAt) - 1));
}

/** P5: `YYYY-MM-DD` of the last day of access, in the browser's time zone, for date inputs. */
export function expiryInputValue(expiresAt: string | null): string {
  if (!expiresAt) return '';
  const last = new Date(Date.parse(expiresAt) - 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`;
}

export type MemberAccessTab = 'all' | 'pending' | 'temporary';

export interface MemberAccessFilter {
  tab: MemberAccessTab;
  query: string;
  role: 'all' | WorkspaceRole;
}

export interface MemberCellTarget {
  person: MemberAccessPerson;
  workspaceId: string;
}

export function cellLabel(role: WorkspaceRole, specialties: DeveloperSpecialty[]): string {
  const base = MEMBER_ROLE_LABEL[role];
  return role === 'dev' && specialties.length
    ? `${base} · ${specialties.map((s) => SPECIALTY_LABEL[s]).join(', ')}`
    : base;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

export function filterPeople(
  overview: MemberAccessOverview,
  filter: MemberAccessFilter,
): MemberAccessPerson[] {
  const query = filter.query.trim().toLowerCase();
  return overview.people.filter((person) => {
    if (filter.tab === 'pending' && person.activation !== 'pending') return false;
    if (filter.tab === 'temporary' && !hasTemporaryAccess(person)) return false;
    if (filter.role !== 'all' && !person.memberships.some((m) => m.role === filter.role)) {
      return false;
    }
    if (!query) return true;
    return person.name.toLowerCase().includes(query) || person.email.toLowerCase().includes(query);
  });
}

/** MEMBER-ACCESS-HUB P7 (U6): someone with an end date in at least one Workspace. */
export const hasTemporaryAccess = (person: MemberAccessPerson) =>
  person.memberships.some((membership) => membership.expiresAt !== null);

/** P7: the membership whose access ends first, for the status column (`expired` from the server). */
export function earliestExpiry(
  person: MemberAccessPerson,
): { expiresAt: string; expired: boolean } | null {
  const limited = person.memberships
    .filter((membership) => membership.expiresAt !== null)
    .sort((a, b) => Date.parse(a.expiresAt!) - Date.parse(b.expiresAt!));
  const first = limited[0];
  return first ? { expiresAt: first.expiresAt!, expired: first.expired } : null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Split on commas, semicolons, spaces or new lines; lower-case and de-duplicate. */
export function parseEmails(raw: string): { valid: string[]; invalid: string[] } {
  const parts = raw
    .split(/[\s,;]+/)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  const unique = [...new Set(parts)];
  return {
    valid: unique.filter((part) => EMAIL_PATTERN.test(part)),
    invalid: unique.filter((part) => !EMAIL_PATTERN.test(part)),
  };
}
