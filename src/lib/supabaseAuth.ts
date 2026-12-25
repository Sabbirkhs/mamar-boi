/**
 * Native Supabase Auth & Authenticated REST CRUD Client
 * Reuses the existing MAMAR BOI publishable client key from index.html.
 * No secrets or service-role keys are ever stored in client code.
 */

import { mapSupabaseAuthErrorToBengali } from './authErrors';

export const SB_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) ||
  'https://jfofcnevprdoehxqjjth.supabase.co';
export const SB_KEY =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY) ||
  'sb_publishable_p648PWrE3ZIU1q4OrV2veg_wORfGrX-';
const SESSION_KEY = 'mb_sb_session_v1';

export interface SupabaseUser {
  id: string;
  email: string;
  user_metadata?: Record<string, unknown>;
}

export interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at: number; // unix seconds
  user: SupabaseUser;
}

export interface SupabaseUserProfile {
  id: string;
  full_name?: string;
  phone?: string;
  avatar_url?: string;
  address?: string;
}

export interface SupabaseRoles {
  isAdmin: boolean;
  isFounder: boolean;
  isAuthor: boolean;
  isWriter: boolean;
  roles: string[];
}

export function getSavedSbSession(): SupabaseSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabaseSession;
    if (!parsed || !parsed.access_token || !parsed.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveSbSession(session: SupabaseSession | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mb:sb-auth-change'));
    }
  } catch {
    // ignore storage quota errors
  }
}

async function refreshSbSession(refreshToken: string): Promise<SupabaseSession | null> {
  try {
    const res = await fetch(`${SB_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: SB_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) {
      saveSbSession(null);
      return null;
    }
    const data = await res.json();
    const session: SupabaseSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: {
        id: data.user?.id || '',
        email: data.user?.email || '',
        user_metadata: data.user?.user_metadata || {},
      },
    };
    saveSbSession(session);
    return session;
  } catch {
    return null;
  }
}

export async function getValidSbSession(): Promise<SupabaseSession | null> {
  const s = getSavedSbSession();
  if (!s) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (s.expires_at && s.expires_at - 60 < nowSec && s.refresh_token) {
    return refreshSbSession(s.refresh_token);
  }
  return s;
}

export async function sbSignIn(email: string, password: string): Promise<SupabaseSession> {
  const cleanEmail = email.trim().toLowerCase();
  const res = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: SB_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: cleanEmail, password }),
  }).catch(() => {
    throw new Error(mapSupabaseAuthErrorToBengali('Failed to fetch'));
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const rawErr = data.error_description || data.msg || data.message || '';
    throw new Error(mapSupabaseAuthErrorToBengali(rawErr));
  }
  const session: SupabaseSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: {
      id: data.user?.id || '',
      email: data.user?.email || cleanEmail,
      user_metadata: data.user?.user_metadata || {},
    },
  };
  saveSbSession(session);
  return session;
}

export async function sbSignUp(
  email: string,
  password: string,
  fullName: string
): Promise<{ session: SupabaseSession | null; needsConfirm: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  const res = await fetch(`${SB_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: {
      apikey: SB_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: cleanEmail,
      password,
      data: { full_name: fullName.trim() },
    }),
  }).catch(() => {
    throw new Error(mapSupabaseAuthErrorToBengali('Failed to fetch'));
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const rawErr = data.error_description || data.msg || data.message || '';
    throw new Error(mapSupabaseAuthErrorToBengali(rawErr));
  }
  if (data.access_token) {
    const session: SupabaseSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: {
        id: data.user?.id || '',
        email: data.user?.email || cleanEmail,
        user_metadata: data.user?.user_metadata || {},
      },
    };
    saveSbSession(session);
    return { session, needsConfirm: false };
  }
  return { session: null, needsConfirm: true };
}

