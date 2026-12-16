import {
  OAuthError,
  OAuthErrorCode,
  type AuthInfo,
  type OAuthTokenVerifier,
} from '@modelcontextprotocol/server';
import { McpAccessTokenError, type McpTokenVerifier } from './mcpAuthServer.js';

/** Identity carried in AuthInfo.extra for every verified MCP request. */
export interface McpPrincipal {
  userId: string;
}

export function principalOf(authInfo: AuthInfo | undefined): McpPrincipal {
  const userId = authInfo?.extra?.userId;
  if (typeof userId !== 'string' || !userId) {
    throw new OAuthError(OAuthErrorCode.InvalidToken, 'Token has no Qlick Hub user.');
  }
  return { userId };
}

export function clientIdOf(authInfo: AuthInfo | undefined): string | undefined {
  return typeof authInfo?.clientId === 'string' && authInfo.clientId
    ? authInfo.clientId
    : undefined;
}

/** Adapts internal P1a token verification errors into RFC 6750 OAuthError responses for the MCP SDK. */
export function toSdkTokenVerifier(verifier: McpTokenVerifier): OAuthTokenVerifier {
  return {
    async verifyAccessToken(token: string): Promise<AuthInfo> {
      try {
        return await verifier.verifyAccessToken(token);
      } catch (error) {
        if (error instanceof McpAccessTokenError) {
          throw new OAuthError(OAuthErrorCode.InvalidToken, error.message);
        }
        throw error;
      }
    },
  };
}
