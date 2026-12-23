import { Request, Response, NextFunction } from 'express';
import {
  accessTokenFromRequest,
  isTokenExpiredError,
  verifyToken,
  JwtPayload,
} from '../../modules/auth/jwt.js';
import { SESSION_RENEW_AFTER_MS, sessionManager } from '../../modules/auth/sessionManager.js';
import { UserModel } from '../../db/models/user.js';

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
  authUser?: UserModel;
}

type SessionCheck = Awaited<ReturnType<typeof sessionManager.isSessionActiveWithUser>>;

/** The web shows a reason on the login page for these two; every other refusal stays generic. */
const refusalCode = (reason: SessionCheck['reason']) => {
  if (reason === 'DOUBLE_LOGIN') return 'SESSION_OVERRIDDEN';
  return reason === 'EXPIRED' ? 'SESSION_EXPIRED' : 'UNAUTHORIZED';
};

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  const token = accessTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication is required.',
      },
    });
  }

  let payload: JwtPayload;
  try {
    payload = verifyToken(token);
  } catch (error) {
    return res.status(401).json({
      error: {
        code: isTokenExpiredError(error) ? 'SESSION_EXPIRED' : 'UNAUTHORIZED',
        message: 'Invalid or expired authentication token.',
      },
    });
  }
  if (!payload.sessionId) {
    return res
      .status(401)
      .json({ error: { code: 'UNAUTHORIZED', message: 'Session is missing.' } });
  }

  let sessionCheck: SessionCheck;
  try {
    sessionCheck = await sessionManager.isSessionActiveWithUser(payload.userId, payload.sessionId);
  } catch (error) {
    // A database failure says nothing about the session. Access stays closed, but as a logged
    // server error: a 401 here would sign the person out.
    return next(error);
  }
  if (!sessionCheck.active || !sessionCheck.user || sessionCheck.user.role !== payload.role) {
    return res.status(401).json({
      error: {
        code: refusalCode(sessionCheck.reason),
        message: 'Your session is no longer valid. Please sign in again.',
      },
    });
  }

  req.user = payload;
  req.authUser = sessionCheck.user;

  // Asynchronously touch session if it was not extended recently (Sliding Session)
  if (
    sessionCheck.session &&
    Date.now() - new Date(sessionCheck.session.updatedAt).getTime() > SESSION_RENEW_AFTER_MS
  ) {
    sessionManager.touchSession(payload.sessionId, payload.userId).catch(() => {});
  }

  return next();
};
