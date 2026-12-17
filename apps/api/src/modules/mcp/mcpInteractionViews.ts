/**
 * Standalone server-rendered HTML views for OAuth 2.1 login, continue-as, and consent prompts.
 * No inline scripts (protected by strict CSP in mcpOAuthRoutes), CSRF hidden inputs,
 * anti-spoofing client identity details, Stitch palette (#B1E743 + #141413), and >= 44px controls.
 */
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

function page(title: string, body: string): string {
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(
    title,
  )}</title><style>
  *,*::before,*::after{box-sizing:border-box}
  body{font-family:Inter,system-ui,-apple-system,sans-serif;background:#F8FAFC;color:#141413;margin:0;padding:2rem 1rem;line-height:1.5}
  main{max-width:30rem;margin:0 auto;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:16px;padding:1.5rem}
  h1{font-size:1.25rem;margin:0 0 0.75rem}
  label{display:block;font-size:0.875rem;font-weight:600;margin-bottom:0.25rem}
  input[type="email"],input[type="password"]{width:100%;min-height:44px;padding:0.625rem 0.75rem;border:1px solid #94A3B8;border-radius:8px;font:inherit;color:#141413;background:#FFFFFF}
  .meta{font-size:0.875rem;color:#475569;word-break:break-all;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:0.75rem}
  .alert{background:#FEF2F2;color:#991B1B;border:1px solid #FECACA;border-radius:8px;padding:0.75rem;font-size:0.875rem}
  .notice{background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0;border-radius:8px;padding:0.75rem;font-size:0.875rem}
  .actions{display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:1rem}
  .card-list{display:flex;flex-direction:column;gap:0.75rem;margin:1rem 0 0;padding:0;list-style:none}
  .grant-card{border:1px solid #CBD5E1;border-radius:12px;padding:0.875rem;background:#F8FAFC}
  .grant-card h2{font-size:1rem;margin:0 0 0.375rem}
  .btn-link{display:inline-flex;align-items:center;min-height:44px;padding:0.625rem 1rem;border-radius:8px;font:inherit;font-weight:600;text-decoration:none}
  button{min-height:44px;padding:0.625rem 1rem;border-radius:8px;font:inherit;font-weight:600;cursor:pointer;border:1px solid transparent}
  .btn-primary{background:#B1E743;color:#141413;border-color:#94C92B}
  .btn-secondary{background:#FFFFFF;color:#141413;border-color:#94A3B8}
  .btn-danger{background:#FFFFFF;color:#991B1B;border-color:#FCA5A5}
  a{color:#0B1C30}
  input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #0B1C30;outline-offset:2px}
  </style></head><body><main>${body}</main></body></html>`;
}

function csrfInput(csrfToken: string): string {
  return `<input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}">`;
}

export interface InteractionClientDisplay {
  name: string;
  clientId: string;
  /** True when the client registered via open DCR rather than an HTTPS CIMD document. */
  isUnverifiedDcr: boolean;
}

function clientIdentityBlock(client: InteractionClientDisplay): string {
  const originLabel = client.isUnverifiedDcr
    ? 'Client terdaftar otomatis (DCR — nama belum diverifikasi)'
    : 'Client ID Metadata Document (HTTPS)';
  return `<p><strong>${escapeHtml(client.name)}</strong> ingin terhubung ke akun Qlick Hub Anda.</p>
<p class="meta"><strong>Client ID:</strong> ${escapeHtml(client.clientId)}<br><strong>Sumber:</strong> ${escapeHtml(
    originLabel,
  )}</p>`;
}

export function loginPage(
  uid: string,
  client: InteractionClientDisplay,
  csrfToken: string,
  error?: string,
  interactionPrefix = '/oauth/interaction',
): string {
  const hidden = csrfInput(csrfToken);
  const actionBase = `${escapeHtml(interactionPrefix)}/${escapeHtml(uid)}`;
  return page(
    'Masuk ke Qlick Hub',
    `<h1>Masuk ke Qlick Hub</h1>
${clientIdentityBlock(client)}
${error ? `<p role="alert" class="alert">${escapeHtml(error)}</p>` : ''}
<form method="post" action="${actionBase}/login">
${hidden}
<p><label for="mcp-email">Email</label><input id="mcp-email" name="email" type="email" autocomplete="username" required></p>
<p><label for="mcp-password">Password</label><input id="mcp-password" name="password" type="password" autocomplete="current-password" required></p>
<div class="actions"><button type="submit" class="btn-primary">Masuk</button></form>
<form method="post" action="${actionBase}/abort">${hidden}<button type="submit" class="btn-secondary">Batal</button></form></div>`,
  );
}

export function continueAsPage(
  uid: string,
  client: InteractionClientDisplay,
  userName: string,
  csrfToken: string,
  interactionPrefix = '/oauth/interaction',
): string {
  const hidden = csrfInput(csrfToken);
  const actionBase = `${escapeHtml(interactionPrefix)}/${escapeHtml(uid)}`;
  return page(
    'Lanjut ke Qlick Hub',
    `<h1>Lanjut sebagai ${escapeHtml(userName)}?</h1>
${clientIdentityBlock(client)}
<div class="actions"><form method="post" action="${actionBase}/continue">${hidden}<button type="submit" class="btn-primary">Lanjut</button></form>
<form method="post" action="${actionBase}/switch">${hidden}<button type="submit" class="btn-secondary">Masuk dengan akun lain</button></form>
<form method="post" action="${actionBase}/abort">${hidden}<button type="submit" class="btn-secondary">Batal</button></form></div>`,
  );
}

export interface ConsentPageParams {
  uid: string;
  client: InteractionClientDisplay;
  userName: string;
  redirectUri: string;
  scopes: string[];
  csrfToken: string;
  interactionPrefix?: string;
  grantsPath?: string;
}

export function consentPage(params: ConsentPageParams): string {
  const hidden = csrfInput(params.csrfToken);
  const prefix = params.interactionPrefix ?? '/oauth/interaction';
  const grantsPath = params.grantsPath ?? '/oauth/grants';
  const actionBase = `${escapeHtml(prefix)}/${escapeHtml(params.uid)}`;
  const scopeList = params.scopes.length
    ? params.scopes.map((scope) => `<li><code>${escapeHtml(scope)}</code></li>`).join('')
    : '<li><code>mcp</code></li>';
  return page(
    'Izinkan akses',
    `<h1>Izinkan ${escapeHtml(params.client.name)}?</h1>
${clientIdentityBlock(params.client)}
<p class="meta"><strong>Tujuan redirect:</strong> ${escapeHtml(
      params.redirectUri || 'tidak tersedia',
    )}</p>
<p><strong>Scope yang diminta:</strong></p>
<ul>${scopeList}</ul>
<p>Agent ini akan bertindak sebagai <strong>${escapeHtml(
      params.userName,
    )}</strong> di Qlick Hub, dengan hak yang sama seperti role Anda di setiap Workspace.</p>
<p>Anda dapat meninjau atau mencabut akses ini kapan saja di <a href="${escapeHtml(grantsPath)}">halaman koneksi agent</a>.</p>
<div class="actions"><form method="post" action="${actionBase}/confirm">${hidden}<button type="submit" class="btn-primary">Izinkan</button></form>
<form method="post" action="${actionBase}/switch">${hidden}<button type="submit" class="btn-secondary">Masuk dengan akun lain</button></form>
<form method="post" action="${actionBase}/abort">${hidden}<button type="submit" class="btn-secondary">Tolak</button></form></div>`,
  );
}

export interface McpOAuthGrantViewItem {
  grantId: string;
  clientId: string;
  clientName: string;
  isUnverifiedDcr: boolean;
  scopes: string[];
  expiresAt: string | null;
}

export interface GrantsPageParams {
  userName: string;
  grants: McpOAuthGrantViewItem[];
  csrfToken: string;
  grantsPath?: string;
  revoked?: boolean;
  notFound?: boolean;
}

export function grantsLoginRequiredPage(appLoginUrl: string): string {
  return page(
    'Koneksi Agent MCP Qlick Hub',
    `<h1>Koneksi Agent MCP</h1>
<p role="alert" class="alert">Sesi web Qlick Hub Anda belum aktif. Masuk ke aplikasi Qlick Hub terlebih dahulu untuk melihat atau mencabut koneksi agent milik akun Anda.</p>
<div class="actions"><a class="btn-link btn-primary" href="${escapeHtml(appLoginUrl)}">Masuk ke Qlick Hub</a></div>`,
  );
}

export function grantsPage(params: GrantsPageParams): string {
  const hidden = csrfInput(params.csrfToken);
  const grantsPath = params.grantsPath ?? '/oauth/grants';
  const revokeAction = `${escapeHtml(grantsPath)}/revoke`;
  const banner = params.revoked
    ? '<p role="status" class="notice">Koneksi agent berhasil dicabut. Token akses dan refresh token terkait tidak berlaku lagi.</p>'
    : params.notFound
      ? '<p role="alert" class="alert">Koneksi agent tidak ditemukan atau bukan milik akun Anda.</p>'
      : '';
  const listHtml =
    params.grants.length === 0
      ? '<p class="meta">Belum ada koneksi agent MCP aktif untuk akun Anda.</p>'
      : `<ul class="card-list">${params.grants
          .map((grant) => {
            const origin = grant.isUnverifiedDcr
              ? 'Client terdaftar otomatis (DCR)'
              : 'Client ID Metadata Document (HTTPS)';
            const scopeText = grant.scopes.length ? grant.scopes.join(', ') : 'mcp';
            const expiryText = grant.expiresAt ? grant.expiresAt : 'Tidak diatur';
            return `<li class="grant-card">
<h2>${escapeHtml(grant.clientName)}</h2>
<p class="meta"><strong>Client ID:</strong> ${escapeHtml(grant.clientId)}<br><strong>Sumber:</strong> ${escapeHtml(
              origin,
            )}<br><strong>Scope:</strong> <code>${escapeHtml(
              scopeText,
            )}</code><br><strong>Kedaluwarsa:</strong> ${escapeHtml(expiryText)}</p>
<form method="post" action="${revokeAction}">${hidden}<input type="hidden" name="grantId" value="${escapeHtml(
              grant.grantId,
            )}"><button type="submit" class="btn-danger">Cabut akses ${escapeHtml(
              grant.clientName,
            )}</button></form>
</li>`;
          })
          .join('')}</ul>`;

  return page(
    'Kelola Koneksi Agent MCP',
    `<h1>Koneksi Agent MCP (${escapeHtml(params.userName)})</h1>
<p>Setiap agent di bawah terhubung ke akun Qlick Hub Anda dengan hak role yang sama seperti di aplikasi web.</p>
${banner}
${listHtml}`,
  );
}
