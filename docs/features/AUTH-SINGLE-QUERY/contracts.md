# AUTH-SINGLE-QUERY — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, DATA-001, DATA-006, PERF-001

## Data and relations

Tidak ada tabel, kolom, atau migrasi baru. Memakai asosiasi eksisting `AuthSessionModel.belongsTo(UserModel, { foreignKey: 'userId', as: 'user' })` (`apps/api/src/db/models/associations/authAssociations.ts`).

## API & Shared Contract

Tidak ada endpoint atau perubahan payload publik. `GET /v1/auth/session` mengembalikan shape `{ data: { user } }` yang sama persis. Di sisi internal Express, `AuthenticatedRequest` menambah properti opsional `authUser?: UserModel` yang hanya memuat kolom profil aman (tanpa `passwordHash`, `passwordResetToken`, `passwordResetExpiresAt`).
