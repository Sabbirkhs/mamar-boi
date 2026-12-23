import { collection, deleteDoc, doc, getDocs, limit, query, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { getValidSbSession, sbAuthedDelete, sbAuthedInsert, sbAuthedUpdate } from './supabaseAuth';

export type OverrideEntity =
  | 'book'
  | 'author'
  | 'writer'
  | 'contrib'
  | 'joint'
  | 'audio'
  | 'testimonial'
  | 'promo'
  | 'blog'
  | 'exchange'
  | 'founder';

export interface AdminOverrideEntry {
  id: string; // `${entity}__${targetId}`
  entity: OverrideEntity;
  targetId: string;
  deleted?: boolean;
  data?: Record<string, unknown>;
  updatedAt: number;
}

const OVERRIDES_CACHE_KEY = 'mb_admin_overrides_v1';

export async function loadAdminOverrides(forceRefresh = false): Promise<Record<string, AdminOverrideEntry>> {
  if (!forceRefresh) {
    try {
      const raw = localStorage.getItem(OVERRIDES_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { ts: number; map: Record<string, AdminOverrideEntry> };
        if (parsed && parsed.map && Date.now() - parsed.ts < 5 * 60 * 1000) {
          return parsed.map;
        }
      }
    } catch {
      // ignore
    }
  }

  try {
    const snap = await getDocs(query(collection(db, 'admin_overrides'), limit(500)));
    const map: Record<string, AdminOverrideEntry> = {};
    snap.docs.forEach((d) => {
      const val = d.data() as AdminOverrideEntry;
      map[d.id] = { ...val, id: d.id };
    });
    try {
      localStorage.setItem(OVERRIDES_CACHE_KEY, JSON.stringify({ ts: Date.now(), map }));
    } catch {
      // ignore
    }
    return map;
  } catch {
    return {};
  }
}

export function clearOverridesCache() {
  try {
    localStorage.removeItem(OVERRIDES_CACHE_KEY);
  } catch {
    // ignore
  }
}

const ENTITY_TO_SB_TABLE: Record<OverrideEntity, string> = {
  book: 'books',
  author: 'authors',
  writer: 'writers',
  contrib: 'author_contrib',
  joint: 'joint_books',
  audio: 'audio_tracks',
  testimonial: 'testimonials',
  promo: 'promos',
  blog: 'blog_posts',
  exchange: 'exchange_posts',
  founder: 'founder_profile',
};

export async function saveEntityEdit(
  entity: OverrideEntity,
  targetId: string,
  patch: Record<string, unknown>
): Promise<{ syncedToSupabase: boolean }> {
  const key = `${entity}__${targetId}`;
  const entry: AdminOverrideEntry = {
    id: key,
    entity,
    targetId,
    deleted: false,
    data: patch,
    updatedAt: Date.now(),
  };
  await setDoc(doc(db, 'admin_overrides', key), entry, { merge: true });
  clearOverridesCache();

  let syncedToSupabase = false;
  try {
    const sbSession = await getValidSbSession();
    if (sbSession) {
      const table = ENTITY_TO_SB_TABLE[entity];
      const filter = entity === 'founder' ? '?id=eq.1' : `?id=eq.${encodeURIComponent(targetId)}`;
      await sbAuthedUpdate(table, filter, patch);
      syncedToSupabase = true;
    }
  } catch {
    // Firestore override still persists cleanly!
  }
  return { syncedToSupabase };
}

export async function createSupabaseOrOverrideItem(
  entity: OverrideEntity,
  payload: Record<string, unknown>
): Promise<{ id: string; syncedToSupabase: boolean }> {
  let createdId = `ov_${Date.now()}`;
  let syncedToSupabase = false;
  try {
    const sbSession = await getValidSbSession();
    if (sbSession) {
      const table = ENTITY_TO_SB_TABLE[entity];
      const res = (await sbAuthedInsert(table, payload)) as Array<{ id?: string }> | null;
      if (Array.isArray(res) && res[0]?.id) {
        createdId = String(res[0].id);
        syncedToSupabase = true;
      }
    }
  } catch {
    // fall back to Firestore override entry
  }

  if (!syncedToSupabase) {
    const key = `${entity}__${createdId}`;
    await setDoc(doc(db, 'admin_overrides', key), {
      id: key,
      entity,
      targetId: createdId,
      deleted: false,
      data: { id: createdId, created_at: new Date().toISOString(), ...payload },
      updatedAt: Date.now(),
    });
    clearOverridesCache();
  }
  return { id: createdId, syncedToSupabase };
}

export async function deleteEntityItem(
  entity: OverrideEntity,
  targetId: string
): Promise<{ syncedToSupabase: boolean }> {
  const key = `${entity}__${targetId}`;
  if (targetId.startsWith('ov_')) {
    await deleteDoc(doc(db, 'admin_overrides', key)).catch(() => null);
  } else {
    await setDoc(
      doc(db, 'admin_overrides', key),
      {
        id: key,
        entity,
        targetId,
        deleted: true,
        updatedAt: Date.now(),
      },
      { merge: true }
    );
  }
  clearOverridesCache();

  let syncedToSupabase = false;
  if (!targetId.startsWith('ov_')) {
    try {
      const sbSession = await getValidSbSession();
      if (sbSession) {
        const table = ENTITY_TO_SB_TABLE[entity];
        await sbAuthedDelete(table, `?id=eq.${encodeURIComponent(targetId)}`);
        syncedToSupabase = true;
      }
    } catch {
      // Firestore deletion marker still hides item cleanly
    }
  }
  return { syncedToSupabase };
}

export function applyListOverrides<T extends { id: string }>(
  items: T[],
  entity: OverrideEntity,
  overrides: Record<string, AdminOverrideEntry>
): T[] {
  const prefix = `${entity}__`;
  const result: T[] = [];
  const seenIds = new Set<string>();

  for (const item of items) {
    const idStr = String(item.id);
    seenIds.add(idStr);
    const ov = overrides[`${prefix}${idStr}`];
    if (ov?.deleted) continue;
    if (ov?.data) {
      result.push({ ...item, ...ov.data, id: item.id });
    } else {
      result.push(item);
    }
  }

  for (const [key, ov] of Object.entries(overrides)) {
    if (!key.startsWith(prefix) || ov.deleted || !ov.data) continue;
    const rawId = ov.targetId || key.slice(prefix.length);
    if (!seenIds.has(rawId)) {
      result.unshift({ ...(ov.data as T), id: rawId });
    }
  }
  return result;
}
