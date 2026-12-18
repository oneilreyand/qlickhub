import type { WorkQueueItem, WorkQueueNextActionCode } from '@qlick/contracts';

export interface WorkQueueRouteContext {
  taskId: string | null;
  bugId: string | null;
}

/** Tautan lama Tugas Saya (`?taskId=` / `?bugId=`) yang masih dialihkan ke halaman tujuan. */
export function getWorkQueueRouteContext(search: string): WorkQueueRouteContext {
  const params = new URLSearchParams(search);
  return { taskId: params.get('taskId'), bugId: params.get('bugId') };
}

/** Kueri Tugas Saya tanpa konteks tautan lama, untuk `returnTo` dan setelah pengalihan. */
export function stripWorkQueueLegacyParams(search: string): string {
  const params = new URLSearchParams(search);
  params.delete('taskId');
  params.delete('bugId');
  params.delete('nextAction');
  const query = params.toString();
  return query ? `/my-tasks?${query}` : '/my-tasks';
}

/** Tahap halaman Feature yang langsung dibuka untuk pekerjaan Planner (MY-TASKS-FLOW-ALIGN). */
const featureQueryByAction: Partial<Record<WorkQueueNextActionCode, string>> = {
  add_requirement: 'tahap=prd',
  complete_requirement: 'tahap=prd',
  approve_product_brief: 'tahap=prd',
  schedule_feature: 'tahap=task',
  review_timeline: 'tahap=task',
  record_release_decision: 'fokus=rilis',
};

/**
 * Halaman tujuan satu kartu antrean, tanpa mampir ke `/my-tasks?taskId=`. Mengembalikan `null`
 * untuk Persetujuan QA, yang tujuannya bergantung pada subtask QA milik pengguna.
 */
export function getQueueItemTarget(
  item: Pick<
    WorkQueueItem,
    'bucketCode' | 'subjectType' | 'subjectId' | 'featureTaskId' | 'nextAction'
  >,
): string | null {
  if (item.bucketCode === 'qa_sign_off') return null;
  if (item.subjectType === 'bug') return `/work/bugs/${item.subjectId}`;
  if (item.subjectType === 'subtask') return `/work/subtasks/${item.subjectId}`;
  const query = featureQueryByAction[item.nextAction.code];
  return `/work/features/${item.subjectId}${query ? `?${query}` : ''}`;
}

/** Persetujuan QA yang tertahan membawa QA ke subtask uji yang menahan (AC-3.8). */
export function getQueueItemActionLabel(
  item: Pick<WorkQueueItem, 'bucketCode' | 'workState'>,
  fallback: string,
): string {
  return item.bucketCode === 'qa_sign_off' && item.workState === 'blocked'
    ? 'Selesaikan uji subtask'
    : fallback;
}
