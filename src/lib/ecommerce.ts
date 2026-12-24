import { Book, OrderCartItem, OrderItem, PdfItem, Story } from '../types/dhushor';
import { parseGoogleDocLinks, sanitizeWhatsappNumber } from './defaults';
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

export type BookCtaMode = 'owned' | 'free' | 'paid_ebook' | 'hardcover';

export function isEbookCatalogBook(book: Book, rawBook?: SupabaseBookRaw): boolean {
  const typeLower = String(rawBook?.type || '').toLowerCase();
  if (typeLower === 'pdf' || typeLower === 'ebook') return true;
  if (typeLower === 'hard') return false;
  const catLower = String(book.category || '').toLowerCase();
  if (catLower.includes('হার্ডকাভার') || catLower.includes('hardcover')) return false;
  return catLower.includes('ই-বুক') || catLower.includes('pdf') || catLower.includes('ebook');
}

export function getBookFormatOptions(
  book: Book,
  rawBook: SupabaseBookRaw | undefined,
  hasPdf: boolean
): BookFormatOption[] {
  const isDigitalOnly = isEbookCatalogBook(book, rawBook);
  const options: BookFormatOption[] = [];

  if (!isDigitalOnly) {
    options.push({
      id: 'hardcover',
      label: 'প্রিমিয়াম হার্ডকাভার / প্রিন্ট',
      subtitle: book.stock ? 'ক্যাশ অন ডেলিভারি ও হোম ডেলিভারি' : 'বর্তমানে স্টক শেষ',
      price: book.price,
      available: book.stock,
    });
  }

  if (isDigitalOnly || hasPdf || Boolean(book.googleDocUrl)) {
    options.push({
      id: 'ebook',
      label:
        isDigitalOnly && book.price > 0
          ? 'ডিজিটাল ই-বুক (অনলাইন ও ডাউনলোড)'
          : 'ফ্রি ই-বুক / অনলাইন পাঠ ও ডাউনলোড',
      subtitle:
        isDigitalOnly && book.price > 0
          ? 'কনফার্ম হলেই প্রোফাইলে ডাউনলোড আনলক হবে'
          : 'সরাসরি পড়ুন ও ডাউনলোড করুন',
      price: isDigitalOnly ? book.price : 0,
      available: true,
    });
  }

  if (options.length === 0) {
    options.push({
      id: 'hardcover',
      label: 'প্রকাশিত সংস্করণ',
      subtitle: book.stock ? 'ক্যাশ অন ডেলিভারি ও হোম ডেলিভারি' : 'স্টক শেষ',
      price: book.price,
      available: book.stock,
    });
  }
  return options;
}

export function classifyBookCta(params: {
  book: Book;
  rawBook?: SupabaseBookRaw;
  selectedFormat: 'hardcover' | 'ebook';
  formatPrice: number;
  isOwnedEbook?: boolean;
}): BookCtaMode {
  const { book, rawBook, selectedFormat, formatPrice, isOwnedEbook } = params;
  if (selectedFormat === 'ebook' && isOwnedEbook) return 'owned';
  const isDigitalOnly = isEbookCatalogBook(book, rawBook);
  if (selectedFormat === 'ebook') {
    if (formatPrice <= 0 || (!isDigitalOnly && book.price <= 0)) return 'free';
    if (isDigitalOnly && book.price > 0) return 'paid_ebook';
    return 'free';
  }
  if (book.price <= 0) return 'free';
  return 'hardcover';
}

