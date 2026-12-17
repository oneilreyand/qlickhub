import { Router } from 'express';
import { authenticate, type AuthenticatedRequest } from '../../http/middleware/authenticate.js';
import { notificationController } from './notificationController.js';
import { notificationRateLimiter } from '../../http/middleware/rateLimit.js';
import { authorize } from '../../http/middleware/authorize.js';
import { ADMIN_ROLES } from '../../policies/shared.js';
import { requireWorkspaceMember, type WorkspaceRequest } from '../../policies/workspacePolicy.js';
import { opportunisticOutboxDispatch } from './opportunisticOutboxDispatch.js';

export const notificationRoutes = Router();

// FCM Device Token Registration
notificationRoutes.post(
  '/notifications/fcm-token',
  authenticate,
  (req: AuthenticatedRequest, res, next) => notificationController.registerToken(req, res, next),
);

// FCM Device Token Unregistration
notificationRoutes.delete(
  '/notifications/fcm-token',
  authenticate,
  (req: AuthenticatedRequest, res, next) => notificationController.unregisterToken(req, res, next),
);

// Manual deadline-reminder run for one Workspace (Workspace admin/owner only, rate-limited).
// The scheduled run for every Workspace is POST /v1/cron/deadline-reminders (ADR-040).
notificationRoutes.post(
  '/notifications/check-deadlines',
  authenticate,
  authorize('admin', 'owner'),
  requireWorkspaceMember(ADMIN_ROLES),
  notificationRateLimiter,
  (req: WorkspaceRequest, res, next) => notificationController.checkDeadlines(req, res, next),
);

// Mark all notifications as read
notificationRoutes.post(
  '/notifications/read-all',
  authenticate,
  (req: AuthenticatedRequest, res, next) => notificationController.markAllAsRead(req, res, next),
);

// List user notifications
notificationRoutes.get(
  '/notifications',
  authenticate,
  opportunisticOutboxDispatch.middleware,
  (req: AuthenticatedRequest, res, next) =>
    notificationController.listNotifications(req, res, next),
);

// Clear all notifications
notificationRoutes.delete('/notifications', authenticate, (req: AuthenticatedRequest, res, next) =>
  notificationController.clearAll(req, res, next),
);

// Mark specific notification as read
notificationRoutes.patch(
  '/notifications/:id/read',
  authenticate,
  (req: AuthenticatedRequest, res, next) => notificationController.markAsRead(req, res, next),
);

// Delete single notification
notificationRoutes.delete(
  '/notifications/:id',
  authenticate,
  (req: AuthenticatedRequest, res, next) =>
    notificationController.deleteNotification(req, res, next),
);
