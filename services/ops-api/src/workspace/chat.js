/**
 * Google Chat alerts: urgent notifications (worker escalations, high-priority and safety tickets)
 * are posted to the company's Chat space through an incoming webhook.
 *
 * The webhook URL comes from the company document (set by a supervisor in the admin portal) or,
 * for a single-company deployment, from GOOGLE_CHAT_WEBHOOK_URL.
 */
const CHAT_HOST = 'chat.googleapis.com';
export const URGENT = new Set(['high', 'emergency']);

/** Only real Google Chat webhooks are accepted, so the server never posts to an arbitrary URL. */
export function isChatWebhook(url) {
  try {
    const u = new URL(String(url));
    return u.protocol === 'https:' && u.hostname === CHAT_HOST && u.pathname.startsWith('/v1/spaces/') && u.searchParams.has('key');
  } catch { return false; }
}

/** Shows which space a webhook points at without revealing its key and token. */
export const maskWebhook = (url) => {
  try { return `https://${CHAT_HOST}${new URL(url).pathname.replace(/\/messages$/, '')}/…`; } catch { return null; }
};

export function createChatAlerts({ env = process.env, fetchImpl = globalThis.fetch, log = console } = {}) {
  const serverWebhook = isChatWebhook(env.GOOGLE_CHAT_WEBHOOK_URL) ? env.GOOGLE_CHAT_WEBHOOK_URL : null;

  const webhookFor = (company) => {
    if (company?.google_chat_webhook && isChatWebhook(company.google_chat_webhook)) return { url: company.google_chat_webhook, source: 'company' };
    if (serverWebhook) return { url: serverWebhook, source: 'server' };
    return null;
  };

  async function post(url, text) {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Google Chat returned ${res.status}`);
    return true;
  }

  return {
    webhookFor,
    status(company) {
      const w = webhookFor(company);
      return { chat_connected: !!w, chat_source: w?.source ?? null, chat_space: w ? maskWebhook(w.url) : null };
    },
    /** Sends a message; returns false (and logs) instead of throwing, so alerts never break a worker's action. */
    async send(company, text) {
      const w = webhookFor(company);
      if (!w) return false;
      try { return await post(w.url, text); } catch (e) { log.warn?.(`chat alert failed: ${e.message}`); return false; }
    },
    /** Used by the portal's "Send test" button, so errors are reported back. */
    test: (url, text) => post(url, text),
  };
}

const ICON = { emergency: '🚨', high: '⚠️' };
export const formatAlert = (n, recipientName) =>
  `${ICON[n.severity] ?? '🔔'} *KamSathi ${n.severity === 'emergency' ? 'EMERGENCY' : 'alert'}*${recipientName ? ` for ${recipientName}` : ''}\n${n.message}${n.ref_id ? `\nRef: ${n.ref_id}` : ''}`;
