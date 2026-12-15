/**
 * Copy for a 403 on a work page (UXP-4b, F20). A 403 most often comes from a member of the same
 * Workspace whose role or assignment does not allow the page, so the text must not claim the item
 * sits in a Workspace they cannot reach.
 */
export function accessDeniedDescription(subject: string): string {
  return `Peran atau penugasan Anda belum mengizinkan membuka ${subject} ini. Minta PO atau Admin Workspace bila Anda perlu akses.`;
}
