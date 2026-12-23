import { Book, PdfItem, Story } from '../types/dhushor';
import { isSafeHttpUrl } from './defaults';

export interface AuthorLink {
  label: string;
  url: string;
}

export function parseAuthorLinks(link?: string | null, linksRaw?: string | null): AuthorLink[] {
  const out: AuthorLink[] = [];
  if (link && isSafeHttpUrl(link)) {
    out.push({ label: 'প্রোফাইল লিংক', url: link });
  }
  if (linksRaw) {
    try {
      const parsed = JSON.parse(linksRaw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && isSafeHttpUrl(item)) {
            out.push({ label: 'প্রোফাইল লিংক', url: item });
          } else if (item && typeof item === 'object' && isSafeHttpUrl(String(item.url || ''))) {
            out.push({
              label: String(item.label || item.name || 'লিংক'),
              url: String(item.url),
            });
          }
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (isSafeHttpUrl(String(v || ''))) {
            out.push({ label: k, url: String(v) });
          }
        }
      }
    } catch {
      linksRaw
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter((s) => isSafeHttpUrl(s))
        .forEach((u, i) =>
          out.push({ label: i === 0 ? 'প্রোফাইল লিংক' : `লিংক ${i + 1}`, url: u })
        );
    }
  }
  const seen = new Set<string>();
  return out.filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

function matchesAuthorField(field: string | undefined, targetAuthor: string): boolean {
  const target = targetAuthor.trim().toLowerCase();
  if (!target || !field) return false;
  const normalized = field.trim().toLowerCase();
  if (normalized === target || normalized.includes(target)) return true;
  const parts = normalized
    .split(/[,&/|—]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.some((p) => p === target || p.includes(target));
}

export function findBooksByAuthor(authorName: string, books: Book[]): Book[] {
  return books.filter((b) => matchesAuthorField(b.author, authorName));
}

export function findStoriesByAuthor(authorName: string, stories: Story[]): Story[] {
  return stories.filter((s) => matchesAuthorField(s.author, authorName));
}

export function findPdfsByAuthor(authorName: string, pdfs: PdfItem[]): PdfItem[] {
  return pdfs.filter((p) => matchesAuthorField(p.author, authorName));
}
