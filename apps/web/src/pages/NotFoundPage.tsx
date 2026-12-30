import React from 'react';
import { ErrorBoundaryFallback } from '../components/ui/organisms/ErrorBoundary';
import { useAppSelector } from '../store/hooks';

/**
 * The home button names where it really goes. A Support member cannot open the Work Hub
 * (ADR-049), so it leads them to their tickets. On a direct load this page renders outside the
 * app layout, before any Workspace (and so any role) is known: the button then says "halaman
 * utama" and `/work`, which the layout sends on to the right page for the role.
 */
export const NotFoundPage: React.FC = () => {
  const home = useAppSelector((state) => {
    const { workspaces, activeWorkspaceId, isInitialized } = state.workspace;
    if (!isInitialized) return { href: '/work', label: 'Kembali ke halaman utama' };
    const active =
      workspaces.find((workspace) => workspace.id === activeWorkspaceId) || workspaces[0];
    const role = (active?.role || active?.myRole || '').toLowerCase();
    return role === 'support'
      ? { href: '/tickets', label: 'Kembali ke Tiket User' }
      : { href: '/work', label: 'Kembali ke Work Hub' };
  });
  return (
    <ErrorBoundaryFallback
      title="Halaman Tidak Ditemukan (404)"
      illustration="lost"
      description="Halaman yang Anda cari tidak tersedia, telah dihapus, atau sedang tidak dapat diakses."
      showHomeButton={true}
      homeHref={home.href}
      homeLabel={home.label}
    />
  );
};
