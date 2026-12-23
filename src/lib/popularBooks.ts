import { Book } from '../types/dhushor';

/**
 * Single source of truth for resolving which books are marked "জনপ্রিয় বই" (Popular).
 *
 * Priority:
 * 1. If the admin has explicitly curated `popularBookIds` in site_settings/main
 *    (even an empty array if explicitly set via toggle — wait, we treat undefined
 *    as "not curated yet -> fall back to book.featured").
 * 2. Otherwise fall back to each book's native `featured` flag (from Firestore or
 *    Supabase `is_popular` / `popular`).
 */
export function isBookPopular(book: Book, popularBookIds?: string[]): boolean {
  if (Array.isArray(popularBookIds) && popularBookIds.length > 0) {
    return popularBookIds.includes(book.id);
  }
  return Boolean(book.featured);
}

export function getPopularBooks(books: Book[], popularBookIds?: string[]): Book[] {
  if (Array.isArray(popularBookIds) && popularBookIds.length > 0) {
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
  // Seed from currently effective popular books if admin hasn't saved a custom list yet
  const base =
    Array.isArray(currentPopularIds) && currentPopularIds.length > 0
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
