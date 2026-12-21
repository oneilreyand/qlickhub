import { Request, Response, NextFunction } from 'express';
import { accessTokenFromRequest, verifyToken, JwtPayload } from '../../modules/auth/jwt.js';
import { sessionManager } from '../../modules/auth/sessionManager.js';
import { UserModel } from '../../db/models/user.js';

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
  authUser?: UserModel;
}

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

  try {
    const payload = verifyToken(token);
    if (!payload.sessionId) {
      return res
        .status(401)
        .json({ error: { code: 'UNAUTHORIZED', message: 'Session is missing.' } });
    }

    const sessionCheck = await sessionManager.isSessionActiveWithUser(
      payload.userId,
      payload.sessionId,
    );
    if (!sessionCheck.active || !sessionCheck.user || sessionCheck.user.role !== payload.role) {
      return res.status(401).json({
        error: {
          code: sessionCheck.reason === 'DOUBLE_LOGIN' ? 'SESSION_OVERRIDDEN' : 'UNAUTHORIZED',
          message: 'Your session is no longer valid. Please sign in again.',
        },
      });
    }

    req.user = payload;
    req.authUser = sessionCheck.user;

    // Asynchronously touch session if last updated more than 5 minutes ago (Sliding Session)
    if (
      sessionCheck.session &&
      Date.now() - new Date(sessionCheck.session.updatedAt).getTime() > 5 * 60 * 1000
    ) {
      sessionManager.touchSession(payload.sessionId, payload.userId).catch(() => {});
    }

    return next();
  } catch (error) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired authentication token.',
      },
    });
  }
};
