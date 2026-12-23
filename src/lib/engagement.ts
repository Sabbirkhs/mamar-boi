import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, isVerifiedAdmin, OperationType, User } from './firebase';

export type EngagementTargetType =
  | 'story'
  | 'poem'
  | 'book'
  | 'pdf'
  | 'video'
  | 'blog'
  | 'quote'
  | 'community'
  | 'audio'
  | 'joint';

export interface ContentStatsRecord {
  targetType: EngagementTargetType;
  targetId: string;
  likesCount: number;
  sharesCount: number;
  commentsCount: number;
}

export interface NormalizedComment {
  id: string;
  targetType: EngagementTargetType;
  targetId: string;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  createdAtMs: number;
}

const LIKED_KEY = 'mb_user_liked_keys_v1';
const LOCAL_STATS_KEY = 'mb_local_engagement_stats_v1';
const LOCAL_COMMENTS_KEY = 'mb_local_comments_fallback_v1';

/**
 * Normalizes any string ID (including `sb_...` or titles) into a safe Firestore ID
 * matching `^[a-zA-Z0-9_\-]+$` (max 96 chars).
 */
export function toSafeTargetId(rawId: string): string {
  const cleaned = String(rawId || 'item')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (cleaned.length > 0) {
    return cleaned.slice(0, 96);
  }
  // Deterministic ASCII fallback hash for pure non-ASCII IDs
  let hash = 2166136261;
  const str = String(rawId || '');
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `item_${(hash >>> 0).toString(16)}`;
}

export function toStatDocId(targetType: EngagementTargetType, rawId: string): string {
  const safeId = toSafeTargetId(rawId);
  return `${targetType}__${safeId}`.slice(0, 128);
}

