"use client";
// Client for the admin server API. Every request carries a fresh Firebase ID token;
// the server verifies it and decides what the caller may do.
import { auth } from '@/lib/firebase';

export class AdminApiError extends Error {
  constructor(message, { code, status } = {}) {
    super(message);
    this.name = 'AdminApiError';
    this.code = code;
    this.status = status;
  }
}

let reauthHandler = null;
/** AuthContext registers a function that asks the admin for their password. */
export function setReauthHandler(fn) { reauthHandler = fn; }

// Two-step sign-in: this browser's trusted-device token (Super Admins, when it is on).
const DEVICE_KEY = 'aef_admin_device';
export const deviceToken = () => { try { return window.localStorage.getItem(DEVICE_KEY) || ''; } catch { return ''; } };
export const saveDeviceToken = (t) => { try { if (t) window.localStorage.setItem(DEVICE_KEY, t); else window.localStorage.removeItem(DEVICE_KEY); } catch { /* private mode */ } };
let secondStepHandler = null;
/** AuthContext registers a function that asks for the emailed code; it resolves true once this device is trusted. */
export function setSecondStepHandler(fn) { secondStepHandler = fn; }

async function request(path, { method = 'POST', body, retried = {} } = {}) {
  const user = auth.currentUser;
  if (!user) throw new AdminApiError('Please sign in again.', { code: 'no_user', status: 401 });
  const token = await user.getIdToken();
  const res = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(deviceToken() ? { 'X-Admin-Device': deviceToken() } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  let json = null;
  try { json = await res.json(); } catch { /* non-JSON error */ }
  if (res.ok && json && json.ok !== false) return json;

  const code = json?.code;
  if (code === 'second_step' && !retried.step && secondStepHandler) {
    const ok = await secondStepHandler();
    if (ok) return request(path, { method, body, retried: { ...retried, step: true } });
    throw new AdminApiError('Sign-in was not finished.', { code, status: 403 });
  }
  if (code === 'recent_auth' && !retried.auth && reauthHandler) {
    const ok = await reauthHandler();
    if (ok) return request(path, { method, body, retried: { ...retried, auth: true } });
    throw new AdminApiError('Password confirmation was cancelled.', { code, status: 403 });
  }
  throw new AdminApiError(json?.error || 'Request failed. Please try again.', { code, status: res.status });
}

/** The signed-in admin's token, for requests made by other code (e.g. a video player). */
export async function adminToken() {
  const user = auth.currentUser;
  if (!user) throw new AdminApiError('Please sign in again.', { code: 'no_user', status: 401 });
  return user.getIdToken();
}

export const adminGet = (path) => request(path, { method: 'GET' });
export const adminPost = (path, body) => request(path, { method: 'POST', body });
export const adminPut = (path, body) => request(path, { method: 'PUT', body });

// ---- friendly wrappers ---------------------------------------------------
export const writeOps = (ops) => adminPost('/api/admin/write', { ops });
export const usersAction = (payload) => adminPost('/api/admin/users', payload);
export const trashAction = (payload) => adminPost('/api/admin/trash', payload);
export const listTrash = () => adminGet('/api/admin/trash');
export const getStats = () => adminGet('/api/admin/stats');
export const getRevisions = (path) => adminGet(`/api/admin/revisions?path=${encodeURIComponent(path)}`);
export const getAudit = (params = {}) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
  return adminGet(`/api/admin/audit${q ? `?${q}` : ''}`);
};
