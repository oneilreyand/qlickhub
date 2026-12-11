import bcrypt from 'bcryptjs';
import {
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../api/src/db/models/index.js';

/** Disposable PostgreSQL factory for USER-TICKETS: an Owner, a Support member and a Developer. */
export async function seedTickets() {
  const stamp = `${Date.now()}-${process.pid}`;
  const password = 'TicketsE2e123!';
  const passwordHash = await bcrypt.hash(password, 10);
  const owner = await UserModel.create({
    email: `tickets-owner-${stamp}@example.test`,
    name: 'Olivia Owner',
    role: 'owner',
    passwordHash,
    onboardingCompletedAt: new Date(),
  });
  const support = await UserModel.create({
    email: `tickets-support-${stamp}@example.test`,
    name: 'Sinta Support',
    role: 'viewer',
    passwordHash,
    onboardingCompletedAt: new Date(),
  });
  const developer = await UserModel.create({
    email: `tickets-dev-${stamp}@example.test`,
    name: 'Dewi Developer',
    role: 'dev',
    passwordHash,
    onboardingCompletedAt: new Date(),
  });
  const workspace = await WorkspaceModel.create({
    name: `Tiket fixture ${stamp}`,
    slug: `tickets-${stamp}`,
    ownerId: owner.id,
  });
  await WorkspaceMemberModel.bulkCreate([
    { workspaceId: workspace.id, userId: owner.id, role: 'owner' },
    { workspaceId: workspace.id, userId: support.id, role: 'support' },
    { workspaceId: workspace.id, userId: developer.id, role: 'dev', specialties: ['backend'] },
  ]);
  return { workspace, owner, support, developer, password };
}
