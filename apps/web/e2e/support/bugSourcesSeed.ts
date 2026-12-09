import bcrypt from 'bcryptjs';
import {
  RequirementModel,
  TaskModel,
  TaskRequirementModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../api/src/db/models/index.js';

/**
 * Disposable PostgreSQL test factory for BUG-SOURCES BI-P1: a PO, a QA and a backend Developer who
 * holds one Subtask under the "Refund" Feature (AUTH-013 read access to that Feature).
 */
export async function seedBugSources() {
  const stamp = `${Date.now()}-${process.pid}`;
  const password = 'BugSourcesE2e123!';
  const passwordHash = await bcrypt.hash(password, 10);
  const create = (key: string, role: 'po' | 'qa' | 'dev', name: string) =>
    UserModel.create({
      email: `bug-sources-${key}-${stamp}@example.test`,
      name,
      role,
      passwordHash,
      onboardingCompletedAt: new Date(),
    });
  const po = await create('po', 'po', 'Pemilik Produk');
  const qa = await create('qa', 'qa', 'Qori QA');
  const dev = await create('dev', 'dev', 'Dimas Backend');
  const workspace = await WorkspaceModel.create({
    name: `Bug sources fixture ${stamp}`,
    slug: `bug-sources-${stamp}`,
    ownerId: po.id,
  });
  await WorkspaceMemberModel.bulkCreate([
    { workspaceId: workspace.id, userId: po.id, role: 'po' },
    { workspaceId: workspace.id, userId: qa.id, role: 'qa' },
    { workspaceId: workspace.id, userId: dev.id, role: 'dev' },
  ]);
  const devMember = await WorkspaceMemberModel.findOne({
    where: { workspaceId: workspace.id, userId: dev.id },
  });
  if (!devMember) throw new Error('Bug sources fixture member was not persisted');
  await WorkspaceMemberSpecialtyModel.create({
    workspaceId: workspace.id,
    workspaceMemberId: devMember.id,
    specialty: 'backend',
    createdBy: po.id,
  });
  const feature = await TaskModel.create({
    workspaceId: workspace.id,
    title: 'Refund pesanan',
    reporterId: po.id,
    status: 'in_progress',
  });
  const subtask = await TaskModel.create({
    workspaceId: workspace.id,
    parentTaskId: feature.id,
    title: 'API refund',
    reporterId: po.id,
    assigneeId: dev.id,
    deliveryArea: 'backend',
    status: 'in_progress',
  } as never);
  const requirement = await RequirementModel.create({
    workspaceId: workspace.id,
    code: `REQ-REFUND-${stamp}`,
    title: 'Nominal refund tidak dibulatkan',
    createdBy: po.id,
  } as never);
  await TaskRequirementModel.create({
    workspaceId: workspace.id,
    taskId: feature.id,
    requirementId: requirement.id,
    linkedBy: po.id,
  } as never);
  return { workspace, po, qa, dev, feature, subtask, requirement, password };
}
