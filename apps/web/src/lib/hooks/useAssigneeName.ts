import { useCallback } from 'react';
import { useAppSelector } from '../../store/hooks';

/**
 * Name of whoever holds a piece of work. Someone whose access has ended is no longer in the member
 * list, but their work still says who did it (K12).
 */
export function useAssigneeName(): (userId?: string | null) => string | undefined {
  const members = useAppSelector((state) => state.workspace.members);
  const formerAssignees = useAppSelector((state) => state.workspace.formerAssignees);
  return useCallback(
    (userId) => {
      if (!userId) return undefined;
      const member = members.find((item) => item.userId === userId);
      if (member) return member.user?.name || member.user?.email || undefined;
      const former = formerAssignees?.find((item) => item.userId === userId);
      return former ? `${former.name} (tidak aktif)` : undefined;
    },
    [members, formerAssignees],
  );
}
