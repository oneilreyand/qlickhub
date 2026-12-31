import {
  developerSupportsDeliveryArea,
  type DeliveryArea,
  type DeveloperSpecialty,
} from '@qlick/contracts';

/**
 * FLOW-003 and FLOW-014: who the assignee list offers for one delivery area. The API decides; this
 * only keeps the list from offering someone it would refuse.
 */
export function isEligibleForDeliveryArea(
  member: { role: string; specialties?: DeveloperSpecialty[] },
  area: DeliveryArea,
): boolean {
  if (area === 'qa') return member.role === 'qa';
  if (['owner', 'admin', 'po'].includes(member.role)) return true;
  return member.role === 'dev' && developerSupportsDeliveryArea(member.specialties || [], area);
}
