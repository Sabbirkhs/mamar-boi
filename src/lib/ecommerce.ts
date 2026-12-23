import { Book, PdfItem, Story } from '../types/dhushor';
import { sanitizeWhatsappNumber } from './defaults';
import { SupabaseBookRaw } from './supabase';

export function computeDiscountPercent(price: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= price || price <= 0) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export interface BookFormatOption {
  id: 'hardcover' | 'ebook';
  label: string;
  subtitle: string;
  price: number;
  available: boolean;
}

export function getBookFormatOptions(
  book: Book,
  rawBook: SupabaseBookRaw | undefined,
  hasPdf: boolean
): BookFormatOption[] {
  const isDigitalOnly =
    (rawBook?.type === 'pdf' || rawBook?.type === 'ebook') && book.price <= 0;
  const options: BookFormatOption[] = [];

  if (!isDigitalOnly) {
    options.push({
      id: 'hardcover',
      label: 'প্রিমিয়াম হার্ডকাভার / প্রিন্ট',
      subtitle: book.stock ? 'হোম ডেলিভারি ও ক্যাশ অন ডেলিভারি' : 'বর্তমানে স্টক শেষ',
      price: book.price,
      available: book.stock,
    });
  }

  if (hasPdf || rawBook?.type === 'pdf' || rawBook?.type === 'ebook' || book.googleDocUrl) {
    options.push({
      id: 'ebook',
      label: 'ডিজিটাল ই-বুক / অনলাইন পাঠ',
      subtitle: 'অ্যাপের ভেতরেই তাৎক্ষণিক পঠন',
      price: isDigitalOnly ? book.price : 0,
      available: true,
    });
  }

  if (options.length === 0) {
    options.push({
      id: 'hardcover',
      label: 'প্রকাশিত সংস্করণ',
      subtitle: book.stock ? 'সংগ্রহের জন্য প্রস্তুত' : 'স্টক শেষ',
      price: book.price,
      available: book.stock,
    });
  }
  return options;
}

export function findMatchingPdf(book: Book, pdfs: PdfItem[]): PdfItem | undefined {
  if (book.pdfId) {
    const byId = pdfs.find((p) => p.id === book.pdfId);
    if (byId) return byId;
  }
  const targetTitle = book.title.trim().toLowerCase();
  if (!targetTitle) return undefined;
  return (
    pdfs.find((p) => p.title.trim().toLowerCase() === targetTitle) ||
    pdfs.find((p) => {
      const pt = p.title.trim().toLowerCase();
      return pt.length >= 4 && (targetTitle.includes(pt) || pt.includes(targetTitle));
    })
  );
}

export function findRelatedStories(book: Book, stories: Story[]): Story[] {
  const authorLower = book.author.trim().toLowerCase();
  const titleLower = book.title.trim().toLowerCase();
  return stories
    .filter((s) => {
      const st = s.title.trim().toLowerCase();
      const sa = s.author.trim().toLowerCase();
      return (
        (titleLower && (st.includes(titleLower) || titleLower.includes(st))) ||
        (authorLower && sa.includes(authorLower))
      );
    })
    .slice(0, 4);
}

export function findRelatedBooks(book: Book, allBooks: Book[]): Book[] {
  const sameCategoryOrAuthor = allBooks.filter(
    (b) =>
      b.id !== book.id &&
      (b.category === book.category ||
        b.author.trim().toLowerCase() === book.author.trim().toLowerCase())
  );
  if (sameCategoryOrAuthor.length >= 4) return sameCategoryOrAuthor.slice(0, 4);
  const seen = new Set([book.id, ...sameCategoryOrAuthor.map((b) => b.id)]);
  const rest = allBooks.filter((b) => !seen.has(b.id));
  return [...sameCategoryOrAuthor, ...rest].slice(0, 4);
}

export function buildSingleBookWhatsappUrl(params: {
  whatsapp: string;
  bookTitle: string;
  unitPrice: number;
  qty: number;
  deliveryFee: number;
  zone: 'dhaka' | 'outside';
}): string {
  const wa = sanitizeWhatsappNumber(params.whatsapp);
  const sub = params.unitPrice * params.qty;
  const total = sub + params.deliveryFee;
  const lines = [
    'আসসালামু আলাইকুম, আমি মামার বই থেকে নিচের বইটি অর্ডার করতে চাই:',
    `বই: ${params.bookTitle}`,
    `পরিমাণ: ${params.qty} কপি`,
    `বইয়ের মূল্য: ৳${sub}`,
    `ডেলিভারি (${params.zone === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'}): ৳${params.deliveryFee}`,
    `সর্বমোট: ৳${total}`,
  ];
  return `https://wa.me/${wa}?text=${encodeURIComponent(lines.join('\n'))}`;
}
