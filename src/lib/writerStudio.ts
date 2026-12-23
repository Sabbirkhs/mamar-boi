import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, isVerifiedAdmin, OperationType, User } from './firebase';

export type WriterSubmissionTarget = 'magazine' | 'self' | 'blog' | 'exchange' | 'library';
export type WriterSubmissionStatus = 'draft' | 'pending' | 'approved' | 'rejected';
export type AuthorApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface WriterProfileRecord {
  userUid: string;
  name: string;
  designationBn?: string;
  designationEn?: string;
  genres?: string;
  shortBio?: string;
  bio?: string;
  vision?: string;
  mission?: string;
  message?: string;
  contactUrl?: string;
  photoUrl?: string;
  coverUrl?: string;
  updatedAtMs: number;
}

export interface WriterSubmissionRecord {
  id: string;
  userUid: string;
  authorName: string;
  title: string;
  kind: string;
  category?: string;
  target: WriterSubmissionTarget;
  excerpt?: string;
  body: string;
  coverUrl?: string;
  status: WriterSubmissionStatus;
  adminNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
  isLocalOnly?: boolean;
}

export interface AuthorApplicationRecord {
  id: string;
  userUid: string;
  name: string;
  genres?: string;
  bio: string;
  sampleTitle?: string;
  contactUrl?: string;
  status: AuthorApplicationStatus;
  adminNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
  isLocalOnly?: boolean;
}

export const WRITER_SUBMISSION_STATUS_LABEL: Record<WriterSubmissionStatus, string> = {
  draft: 'খসড়া (ড্রাফট)',
  pending: 'যাচাই চলছে',
  approved: 'অনুমোদিত',
  rejected: 'সংশোধন প্রয়োজন',
};

export const WRITER_SUBMISSION_TARGET_LABEL: Record<WriterSubmissionTarget, string> = {
  library: 'লাইব্রেরি (গল্প/কবিতা)',
  magazine: 'ম্যাগাজিনে লেখা',
  self: 'নিজের লেখা',
  blog: 'ব্লগ কমিউনিটি',
  exchange: 'বই বিনিময়',
};

export const AUTHOR_APP_STATUS_LABEL: Record<AuthorApplicationStatus, string> = {
  pending: 'যাচাই চলছে',
  approved: 'অনুমোদিত',
  rejected: 'বাতিল',
};

const LOCAL_SUBS_KEY = 'mb_local_writer_submissions_v1';
const LOCAL_APPS_KEY = 'mb_local_author_apps_v1';
const LOCAL_WRITER_PROFILE_KEY = 'mb_local_writer_draft_v1';

/** Pure helper: filter submissions by status tab */
export function filterSubmissionsByStatus(
  list: WriterSubmissionRecord[],
  status: 'all' | WriterSubmissionStatus
): WriterSubmissionRecord[] {
  if (status === 'all') return list;
  return list.filter((item) => item.status === status);
}

/** Pure helper: normalize & clamp a writer submission draft */
export function normalizeWriterDraft(input: {
  title: string;
  kind?: string;
  category?: string;
  target: WriterSubmissionTarget;
  excerpt?: string;
  body: string;
  coverUrl?: string;
}): {
  title: string;
  kind: string;
  category: string;
  target: WriterSubmissionTarget;
  excerpt: string;
  body: string;
  coverUrl: string;
} {
  const cleanTitle = input.title.trim().slice(0, 180);
  const cleanBody = input.body.trim().slice(0, 60000);
  const cleanKind = (input.kind || 'গল্প').trim().slice(0, 60);
  const cleanCategory = (input.category || cleanKind).trim().slice(0, 80);
  const rawExcerpt = (input.excerpt || '').trim();
  const cleanExcerpt = (rawExcerpt || cleanBody.replace(/\s+/g, ' ').slice(0, 220)).slice(0, 400);
  const cleanCover = (input.coverUrl || '').trim().slice(0, 2048);
  return {
    title: cleanTitle,
    kind: cleanKind,
    category: cleanCategory,
    target: input.target,
    excerpt: cleanExcerpt,
    body: cleanBody,
    coverUrl: /^https?:\/\//i.test(cleanCover) ? cleanCover : '',
  };
}

