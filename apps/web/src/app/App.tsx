import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { LoginPage } from '../pages/LoginPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ErrorBoundary } from '../components/ui/organisms/ErrorBoundary';
import { LoadingSpinner } from '../components/ui/atoms/LoadingSpinner';
import { loadRouteModuleWithRecovery } from '../lib/routeChunkRecovery';

const AppLayout = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('app-layout', () => import('../components/layout/AppLayout'))
  ).AppLayout,
}));
const ComponentGalleryPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery(
      'component-gallery',
      () => import('../pages/ComponentGalleryPage'),
    )
  ).ComponentGalleryPage,
}));
const WorkHubPage = lazy(async () => ({
  default: (await loadRouteModuleWithRecovery('work-hub', () => import('../pages/WorkHubPage')))
    .WorkHubPage,
}));
const WorkspaceSettingsPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery(
      'workspace-settings',
      () => import('../pages/WorkspaceSettingsPage'),
    )
  ).WorkspaceSettingsPage,
}));
const MyTasksPage = lazy(async () => ({
  default: (await loadRouteModuleWithRecovery('my-tasks', () => import('../pages/MyTasksPage')))
    .MyTasksPage,
}));
const MyWorkReportPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('my-report', () => import('../pages/MyWorkReportPage'))
  ).MyWorkReportPage,
}));
const MemberAccessPage = lazy(async () => ({
  default: (await loadRouteModuleWithRecovery('members', () => import('../pages/MemberAccessPage')))
    .MemberAccessPage,
}));
const TicketsPage = lazy(async () => ({
  default: (await loadRouteModuleWithRecovery('tickets', () => import('../pages/TicketsPage')))
    .TicketsPage,
}));
const TicketDetailPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('ticket-detail', () => import('../pages/TicketDetailPage'))
  ).TicketDetailPage,
}));
const BugHubPage = lazy(async () => ({
  default: (await loadRouteModuleWithRecovery('bug-hub', () => import('../pages/BugHubPage')))
    .BugHubPage,
}));
const ReleasesPage = lazy(async () => ({
  default: (await loadRouteModuleWithRecovery('releases', () => import('../pages/ReleasesPage')))
    .ReleasesPage,
}));
const ReleaseDetailPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('release-detail', () => import('../pages/ReleaseDetailPage'))
  ).ReleaseDetailPage,
}));
const LeaderHubPage = lazy(async () => ({
  default: (await loadRouteModuleWithRecovery('leader-hub', () => import('../pages/LeaderHubPage')))
    .LeaderHubPage,
}));
const LeaderFeatureDetailPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery(
      'leader-feature-detail',
      () => import('../pages/LeaderFeatureDetailPage'),
    )
  ).LeaderFeatureDetailPage,
}));
const UserFlowPage = lazy(async () => ({
  default: (await loadRouteModuleWithRecovery('user-flows', () => import('../pages/UserFlowPage')))
    .UserFlowPage,
}));
const TaskDeepLinkPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('task-deep-link', () => import('../pages/TaskDeepLinkPage'))
  ).TaskDeepLinkPage,
}));

const FeatureDetailPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('feature-detail', () => import('../pages/FeatureDetailPage'))
  ).FeatureDetailPage,
}));

const SubtaskWorkPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('subtask-work', () => import('../pages/SubtaskWorkPage'))
  ).SubtaskWorkPage,
}));

const BugWorkPage = lazy(async () => ({
  default: (await loadRouteModuleWithRecovery('bug-work', () => import('../pages/BugWorkPage')))
    .BugWorkPage,
}));

const TestCaseNewPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('test-case-new', () => import('../pages/TestCaseNewPage'))
  ).TestCaseNewPage,
}));

const TestCaseEditPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('test-case-edit', () => import('../pages/TestCaseEditPage'))
  ).TestCaseEditPage,
}));

const TestCaseRunPage = lazy(async () => ({
  default: (
    await loadRouteModuleWithRecovery('test-case-run', () => import('../pages/TestCaseRunPage'))
  ).TestCaseRunPage,
}));

const protectedPageFallback = (
  <div
    className="min-h-screen w-screen bg-[#FBFCF7] dark:bg-[#141413] flex items-center justify-center"
    aria-label="Memuat workspace"
  >
    <LoadingSpinner size="lg" variant="brand" />
  </div>
);

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/work"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <WorkHubPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/work/features/:featureId"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <FeatureDetailPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/work/subtasks/:subtaskId"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <SubtaskWorkPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/work/bugs/:bugId"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <BugWorkPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/tests/cases/new"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <TestCaseNewPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/tests/cases/:testCaseId/edit"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <TestCaseEditPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/tests/cases/:testCaseId/run"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <TestCaseRunPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/projects/:projectId/tasks/:taskId"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <TaskDeepLinkPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/workspaces/settings"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <WorkspaceSettingsPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          {/* Legacy links (UX-OWNER-NAV): old bookmarks land on the page that replaced them. */}
          <Route path="/requirements" element={<Navigate to="/my-tasks" replace />} />
          <Route
            path="/my-tasks"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <MyTasksPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route path="/tests" element={<Navigate to="/work?tab=tasks" replace />} />
          <Route
            path="/reports"
            element={
              // The "Laporan" page (team timeline) was removed by the Owner on 2026-11-18;
              // old links land on Laporan Saya.
              <Navigate to="/my-report" replace />
            }
          />
          <Route
            path="/my-report"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <MyWorkReportPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/tickets"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <TicketsPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/tickets/:number"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <TicketDetailPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/bugs"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <BugHubPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/releases"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <ReleasesPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/releases/:releaseId"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <ReleaseDetailPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/workspaces/:workspaceId/releases/:releaseId"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <ReleaseDetailPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/members"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <MemberAccessPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/leader-hub"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <LeaderHubPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/leader-hub/features/:featureId"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <LeaderFeatureDetailPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/user-flows"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <UserFlowPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/components"
            element={
              <ProtectedRoute>
                <Suspense fallback={protectedPageFallback}>
                  <AppLayout>
                    <ComponentGalleryPage />
                  </AppLayout>
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};
