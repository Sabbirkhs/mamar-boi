import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  QueryConstraint,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isQuotaExceededError,
  OperationType,
} from './firebase';

const CACHE_PREFIX = 'dp_cache_v1_';
const DEFAULT_TTL_MS = 15 * 60 * 1000; // 15 minutes

interface CacheEnvelope<T> {
  ts: number;
  data: T;
}

type QuotaListener = (exhausted: boolean) => void;
const quotaListeners = new Set<QuotaListener>();
let quotaExhaustedFlag = false;

export function onQuotaStatusChange(cb: QuotaListener): () => void {
  quotaListeners.add(cb);
  cb(quotaExhaustedFlag);
  return () => quotaListeners.delete(cb);
}

function setQuotaExhausted(val: boolean) {
  if (quotaExhaustedFlag !== val) {
    quotaExhaustedFlag = val;
    quotaListeners.forEach((fn) => fn(val));
  }
}

export function readLocalCache<T>(key: string, allowStale = false): T | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!allowStale && Date.now() - parsed.ts > DEFAULT_TTL_MS) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeLocalCache<T>(key: string, data: T) {
  try {
    const envelope: CacheEnvelope<T> = { ts: Date.now(), data };
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(envelope));
  } catch {
    // Ignore storage quota overflow
  }
}

export function invalidateCache(key: string) {
  try {
    localStorage.removeItem(`${CACHE_PREFIX}${key}`);
  } catch {
    // ignore
  }
}

export function invalidateAllCaches() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export async function getCachedCollection<T extends { id: string }>(
  collectionName: string,
  options?: {
    forceRefresh?: boolean;
    maxItems?: number;
    orderByField?: string;
  }
): Promise<T[]> {
  const forceRefresh = options?.forceRefresh ?? false;
  const maxItems = options?.maxItems ?? 100;
  const cacheKey = `col_${collectionName}_${maxItems}`;

  if (!forceRefresh) {
    const cached = readLocalCache<T[]>(cacheKey, false);
    if (cached) return cached;
  }

  try {
    const constraints: QueryConstraint[] = [];
    if (options?.orderByField) {
      constraints.push(orderBy(options.orderByField, 'desc'));
    }
    constraints.push(limit(maxItems));

    const q = query(collection(db, collectionName), ...constraints);
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Record<string, unknown>),
    })) as T[];

    writeLocalCache(cacheKey, rows);
    setQuotaExhausted(false);
    return rows;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      setQuotaExhausted(true);
      const stale = readLocalCache<T[]>(cacheKey, true);
      if (stale) return stale;
      return [];
    }
    // If orderBy index/field missing on an empty or mixed doc, fallback to simple bounded query
    if (options?.orderByField) {
      try {
        const snap = await getDocs(query(collection(db, collectionName), limit(maxItems)));
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Record<string, unknown>),
        })) as T[];
        writeLocalCache(cacheKey, rows);
        return rows;
      } catch (innerErr) {
        if (isQuotaExceededError(innerErr)) {
          setQuotaExhausted(true);
          return readLocalCache<T[]>(cacheKey, true) || [];
        }
        handleFirestoreError(innerErr, OperationType.LIST, collectionName);
      }
    }
    handleFirestoreError(err, OperationType.LIST, collectionName);
  }
}

export async function getCachedDoc<T>(
  collectionName: string,
  docId: string,
  forceRefresh = false
): Promise<T | null> {
  const cacheKey = `doc_${collectionName}_${docId}`;
  if (!forceRefresh) {
    const cached = readLocalCache<T>(cacheKey, false);
    if (cached) return cached;
  }
  try {
    const snap = await getDoc(doc(db, collectionName, docId));
    if (!snap.exists()) return null;
    const val = { id: snap.id, ...(snap.data() as Record<string, unknown>) } as T;
    writeLocalCache(cacheKey, val);
    setQuotaExhausted(false);
    return val;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      setQuotaExhausted(true);
      return readLocalCache<T>(cacheKey, true);
    }
    handleFirestoreError(err, OperationType.GET, `${collectionName}/${docId}`);
  }
}
