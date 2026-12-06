import { GoogleAuthProvider, linkWithPopup, reauthenticateWithPopup, signInWithPopup, type User, type UserCredential } from 'firebase/auth';
import { auth } from './firebase';
import { askToUpgrade, isDemo } from './api';

/**
 * Google Workspace from the supervisor's own Google account. The OAuth access token stays in this
 * browser tab (sessionStorage, about an hour) and is never sent to the KamSathi server.
 */
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive.file', // only files KamSathi creates
  'https://www.googleapis.com/auth/gmail.send',
];
const KEY = 'kamsathi.google';

export type GoogleSession = { accessToken: string; email: string | null; expiresAt: number };

function provider(workspace = true) {
  const p = new GoogleAuthProvider();
  if (workspace) SCOPES.forEach((s) => p.addScope(s));
  p.setCustomParameters({ prompt: 'select_account' });
  return p;
}

function remember(cred: UserCredential): GoogleSession {
  const oauth = GoogleAuthProvider.credentialFromResult(cred);
  if (!oauth?.accessToken) throw new Error('Google did not return an access token');
  const google = cred.user.providerData.find((p) => p.providerId === 'google.com');
  const s = { accessToken: oauth.accessToken, email: google?.email ?? cred.user.email, expiresAt: Date.now() + 55 * 60_000 };
  try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ }
  return s;
}

export function googleSession(): GoogleSession | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as GoogleSession | null;
    return s && s.expiresAt > Date.now() ? s : null;
  } catch { return null; }
}
export const forgetGoogle = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } };
export const hasGoogleLinked = (u: User | null) => !!u?.providerData.some((p) => p.providerId === 'google.com');

/**
 * Sign-in page: "Continue with Google" with the basic profile only, so no consent warning at login.
 * Calendar, Drive and Gmail are asked for later, only when the supervisor connects Workspace.
 */
export const signInWithGoogle = async () => { await signInWithPopup(auth, provider(false)); };

/** Portal: link Google to the signed-in KamSathi account the first time, then just refresh the token. */
export async function connectGoogle(): Promise<GoogleSession> {
  if (isDemo()) { askToUpgrade(); throw Object.assign(new Error('Available once your company workspace is live'), { code: 'demo_locked' }); }
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in first');
  return remember(hasGoogleLinked(user) ? await reauthenticateWithPopup(user, provider()) : await linkWithPopup(user, provider()));
}

async function gapi<T>(url: string, init: RequestInit = {}): Promise<T> {
  if (isDemo()) { askToUpgrade(); throw Object.assign(new Error('Available once your company workspace is live'), { code: 'demo_locked' }); }
  const s = googleSession();
  if (!s) throw Object.assign(new Error('Connect Google Workspace first'), { code: 'google_not_connected' });
  const res = await fetch(url, { ...init, headers: { authorization: `Bearer ${s.accessToken}`, 'content-type': 'application/json', ...(init.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) { forgetGoogle(); throw Object.assign(new Error('Google session expired. Connect again'), { code: 'google_not_connected' }); }
  if (!res.ok) throw new Error(body?.error?.message ?? `Google returned ${res.status}`);
  return body as T;
}

/** Calendar: a repair slot on the supervisor's primary calendar, optionally inviting a technician. */
export async function scheduleRepair(o: { title: string; details: string; start: Date; minutes: number; attendee?: string | null }) {
  const end = new Date(o.start.getTime() + o.minutes * 60_000);
  const ev = await gapi<{ htmlLink: string; id: string }>('https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all', {
    method: 'POST',
    body: JSON.stringify({
      summary: o.title, description: o.details,
      start: { dateTime: o.start.toISOString() }, end: { dateTime: end.toISOString() },
      attendees: o.attendee ? [{ email: o.attendee }] : undefined,
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 10 }] },
    }),
  });
  return ev;
}

/** Sheets: a new spreadsheet with one tab per table. Returns its URL. */
export async function exportToSheets(title: string, tabs: { name: string; rows: (string | number | null)[][] }[]) {
  const sheet = await gapi<{ spreadsheetId: string; spreadsheetUrl: string }>('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: tabs.map((t) => ({ properties: { title: t.name, gridProperties: { frozenRowCount: 1 } } })),
    }),
  });
  await gapi(`https://sheets.googleapis.com/v4/spreadsheets/${sheet.spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: tabs.map((t) => ({ range: `'${t.name}'!A1`, values: t.rows.map((r) => r.map((v) => v ?? '')) })),
    }),
  });
  return sheet.spreadsheetUrl;
}

function b64(s: string) {
  let bin = '';
  for (const byte of new TextEncoder().encode(s)) bin += String.fromCharCode(byte);
  return btoa(bin);
}
const b64url = (s: string) => b64(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const header = (s: string) => `=?UTF-8?B?${b64(s)}?=`;

/** Gmail: sends a plain HTML email from the supervisor's own mailbox. */
export async function sendEmail(o: { to: string; subject: string; html: string }) {
  const raw = [
    `To: ${o.to}`, `Subject: ${header(o.subject)}`, 'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', '', o.html,
  ].join('\r\n');
  return gapi<{ id: string }>('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', body: JSON.stringify({ raw: b64url(raw) }) });
}