function toMs(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (raw && typeof raw === 'object' && 'toMillis' in raw && typeof (raw as { toMillis: () => number }).toMillis === 'function') {
    return (raw as { toMillis: () => number }).toMillis();
  }
  if (raw && typeof raw === 'object' && 'seconds' in raw) {
    return Number((raw as { seconds: number }).seconds || 0) * 1000;
  }
  return Date.now();
}

function readLocalSubs(): WriterSubmissionRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SUBS_KEY);
    return raw ? (JSON.parse(raw) as WriterSubmissionRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSubs(list: WriterSubmissionRecord[]) {
  try {
    localStorage.setItem(LOCAL_SUBS_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // ignore storage quota errors
  }
}

function readLocalApps(): AuthorApplicationRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_APPS_KEY);
    return raw ? (JSON.parse(raw) as AuthorApplicationRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalApps(list: AuthorApplicationRecord[]) {
  try {
    localStorage.setItem(LOCAL_APPS_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore
  }
}

export async function loadWriterProfileCloud(
  userUid: string | undefined
): Promise<WriterProfileRecord | null> {
  if (!userUid) return null;
  try {
    const snap = await getDoc(doc(db, 'writer_profiles', userUid));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      userUid: String(d.userUid || userUid),
      name: String(d.name || ''),
      designationBn: String(d.designationBn || ''),
      designationEn: String(d.designationEn || ''),
      genres: String(d.genres || ''),
      shortBio: String(d.shortBio || ''),
      bio: String(d.bio || ''),
      vision: String(d.vision || ''),
      mission: String(d.mission || ''),
      message: String(d.message || ''),
      contactUrl: String(d.contactUrl || ''),
      photoUrl: String(d.photoUrl || ''),
      coverUrl: String(d.coverUrl || ''),
      updatedAtMs: toMs(d.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function saveWriterProfileCloud(
  user: User | null,
  draft: {
    name: string;
    designationBn?: string;
    designationEn?: string;
    genres?: string;
    shortBio?: string;
    bio?: string;
    vision?: string;
    mission?: string;
    message?: string;
    contactUrl?: string;
    photoUrl?: string;
    coverUrl?: string;
  }
): Promise<{ syncedToCloud: boolean }> {
  const safeName = draft.name.trim().slice(0, 120) || 'মামার বই লেখক';
  try {
    localStorage.setItem(
      LOCAL_WRITER_PROFILE_KEY,
      JSON.stringify({
        name: safeName,
        designation: draft.designationBn || '',
        designation_en: draft.designationEn || '',
        genres: draft.genres || '',
        short_bio: draft.shortBio || '',
        bio: draft.bio || '',
        vision: draft.vision || '',
        mission: draft.mission || '',
        message: draft.message || '',
        contact_url: draft.contactUrl || '',
        photo_url: draft.photoUrl || '',
        cover_url: draft.coverUrl || '',
      })
    );
  } catch {
    // ignore
  }

  if (!user || !user.uid) {
    return { syncedToCloud: false };
  }

  const payload = {
    userUid: user.uid,
    name: safeName,
    designationBn: (draft.designationBn || '').trim().slice(0, 140),
    designationEn: (draft.designationEn || '').trim().slice(0, 140),
    genres: (draft.genres || '').trim().slice(0, 240),
    shortBio: (draft.shortBio || '').trim().slice(0, 600),
    bio: (draft.bio || '').trim().slice(0, 5000),
    vision: (draft.vision || '').trim().slice(0, 2000),
    mission: (draft.mission || '').trim().slice(0, 2000),
    message: (draft.message || '').trim().slice(0, 2000),
    contactUrl: (draft.contactUrl || '').trim().slice(0, 2048),
    photoUrl: (draft.photoUrl || '').trim().slice(0, 2048),
    coverUrl: (draft.coverUrl || '').trim().slice(0, 2048),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'writer_profiles', user.uid), payload);
    return { syncedToCloud: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `writer_profiles/${user.uid}`);
  }
}

function mapSubmissionDoc(id: string, d: Record<string, unknown>): WriterSubmissionRecord {
  return {
    id,
    userUid: String(d.userUid || ''),
    authorName: String(d.authorName || 'লেখক'),
    title: String(d.title || ''),
    kind: String(d.kind || 'গল্প'),
    category: String(d.category || d.kind || 'গল্প'),
    target: (['magazine', 'self', 'blog', 'exchange', 'library'].includes(String(d.target))
      ? String(d.target)
      : 'library') as WriterSubmissionTarget,
    excerpt: String(d.excerpt || ''),
    body: String(d.body || ''),
    coverUrl: String(d.coverUrl || ''),
    status: (['draft', 'pending', 'approved', 'rejected'].includes(String(d.status))
      ? String(d.status)
      : 'pending') as WriterSubmissionStatus,
    adminNote: String(d.adminNote || ''),
    createdAtMs: toMs(d.createdAt),
    updatedAtMs: toMs(d.updatedAt),
  };
}

export async function loadMyWriterSubmissions(
  userUid: string | undefined
): Promise<WriterSubmissionRecord[]> {
  const local = readLocalSubs().filter((s) =>
    userUid ? s.userUid === userUid || s.isLocalOnly : true
  );
  if (!userUid) return local;

  let remote: WriterSubmissionRecord[] = [];
  try {
    const q = query(
      collection(db, 'writer_submissions'),
      where('userUid', '==', userUid),
      orderBy('updatedAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    remote = snap.docs.map((docSnap) =>
      mapSubmissionDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
    );
  } catch {
    try {
      const q2 = query(
        collection(db, 'writer_submissions'),
        where('userUid', '==', userUid),
        limit(60)
      );
      const snap2 = await getDocs(q2);
      remote = snap2.docs
        .map((docSnap) =>
          mapSubmissionDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        )
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    } catch {
      remote = [];
    }
  }

  const seen = new Set(remote.map((r) => r.id));
  return [...remote, ...local.filter((l) => !seen.has(l.id))].sort(
    (a, b) => b.updatedAtMs - a.updatedAtMs
  );
}

export async function saveWriterSubmissionCloud(opts: {
  user: User | null;
  authorName: string;
  editId?: string;
  title: string;
  kind: string;
  category?: string;
  target: WriterSubmissionTarget;
  excerpt?: string;
  body: string;
  coverUrl?: string;
  status: 'draft' | 'pending';
}): Promise<{ record: WriterSubmissionRecord; syncedToCloud: boolean }> {
  const norm = normalizeWriterDraft(opts);
  if (!norm.title || !norm.body) {
    throw new Error('শিরোনাম ও মূল লেখা আবশ্যক।');
  }
  const safeAuthor = opts.authorName.trim().slice(0, 120) || 'মামার বই লেখক';

  // Local-only save if not signed into Google yet
  if (!opts.user || !opts.user.uid) {
    const now = Date.now();
    const existingList = readLocalSubs();
    const id = opts.editId || `local_sub_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const record: WriterSubmissionRecord = {
      id,
      userUid: 'local_writer',
      authorName: safeAuthor,
      title: norm.title,
      kind: norm.kind,
      category: norm.category,
      target: norm.target,
      excerpt: norm.excerpt,
      body: norm.body,
      coverUrl: norm.coverUrl,
      status: opts.status,
      createdAtMs: now,
      updatedAtMs: now,
      isLocalOnly: true,
    };
    const nextList = opts.editId
      ? existingList.map((item) => (item.id === opts.editId ? record : item))
      : [record, ...existingList];
    writeLocalSubs(nextList);
    return { record, syncedToCloud: false };
  }

  // Update existing Firestore submission if editing a cloud doc
  if (opts.editId && !opts.editId.startsWith('local_sub_')) {
    const updatePayload = {
      authorName: safeAuthor,
      title: norm.title,
      kind: norm.kind,
      category: norm.category,
      target: norm.target,
      excerpt: norm.excerpt,
      body: norm.body,
      coverUrl: norm.coverUrl,
      status: opts.status,
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(doc(db, 'writer_submissions', opts.editId), updatePayload);
      const now = Date.now();
      return {
        record: {
          id: opts.editId,
          userUid: opts.user.uid,
          authorName: safeAuthor,
          ...norm,
          status: opts.status,
          createdAtMs: now,
          updatedAtMs: now,
        },
        syncedToCloud: true,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `writer_submissions/${opts.editId}`);
    }
  }

  const createPayload = {
    userUid: opts.user.uid,
    authorName: safeAuthor,
    title: norm.title,
    kind: norm.kind,
    category: norm.category,
    target: norm.target,
    excerpt: norm.excerpt,
    body: norm.body,
    coverUrl: norm.coverUrl,
    status: opts.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = await addDoc(collection(db, 'writer_submissions'), createPayload);
    // Clean up local copy if promoting a local draft to cloud
    if (opts.editId?.startsWith('local_sub_')) {
      writeLocalSubs(readLocalSubs().filter((x) => x.id !== opts.editId));
    }
    const now = Date.now();
    return {
      record: {
        id: ref.id,
        userUid: opts.user.uid,
        authorName: safeAuthor,
        ...norm,
        status: opts.status,
        createdAtMs: now,
        updatedAtMs: now,
      },
      syncedToCloud: true,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'writer_submissions');
  }
}

export async function deleteWriterSubmissionCloud(
  user: User | null,
  sub: WriterSubmissionRecord
): Promise<boolean> {
  if (sub.isLocalOnly || sub.id.startsWith('local_sub_')) {
    writeLocalSubs(readLocalSubs().filter((x) => x.id !== sub.id));
    return true;
  }
  if (!user) return false;
  if (!isVerifiedAdmin(user) && sub.userUid !== user.uid) return false;
  try {
    await deleteDoc(doc(db, 'writer_submissions', sub.id));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `writer_submissions/${sub.id}`);
  }
}

export async function loadAllWriterSubmissionsAdmin(): Promise<WriterSubmissionRecord[]> {
  try {
    const q = query(
      collection(db, 'writer_submissions'),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapSubmissionDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch {
    try {
      const snap2 = await getDocs(query(collection(db, 'writer_submissions'), limit(100)));
      return snap2.docs
        .map((d) => mapSubmissionDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    } catch {
      return [];
    }
  }
}

export async function updateWriterSubmissionStatusAdmin(
  subId: string,
  status: WriterSubmissionStatus,
  adminNote?: string
): Promise<void> {
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (adminNote !== undefined) {
    payload.adminNote = adminNote.trim().slice(0, 1000);
  }
  await updateDoc(doc(db, 'writer_submissions', subId), payload);
}

/** Approves a writer submission and publishes it directly into the live `stories` library collection */
export async function publishSubmissionToLibraryAdmin(
  sub: WriterSubmissionRecord
): Promise<string> {
  const storyPayload = {
    title: sub.title.trim().slice(0, 180),
    author: sub.authorName.trim().slice(0, 120) || 'মামার বই লেখক',
    category: (sub.category || sub.kind || 'গল্প').trim().slice(0, 80),
    summary: (sub.excerpt || sub.body.slice(0, 220)).trim().slice(0, 500),
    content: sub.body,
    coverUrl: sub.coverUrl && /^https?:\/\//i.test(sub.coverUrl) ? sub.coverUrl : '',
    featured: false,
    likesCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const ref = await addDoc(collection(db, 'stories'), storyPayload);
  await updateWriterSubmissionStatusAdmin(sub.id, 'approved', 'লাইব্রেরিতে প্রকাশিত হয়েছে।');
  return ref.id;
}

function mapAppDoc(id: string, d: Record<string, unknown>): AuthorApplicationRecord {
  return {
    id,
    userUid: String(d.userUid || ''),
    name: String(d.name || ''),
    genres: String(d.genres || ''),
    bio: String(d.bio || ''),
    sampleTitle: String(d.sampleTitle || ''),
    contactUrl: String(d.contactUrl || ''),
    status: (['pending', 'approved', 'rejected'].includes(String(d.status))
      ? String(d.status)
      : 'pending') as AuthorApplicationStatus,
    adminNote: String(d.adminNote || ''),
    createdAtMs: toMs(d.createdAt),
    updatedAtMs: toMs(d.updatedAt),
  };
}

export async function loadMyAuthorApplications(
  userUid: string | undefined
): Promise<AuthorApplicationRecord[]> {
  const local = readLocalApps().filter((a) =>
    userUid ? a.userUid === userUid || a.isLocalOnly : true
  );
  if (!userUid) return local;
  try {
    const q = query(
      collection(db, 'author_applications'),
      where('userUid', '==', userUid),
      limit(15)
    );
    const snap = await getDocs(q);
    const remote = snap.docs
      .map((d) => mapAppDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    const seen = new Set(remote.map((r) => r.id));
    return [...remote, ...local.filter((l) => !seen.has(l.id))];
  } catch {
    return local;
  }
}

export async function submitAuthorApplicationCloud(opts: {
  user: User | null;
  name: string;
  genres?: string;
  bio: string;
  sampleTitle?: string;
  contactUrl?: string;
}): Promise<{ record: AuthorApplicationRecord; syncedToCloud: boolean }> {
  const name = opts.name.trim().slice(0, 120);
  const bio = opts.bio.trim().slice(0, 3000);
  if (!name || !bio) {
    throw new Error('নাম ও সংক্ষিপ্ত পরিচিতি আবশ্যক।');
  }

  if (!opts.user || !opts.user.uid) {
    const now = Date.now();
    const record: AuthorApplicationRecord = {
      id: `local_app_${now}`,
      userUid: 'local_writer',
      name,
      genres: (opts.genres || '').trim().slice(0, 200),
      bio,
      sampleTitle: (opts.sampleTitle || '').trim().slice(0, 180),
      contactUrl: (opts.contactUrl || '').trim().slice(0, 2048),
      status: 'pending',
      createdAtMs: now,
      updatedAtMs: now,
      isLocalOnly: true,
    };
    writeLocalApps([record, ...readLocalApps()]);
    return { record, syncedToCloud: false };
  }

  const payload = {
    userUid: opts.user.uid,
    name,
    genres: (opts.genres || '').trim().slice(0, 200),
    bio,
    sampleTitle: (opts.sampleTitle || '').trim().slice(0, 180),
    contactUrl: (opts.contactUrl || '').trim().slice(0, 2048),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = await addDoc(collection(db, 'author_applications'), payload);
    const now = Date.now();
    return {
      record: {
        id: ref.id,
        userUid: opts.user.uid,
        name,
        genres: payload.genres,
        bio,
        sampleTitle: payload.sampleTitle,
        contactUrl: payload.contactUrl,
        status: 'pending',
        createdAtMs: now,
        updatedAtMs: now,
      },
      syncedToCloud: true,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'author_applications');
  }
}

export async function loadAllAuthorApplicationsAdmin(): Promise<AuthorApplicationRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'author_applications'), limit(80)));
    return snap.docs
      .map((d) => mapAppDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch {
    return [];
  }
}

export async function updateAuthorApplicationStatusAdmin(
  appId: string,
  status: AuthorApplicationStatus,
  adminNote?: string
): Promise<void> {
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (adminNote !== undefined) {
    payload.adminNote = adminNote.trim().slice(0, 1000);
  }
  await updateDoc(doc(db, 'author_applications', appId), payload);
}