export function readLikedKeys(): string[] {
  try {
    const raw = localStorage.getItem(LIKED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function isItemLikedLocally(targetType: EngagementTargetType, targetId: string): boolean {
  const key = toStatDocId(targetType, targetId);
  return readLikedKeys().includes(key);
}

function writeLikedKey(key: string, liked: boolean): string[] {
  const current = readLikedKeys();
  const next = liked
    ? current.includes(key)
      ? current
      : [key, ...current].slice(0, 500)
    : current.filter((k) => k !== key);
  try {
    localStorage.setItem(LIKED_KEY, JSON.stringify(next));
  } catch {
    // ignore quota error
  }
  return next;
}

export function readLocalStatsMap(): Record<string, ContentStatsRecord> {
  try {
    const raw = localStorage.getItem(LOCAL_STATS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ContentStatsRecord>) : {};
  } catch {
    return {};
  }
}

function writeLocalStat(statId: string, stat: ContentStatsRecord) {
  try {
    const map = readLocalStatsMap();
    map[statId] = stat;
    localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function buildSharePayload(opts: {
  title: string;
  author?: string;
  summary?: string;
  kindLabel?: string;
  url?: string;
}): { title: string; text: string; url: string } {
  const cleanTitle = opts.title.trim() || 'মামার বই';
  const parts = [`«${cleanTitle}»`];
  if (opts.author?.trim()) parts.push(`লেখক: ${opts.author.trim()}`);
  if (opts.kindLabel?.trim()) parts.push(`(${opts.kindLabel.trim()})`);
  const headline = parts.join(' — ');
  const snippet = opts.summary?.trim()
    ? `${opts.summary.trim().slice(0, 140)}${opts.summary.trim().length > 140 ? '…' : ''}`
    : 'মামার বই ডিজিটাল পাঠাগারে পড়ুন, পছন্দ করুন ও মন্তব্য জানান।';
  const url =
    opts.url ||
    (typeof window !== 'undefined' ? window.location.href : 'https://mamarboi.app');
  return {
    title: `${cleanTitle} | মামার বই`,
    text: `${headline}\n${snippet}`,
    url,
  };
}

export async function shareContentItem(opts: {
  title: string;
  author?: string;
  summary?: string;
  kindLabel?: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  const payload = buildSharePayload(opts);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'failed';
    }
    // Fall back to clipboard
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(`${payload.text}\n${payload.url}`);
      return 'copied';
    }
  } catch {
    // Fallback below
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = `${payload.text}\n${payload.url}`;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return 'copied';
  } catch {
    return 'failed';
  }
}

// Session cache for aggregate content_stats to minimize Firestore reads
let statsCachePromise: Promise<Record<string, ContentStatsRecord>> | null = null;
let cachedStatsSnapshot: Record<string, ContentStatsRecord> | null = null;

export async function loadAllContentStats(
  forceRefresh = false
): Promise<Record<string, ContentStatsRecord>> {
  if (!forceRefresh && cachedStatsSnapshot) return cachedStatsSnapshot;
  if (!forceRefresh && statsCachePromise) return statsCachePromise;

  statsCachePromise = (async () => {
    const localMap = readLocalStatsMap();
    try {
      const snap = await getDocs(query(collection(db, 'content_stats'), limit(120)));
      const merged: Record<string, ContentStatsRecord> = { ...localMap };
      snap.docs.forEach((d) => {
        const data = d.data() as Partial<ContentStatsRecord>;
        merged[d.id] = {
          targetType: (data.targetType as EngagementTargetType) || 'story',
          targetId: String(data.targetId || d.id),
          likesCount: Number(data.likesCount || 0),
          sharesCount: Number(data.sharesCount || 0),
          commentsCount: Number(data.commentsCount || 0),
        };
      });
      cachedStatsSnapshot = merged;
      return merged;
    } catch {
      cachedStatsSnapshot = localMap;
      return localMap;
    }
  })();

  return statsCachePromise;
}

export async function fetchSingleContentStat(
  targetType: EngagementTargetType,
  rawId: string,
  baseLikes = 0
): Promise<ContentStatsRecord> {
  const statId = toStatDocId(targetType, rawId);
  const safeId = toSafeTargetId(rawId);
  const localMap = readLocalStatsMap();
  const localFallback: ContentStatsRecord = localMap[statId] || {
    targetType,
    targetId: safeId,
    likesCount: baseLikes,
    sharesCount: 0,
    commentsCount: 0,
  };

  try {
    const snap = await getDoc(doc(db, 'content_stats', statId));
    if (snap.exists()) {
      const data = snap.data() as Partial<ContentStatsRecord>;
      const record: ContentStatsRecord = {
        targetType,
        targetId: safeId,
        likesCount: Math.max(baseLikes, Number(data.likesCount || 0)),
        sharesCount: Number(data.sharesCount || 0),
        commentsCount: Number(data.commentsCount || 0),
      };
      if (cachedStatsSnapshot) cachedStatsSnapshot[statId] = record;
      writeLocalStat(statId, record);
      return record;
    }
  } catch {
    // non-fatal fallback
  }
  return localFallback;
}

export async function toggleContentLike(opts: {
  targetType: EngagementTargetType;
  targetId: string;
  user: User | null;
  currentLikes: number;
  firestoreCollection?: 'stories' | 'books' | 'pdfs' | 'quotes';
}): Promise<{ liked: boolean; likesCount: number; syncedToCloud: boolean }> {
  const statId = toStatDocId(opts.targetType, opts.targetId);
  const safeId = toSafeTargetId(opts.targetId);
  const alreadyLiked = isItemLikedLocally(opts.targetType, opts.targetId);
  const nextLiked = !alreadyLiked;
  const nextCount = Math.max(0, opts.currentLikes + (nextLiked ? 1 : -1));

  writeLikedKey(statId, nextLiked);
  const currentStat = cachedStatsSnapshot?.[statId] ||
    readLocalStatsMap()[statId] || {
      targetType: opts.targetType,
      targetId: safeId,
      likesCount: opts.currentLikes,
      sharesCount: 0,
      commentsCount: 0,
    };
  const updatedLocalStat: ContentStatsRecord = {
    ...currentStat,
    likesCount: nextCount,
  };
  writeLocalStat(statId, updatedLocalStat);
  if (cachedStatsSnapshot) cachedStatsSnapshot[statId] = updatedLocalStat;

  let syncedToCloud = false;
  if (opts.user && opts.user.emailVerified) {
    try {
      const statRef = doc(db, 'content_stats', statId);
      const existing = await getDoc(statRef);
      if (!existing.exists()) {
        await setDoc(statRef, {
          targetType: opts.targetType,
          targetId: safeId,
          likesCount: nextLiked ? 1 : 0,
          sharesCount: 0,
          commentsCount: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        const curLikes = Number(existing.data()?.likesCount || 0);
        if (nextLiked) {
          await updateDoc(statRef, {
            likesCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        } else if (curLikes > 0) {
          await updateDoc(statRef, {
            likesCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
        }
      }
      syncedToCloud = true;
    } catch {
      // Non-fatal fallback: keep local optimistic count
    }

    // Also keep original Firestore item likesCount synced if applicable and +1
    if (
      nextLiked &&
      opts.firestoreCollection &&
      !opts.targetId.startsWith('sb_') &&
      safeId === opts.targetId
    ) {
      try {
        await updateDoc(doc(db, opts.firestoreCollection, safeId), {
          likesCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if doc is synthetic/fallback or lacks likesCount
      }
    }
  }

  return { liked: nextLiked, likesCount: nextCount, syncedToCloud };
}

export async function recordContentShare(opts: {
  targetType: EngagementTargetType;
  targetId: string;
  user: User | null;
  currentShares: number;
}): Promise<number> {
  const statId = toStatDocId(opts.targetType, opts.targetId);
  const safeId = toSafeTargetId(opts.targetId);
  const nextShares = opts.currentShares + 1;

  const currentStat = cachedStatsSnapshot?.[statId] ||
    readLocalStatsMap()[statId] || {
      targetType: opts.targetType,
      targetId: safeId,
      likesCount: 0,
      sharesCount: opts.currentShares,
      commentsCount: 0,
    };
  const updated = { ...currentStat, sharesCount: nextShares };
  writeLocalStat(statId, updated);
  if (cachedStatsSnapshot) cachedStatsSnapshot[statId] = updated;

  if (opts.user && opts.user.emailVerified) {
    try {
      const statRef = doc(db, 'content_stats', statId);
      const existing = await getDoc(statRef);
      if (!existing.exists()) {
        await setDoc(statRef, {
          targetType: opts.targetType,
          targetId: safeId,
          likesCount: 0,
          sharesCount: 1,
          commentsCount: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(statRef, {
          sharesCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // ignore non-fatal counter sync error
    }
  }
  return nextShares;
}

function normalizeTimestampMs(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (raw && typeof raw === 'object' && 'toMillis' in raw && typeof (raw as { toMillis: () => number }).toMillis === 'function') {
    return (raw as { toMillis: () => number }).toMillis();
  }
  if (raw && typeof raw === 'object' && 'seconds' in raw) {
    return Number((raw as { seconds: number }).seconds || 0) * 1000;
  }
  return Date.now();
}

export async function fetchCommentsForTarget(
  targetType: EngagementTargetType,
  rawId: string
): Promise<NormalizedComment[]> {
  const safeId = toSafeTargetId(rawId);
  let remote: NormalizedComment[] = [];
  try {
    const q = query(
      collection(db, 'comments'),
      where('targetType', '==', targetType),
      where('targetId', '==', safeId),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    remote = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        targetType: (data.targetType as EngagementTargetType) || targetType,
        targetId: String(data.targetId || safeId),
        authorUid: String(data.authorUid || data.userUid || ''),
        authorName: String(data.authorName || data.userName || 'পাঠক'),
        authorPhoto: String(data.authorPhoto || data.userPhoto || ''),
        text: String(data.text || ''),
        createdAtMs: normalizeTimestampMs(data.createdAt),
      };
    });
  } catch {
    try {
      const q2 = query(
        collection(db, 'comments'),
        where('targetId', '==', safeId),
        limit(40)
      );
      const snap2 = await getDocs(q2);
      remote = snap2.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            targetType: (data.targetType as EngagementTargetType) || targetType,
            targetId: String(data.targetId || safeId),
            authorUid: String(data.authorUid || data.userUid || ''),
            authorName: String(data.authorName || data.userName || 'পাঠক'),
            authorPhoto: String(data.authorPhoto || data.userPhoto || ''),
            text: String(data.text || ''),
            createdAtMs: normalizeTimestampMs(data.createdAt),
          };
        })
        .filter((c) => c.targetType === targetType)
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
    } catch {
      remote = [];
    }
  }

  // Merge any local guest draft comments saved on this device
  try {
    const rawLocal = localStorage.getItem(LOCAL_COMMENTS_KEY);
    const localMap = rawLocal
      ? (JSON.parse(rawLocal) as Record<string, NormalizedComment[]>)
      : {};
    const key = toStatDocId(targetType, rawId);
    const localItems = localMap[key] || [];
    const seen = new Set(remote.map((r) => r.id));
    return [...remote, ...localItems.filter((l) => !seen.has(l.id))].sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
  } catch {
    return remote;
  }
}

export async function postCommentForTarget(opts: {
  targetType: EngagementTargetType;
  targetId: string;
  text: string;
  user: User | null;
  fallbackAuthorName?: string;
}): Promise<{ comment: NormalizedComment; syncedToCloud: boolean }> {
  const safeId = toSafeTargetId(opts.targetId);
  const trimmed = opts.text.trim().slice(0, 2000);
  if (!trimmed) {
    throw new Error('মন্তব্য খালি হতে পারে না।');
  }

  const statId = toStatDocId(opts.targetType, opts.targetId);
  const displayName =
    opts.user?.displayName ||
    opts.user?.email?.split('@')[0] ||
    opts.fallbackAuthorName?.trim() ||
    'পাঠক';

  if (opts.user && opts.user.emailVerified) {
    const payload = {
      targetType: opts.targetType,
      targetId: safeId,
      authorUid: opts.user.uid,
      authorName: displayName.slice(0, 120),
      authorPhoto: (opts.user.photoURL || '').slice(0, 2048),
      text: trimmed,
      createdAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'comments'), payload);
      // Increment comments counter on content_stats best-effort
      try {
        const statRef = doc(db, 'content_stats', statId);
        const snap = await getDoc(statRef);
        if (!snap.exists()) {
          await setDoc(statRef, {
            targetType: opts.targetType,
            targetId: safeId,
            likesCount: 0,
            sharesCount: 0,
            commentsCount: 1,
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(statRef, {
            commentsCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // ignore stat counter failure
      }
      return {
        comment: {
          id: ref.id,
          targetType: opts.targetType,
          targetId: safeId,
          authorUid: opts.user.uid,
          authorName: displayName,
          authorPhoto: opts.user.photoURL || '',
          text: trimmed,
          createdAtMs: Date.now(),
        },
        syncedToCloud: true,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'comments');
    }
  }

  // Local instant comment save if not logged in with Google yet
  const localItem: NormalizedComment = {
    id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    targetType: opts.targetType,
    targetId: safeId,
    authorUid: 'local_reader',
    authorName: displayName,
    authorPhoto: '',
    text: trimmed,
    createdAtMs: Date.now(),
  };
  try {
    const rawLocal = localStorage.getItem(LOCAL_COMMENTS_KEY);
    const localMap = rawLocal
      ? (JSON.parse(rawLocal) as Record<string, NormalizedComment[]>)
      : {};
    localMap[statId] = [localItem, ...(localMap[statId] || [])].slice(0, 30);
    localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(localMap));
  } catch {
    // ignore
  }
  return { comment: localItem, syncedToCloud: false };
}

export async function deleteCommentForTarget(opts: {
  comment: NormalizedComment;
  user: User | null;
}): Promise<boolean> {
  if (opts.comment.id.startsWith('local_')) {
    try {
      const key = toStatDocId(opts.comment.targetType, opts.comment.targetId);
      const rawLocal = localStorage.getItem(LOCAL_COMMENTS_KEY);
      const localMap = rawLocal
        ? (JSON.parse(rawLocal) as Record<string, NormalizedComment[]>)
        : {};
      localMap[key] = (localMap[key] || []).filter((c) => c.id !== opts.comment.id);
      localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(localMap));
    } catch {
      // ignore
    }
    return true;
  }

  if (!opts.user) return false;
  const canDelete =
    isVerifiedAdmin(opts.user) || opts.comment.authorUid === opts.user.uid;
  if (!canDelete) return false;
  try {
    await deleteDoc(doc(db, 'comments', opts.comment.id));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `comments/${opts.comment.id}`);
  }
}
