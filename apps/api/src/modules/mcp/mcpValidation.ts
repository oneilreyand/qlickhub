export const UUID_PROP = (description: string) => ({
  type: 'string',
  format: 'uuid',
  description,
});

/**
 * Shared Zod input validator for MCP tool services, preserving Qlick Hub's `BAD_REQUEST:` error
 * prefix so `mcpServerFactory` surfaces structured field-level issues cleanly.
 */
export function parseOrBadRequest<T>(
  schema: {
    safeParse(input: unknown):
      | { success: true; data: T }
      | {
          success: false;
          error: { issues: Array<{ path: Array<string | number>; message: string }> };
        };
  },
  rawInput: unknown,
): T {
  const parsed = schema.safeParse(rawInput);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
  throw new Error(`BAD_REQUEST: ${path}${issue?.message ?? 'Invalid input.'}`);
}
