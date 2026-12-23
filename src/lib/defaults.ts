import { ReadingDiaryEntry, SiteSettings } from '../types/dhushor';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'main',
  authorName: 'শাহ সাব্বির',
  authorTitle: 'লেখক, গবেষক ও সম্পাদক — মামার বই',
  authorBio:
    'সমকালীন বাংলা সাহিত্য, ইতিহাস, বিশ্বধর্মতত্ত্ব এবং বাস্তবধর্মী ডকুমেন্টারি ভাবনা নিয়ে লেখালেখি করছেন। মামার বই তাঁর লেখা, বই, অডিও-ভিজ্যুয়াল ও গবেষণার উন্মুক্ত ডিজিটাল পাঠাগার।',
  authorAvatarUrl: '/icon-512.png',
  heroTitle: 'মামার বই',
  heroSubtitle: 'বই, সাহিত্য, বিশ্বধর্মতত্ত্ব ও ভাবনার প্রিমিয়াম ডিজিটাল পাঠাগার',
  heroBannerUrl: '/20261007_144535.png',
  verifiedAuthor: true,
  facebookUrl: 'https://facebook.com',
  youtubeUrl: 'https://youtube.com',
  email: 'sabibirahmed9@gmail.com',
  whatsappNumber: '8801700000000',
  dhakaDeliveryFee: 60,
  outsideDhakaDeliveryFee: 120,
  assetVersion: 1,
};

export function withAssetVersion(url: string | undefined, version: number): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}v=${version}`;
}

export function isSafeHttpUrl(url: string | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function parseGoogleDocLinks(rawUrl?: string): {
  previewUrl: string | null;
  txtExportUrl: string | null;
} {
  if (!rawUrl) return { previewUrl: null, txtExportUrl: null };
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' || u.hostname !== 'docs.google.com') {
      return { previewUrl: null, txtExportUrl: null };
    }
    const m = u.pathname.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
    if (!m) return { previewUrl: null, txtExportUrl: null };
    const docId = m[1];
    return {
      previewUrl: `https://docs.google.com/document/d/${docId}/preview`,
      txtExportUrl: `https://docs.google.com/document/d/${docId}/export?format=txt`,
    };
  } catch {
    return { previewUrl: null, txtExportUrl: null };
  }
}

export function sanitizeWhatsappNumber(raw: string): string {
  return (raw || '').replace(/[^0-9]/g, '');
}

// Local Reader Personal Tools (Favorites, Bookmarks, Continue Reading, Reading Diary)
const FAV_KEY = 'dp_favorites_v1';
const BOOKMARK_KEY = 'dp_bookmarks_v1';
const PROGRESS_KEY = 'dp_progress_v1';
const DIARY_KEY = 'dp_diary_v1';

export interface ReadingProgressItem {
  id: string;
  type: 'story' | 'pdf';
  title: string;
  progressLabel: string;
  page?: number;
  updatedAt: number;
}

export function loadIdSet(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function toggleIdInStorage(key: string, id: string): string[] {
  const list = loadIdSet(key);
  const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export const getFavorites = () => loadIdSet(FAV_KEY);
export const toggleFavoriteId = (id: string) => toggleIdInStorage(FAV_KEY, id);
export const getBookmarks = () => loadIdSet(BOOKMARK_KEY);
export const toggleBookmarkId = (id: string) => toggleIdInStorage(BOOKMARK_KEY, id);

export function getReadingProgress(): ReadingProgressItem[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as ReadingProgressItem[]) : [];
  } catch {
    return [];
  }
}

export function saveReadingProgress(item: ReadingProgressItem): ReadingProgressItem[] {
  const list = getReadingProgress().filter((p) => !(p.id === item.id && p.type === item.type));
  const next = [item, ...list].slice(0, 20);
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getReadingDiary(): ReadingDiaryEntry[] {
  try {
    const raw = localStorage.getItem(DIARY_KEY);
    return raw ? (JSON.parse(raw) as ReadingDiaryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveReadingDiary(entries: ReadingDiaryEntry[]) {
  try {
    localStorage.setItem(DIARY_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}