export function resolveBookDownloadUrl(
  book: Book,
  matchingPdf?: PdfItem | null,
  overrideUrl?: string
): string {
  if (overrideUrl && /^https?:\/\//i.test(overrideUrl)) return overrideUrl;
  if (matchingPdf?.fileUrl && (matchingPdf.fileUrl.startsWith('/') || /^https?:\/\//i.test(matchingPdf.fileUrl))) {
    return matchingPdf.fileUrl;
  }
  if (book.googleDocUrl) {
    const parsed = parseGoogleDocLinks(book.googleDocUrl);
    if (parsed.txtExportUrl) return parsed.txtExportUrl;
  }
  return '';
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

export function isDigitalCartItem(
  item: OrderCartItem,
  books: Book[] = [],
  rawBooks: SupabaseBookRaw[] = []
): boolean {
  if (item.format === 'ebook') return true;
  if (item.format === 'hardcover') return false;
  const book = books.find((b) => b.id === item.bookId);
  if (!book) return false;
  const raw = book.id.startsWith('sb_')
    ? rawBooks.find((r) => `sb_${r.id}` === book.id)
    : undefined;
  return isEbookCatalogBook(book, raw);
}

export interface UnlockedEbookItem {
  key: string;
  orderId: string;
  bookId: string;
  title: string;
  coverUrl?: string;
  author?: string;
  downloadUrl: string;
  book?: Book;
  pdf?: PdfItem;
  createdAt: number;
}

export function extractUnlockedEbookItems(
  orders: OrderItem[],
  books: Book[],
  rawBooks: SupabaseBookRaw[] = [],
  pdfs: PdfItem[] = []
): UnlockedEbookItem[] {
  const seen = new Set<string>();
  const out: UnlockedEbookItem[] = [];
  for (const ord of orders) {
    if (ord.status !== 'confirmed' && ord.status !== 'delivered') continue;
    for (const item of ord.items || []) {
      if (!isDigitalCartItem(item, books, rawBooks)) continue;
      const dedupeKey = item.bookId || item.title.trim().toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      const book = books.find(
        (b) => b.id === item.bookId || b.title.trim().toLowerCase() === item.title.trim().toLowerCase()
      );
      const pdf = book ? findMatchingPdf(book, pdfs) : pdfs.find((p) => p.title.trim().toLowerCase() === item.title.trim().toLowerCase());
      const downloadUrl = resolveBookDownloadUrl(
        book || ({ id: item.bookId, title: item.title, author: '', category: '', description: '', coverUrl: '', price: item.price, stock: true, featured: false, createdAt: 0 } as Book),
        pdf,
        item.downloadUrl
      );
      out.push({
        key: `${ord.id}_${dedupeKey}`,
        orderId: ord.id,
        bookId: item.bookId,
        title: item.title,
        coverUrl: book?.coverUrl || pdf?.coverUrl,
        author: book?.author || pdf?.author,
        downloadUrl,
        book,
        pdf,
        createdAt: ord.createdAt,
      });
    }
  }
  return out;
}

export function hasConfirmedEbookAccess(
  orders: OrderItem[],
  bookId: string,
  books: Book[] = [],
  rawBooks: SupabaseBookRaw[] = []
): boolean {
  return orders.some((ord) => {
    if (ord.status !== 'confirmed' && ord.status !== 'delivered') return false;
    return (ord.items || []).some(
      (item) => item.bookId === bookId && isDigitalCartItem(item, books, rawBooks)
    );
  });
}

export function isBookIslamic(book: Book, rawBook?: SupabaseBookRaw): boolean {
  if (rawBook?.muslim) return true;
  const hay = `${book.category || ''} ${book.title || ''} ${rawBook?.subcategory || ''}`.toLowerCase();
  return (
    hay.includes('ইসলাম') ||
    hay.includes('মুসলিম') ||
    hay.includes('কুরআন') ||
    hay.includes('হাদিস') ||
    hay.includes('সীরাত') ||
    hay.includes('islamic') ||
    hay.includes('muslim')
  );
}

export function mapRawBooksToPdfItems(
  rawBooks: SupabaseBookRaw[],
  existingPdfs: PdfItem[]
): PdfItem[] {
  const seenTitles = new Set(existingPdfs.map((p) => p.title.trim().toLowerCase()));
  const extra: PdfItem[] = [];
  for (const raw of rawBooks) {
    const t = String(raw.type || '').toLowerCase();
    if (t !== 'pdf' && t !== 'ebook') continue;
    const title = String(raw.title || '').trim();
    if (!title || seenTitles.has(title.toLowerCase())) continue;
    seenTitles.add(title.toLowerCase());
    const price =
      raw.mode === 'free'
        ? 0
        : raw.sale_price && Number(raw.sale_price) > 0
        ? Number(raw.sale_price)
        : Number(raw.price || 0);
    const createdTs = raw.created_at ? new Date(raw.created_at).getTime() : Date.now();
    extra.push({
      id: `sb_pdf_${raw.id}`,
      title,
      author: String(raw.author || raw.author_name || 'শাহ সাব্বির'),
      category: raw.category || (raw.muslim ? 'ইসলামিক বই' : 'ই-বুক / PDF'),
      description: String(raw.description || ''),
      coverUrl: raw.cover_thumb || raw.cover_url || '',
      accessType: price > 0 ? 'premium' : 'free',
      price,
      pages: raw.page_count ? Number(raw.page_count) : raw.pages ? Number(raw.pages) : undefined,
      allowDownload: price <= 0,
      featured: Boolean(raw.is_popular || raw.popular),
      createdAt: Number.isFinite(createdTs) ? createdTs : Date.now(),
    });
  }
  return [...existingPdfs, ...extra];
}

export function buildSingleBookWhatsappUrl(params: {
  whatsapp: string;
  bookTitle: string;
  unitPrice: number;
  qty: number;
  deliveryFee: number;
  zone: 'dhaka' | 'outside';
  format?: 'hardcover' | 'ebook';
}): string {
  const wa = sanitizeWhatsappNumber(params.whatsapp);
  const sub = params.unitPrice * params.qty;
  const isEbook = params.format === 'ebook';
  const total = isEbook ? sub : sub + params.deliveryFee;
  const lines = [
    isEbook
      ? 'আসসালামু আলাইকুম, আমি মামার বই থেকে নিচের ই-বুকটি কিনতে চাই:'
      : 'আসসালামু আলাইকুম, আমি মামার বই থেকে নিচের হার্ডকভার বইটি অর্ডার করতে চাই (ক্যাশ অন ডেলিভারি):',
    `বই: ${params.bookTitle}`,
    isEbook ? 'সংস্করণ: ডিজিটাল ই-বুক (অনলাইন ও ডাউনলোড)' : `পরিমাণ: ${params.qty} কপি`,
    `মূল্য: ৳${sub}`,
    ...(isEbook
      ? ['ডেলিভারি চার্জ: নেই (ডিজিটাল)']
      : [`ডেলিভারি (${params.zone === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'}): ৳${params.deliveryFee}`]),
    `সর্বমোট: ৳${total}`,
  ];
  return `https://wa.me/${wa}?text=${encodeURIComponent(lines.join('\n'))}`;
}