export async function sbSignOut(): Promise<void> {
  const s = getSavedSbSession();
  saveSbSession(null);
  if (s?.access_token) {
    try {
      await fetch(`${SB_URL}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          apikey: SB_KEY,
          Authorization: `Bearer ${s.access_token}`,
        },
      });
    } catch {
      // ignore network error on logout
    }
  }
}

async function authHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const s = await getValidSbSession();
  const token = s?.access_token || SB_KEY;
  return {
    apikey: SB_KEY,
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(extra || {}),
  };
}

export async function sbAuthedGet<T = Record<string, unknown>>(
  table: string,
  query = '?select=*&limit=100'
): Promise<T[]> {
  const headers = await authHeaders();
  const res = await fetch(`${SB_URL}/rest/v1/${table}${query}`, { headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `ডাটা লোড ব্যর্থ (${table}: HTTP ${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data) ? (data as T[]) : [];
}

export async function sbAuthedInsert<T = Record<string, unknown>>(
  table: string,
  payload: Record<string, unknown>
): Promise<T | null> {
  const headers = await authHeaders({ Prefer: 'return=representation' });
  const res = await fetch(`${SB_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `তথ্য যোগ করা যায়নি (${table}: HTTP ${res.status})`);
  }
  const data = await res.json().catch(() => []);
  return Array.isArray(data) ? (data[0] as T) || null : (data as T);
}

export async function sbAuthedUpdate<T = Record<string, unknown>>(
  table: string,
  filterQuery: string,
  patch: Record<string, unknown>
): Promise<T[]> {
  const headers = await authHeaders({ Prefer: 'return=representation' });
  const res = await fetch(`${SB_URL}/rest/v1/${table}${filterQuery}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `আপডেট করা যায়নি (${table}: HTTP ${res.status})`);
  }
  const data = await res.json().catch(() => []);
  return Array.isArray(data) ? (data as T[]) : [];
}

export async function sbAuthedUpsert<T = Record<string, unknown>>(
  table: string,
  payload: Record<string, unknown>,
  onConflict = 'key'
): Promise<T[]> {
  const headers = await authHeaders({ Prefer: 'resolution=merge-duplicates,return=representation' });
  const res = await fetch(`${SB_URL}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `সেভ করা যায়নি (${table}: HTTP ${res.status})`);
  }
  const data = await res.json().catch(() => []);
  return Array.isArray(data) ? (data as T[]) : [];
}

export async function sbAuthedDelete(table: string, filterQuery: string): Promise<void> {
  const headers = await authHeaders();
  const res = await fetch(`${SB_URL}/rest/v1/${table}${filterQuery}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `মুছে ফেলা যায়নি (${table}: HTTP ${res.status})`);
  }
}

export async function fetchSbRolesAndProfile(userId: string): Promise<{
  profile: SupabaseUserProfile | null;
  roles: SupabaseRoles;
}> {
  const emptyRoles: SupabaseRoles = {
    isAdmin: false,
    isFounder: false,
    isAuthor: false,
    isWriter: false,
    roles: [],
  };
  try {
    const [profRows, roleRows] = await Promise.all([
      sbAuthedGet<SupabaseUserProfile>('profiles', `?id=eq.${encodeURIComponent(userId)}&limit=1`).catch(() => []),
      sbAuthedGet<{ role: string }>('user_roles', `?user_id=eq.${encodeURIComponent(userId)}&select=role`).catch(() => []),
    ]);
    const list = roleRows.map((r) => String(r.role || '').toLowerCase());
    return {
      profile: profRows[0] || null,
      roles: {
        isAdmin: list.includes('admin') || list.includes('super_admin'),
        isFounder: list.includes('founder') || list.includes('admin'),
        isAuthor: list.includes('author') || list.includes('writer') || list.includes('admin'),
        isWriter: list.includes('writer') || list.includes('author') || list.includes('admin'),
        roles: list,
      },
    };
  } catch {
    return { profile: null, roles: emptyRoles };
  }
}
