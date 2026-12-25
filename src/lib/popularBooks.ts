import { Book, SiteSettings } from '../types/dhushor';

/**
 * Authoritative helpers for:
 * 1. Curated "জনপ্রিয় বই" (Popular) list — respects explicit empty array []
 *    so removing the last popular tag never snaps back to legacy flags.
 * 2. Curated "নির্বাচিত সংস্করণ" (Homepage Hero 3D Showcase) list.
 * 3. Strict SiteSettings payload sanitizer so Firestore `hasOnly(...)`
 *    validation never rejects extra keys (like `id` added by `getCachedDoc`).
 */

export function isBookPopular(book: Book, popularBookIds?: string[]): boolean {
  if (Array.isArray(popularBookIds)) {
    return popularBookIds.includes(book.id);
  }
  return Boolean(book.featured);
}

export function getPopularBooks(books: Book[], popularBookIds?: string[]): Book[] {
  if (Array.isArray(popularBookIds)) {
    const order = new Map<string, number>();
    popularBookIds.forEach((id, idx) => order.set(id, idx));
    const picked = books.filter((b) => order.has(b.id));
    picked.sort((a, b) => (order.get(a.id) ?? 9999) - (order.get(b.id) ?? 9999));
    return picked;
  }
  return books.filter((b) => b.featured);
}

export function computeNextPopularIds(
  allBooks: Book[],
  currentPopularIds: string[] | undefined,
  targetBookId: string
): string[] {
  const base = Array.isArray(currentPopularIds)
    ? [...currentPopularIds]
    : allBooks.filter((b) => b.featured).map((b) => b.id);

  const idx = base.indexOf(targetBookId);
  if (idx >= 0) {
    base.splice(idx, 1);
  } else {
    base.unshift(targetBookId);
  }
  return Array.from(new Set(base)).slice(0, 100);
}

export function isBookInShowcase(book: Book, showcaseBookIds?: string[]): boolean {
  if (Array.isArray(showcaseBookIds)) {
    return showcaseBookIds.includes(book.id);
  }
  return false;
}

export function getShowcaseBooks(
  books: Book[],
  popularBookIds?: string[],
  showcaseBookIds?: string[],
  maxCount = 3
): Book[] {
  if (Array.isArray(showcaseBookIds)) {
    const order = new Map<string, number>();
    showcaseBookIds.forEach((id, idx) => order.set(id, idx));
    const picked = books.filter((b) => order.has(b.id));
    picked.sort((a, b) => (order.get(a.id) ?? 9999) - (order.get(b.id) ?? 9999));
    if (picked.length > 0) return picked.slice(0, maxCount);
  }
  const popular = getPopularBooks(books, popularBookIds);
  const pool = popular.length >= maxCount ? popular : books;
  return pool.slice(0, maxCount);
}

export function computeNextShowcaseIds(
  allBooks: Book[],
  currentPopularIds: string[] | undefined,
  currentShowcaseIds: string[] | undefined,
  targetBookId: string
): string[] {
  const base = Array.isArray(currentShowcaseIds)
    ? [...currentShowcaseIds]
    : getShowcaseBooks(allBooks, currentPopularIds, undefined, 3).map((b) => b.id);

  const idx = base.indexOf(targetBookId);
  if (idx >= 0) {
    base.splice(idx, 1);
  } else {
    base.unshift(targetBookId);
  }
  return Array.from(new Set(base)).slice(0, 20);
}

const ALLOWED_SETTINGS_KEYS: Array<keyof SiteSettings> = [
  'authorName',
  'authorTitle',
  'authorBio',
  'authorAvatarUrl',
  'heroTitle',
  'heroSubtitle',
  'heroBannerUrl',
  'verifiedAuthor',
  'facebookUrl',
  'youtubeUrl',
  'email',
  'whatsappNumber',
  'dhakaDeliveryFee',
  'outsideDhakaDeliveryFee',
  'assetVersion',
  'popularBookIds',
  'showcaseBookIds',
  'heroStoryIds',
  'updatedAt',
];

export function sanitizeSiteSettingsForFirestore(next: SiteSettings): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const key of ALLOWED_SETTINGS_KEYS) {
    const val = next[key];
    if (val === undefined || val === null) continue;
    if (key === 'popularBookIds' || key === 'showcaseBookIds' || key === 'heroStoryIds') {
      if (Array.isArray(val)) {
        clean[key] = val.filter((x): x is string => typeof x === 'string' && x.length > 0);
      }
      continue;
    }
    if (key === 'dhakaDeliveryFee' || key === 'outsideDhakaDeliveryFee' || key === 'assetVersion') {
      const n = Number(val);
      if (Number.isFinite(n)) clean[key] = n;
      continue;
    }
    clean[key] = val;
  }
  if (typeof clean.authorName !== 'string' || !clean.authorName.trim()) {
    clean.authorName = 'শাহ সাব্বির';
  }
  clean.assetVersion =
    typeof clean.assetVersion === 'number' && Number.isFinite(clean.assetVersion)
      ? clean.assetVersion
      : 1;
  clean.updatedAt = Date.now();
  return clean;
}
