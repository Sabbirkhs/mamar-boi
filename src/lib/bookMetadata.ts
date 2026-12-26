// Rokomari International Book Metadata Presets & Pure Helpers
import { Book } from '../types/dhushor';

export interface OptionItem {
  value: string;
  label: string;
  hint?: string;
}

export const BOOK_CATEGORIES: string[] = [
  'উপন্যাস',
  'ছোটগল্প',
  'কবিতা',
  'ইসলামিক ও ধর্মীয়',
  'প্রবন্ধ ও গবেষণা',
  'আত্মউন্নয়ন ও প্রেরণা',
  'ইতিহাস ও জীবনী',
  'শিশু-কিশোর সাহিত্য',
  'ভ্রমণকাহিনী',
  'বিজ্ঞান ও প্রযুক্তি',
  'অনুবাদ সাহিত্য',
  'তুলনামূলক ধর্মতত্ত্ব',
  'মুক্তিযুদ্ধ ও বাংলাদেশ',
  'দর্শন ও মনস্তত্ত্ব',
  'ব্যবসা ও ক্যারিয়ার',
  'একাডেমিক ও পাঠ্য',
  'ম্যাগাজিন ও সংকলন',
];

export const BOOK_FORMAT_OPTIONS: OptionItem[] = [
  { value: 'hardcover', label: 'হার্ডকাভার (প্রিন্ট)', hint: 'কুরিয়ারে হাতে পৌঁছাবে' },
  { value: 'paperback', label: 'পেপারব্যাক (প্রিন্ট)', hint: 'হালকা ও সাশ্রয়ী মুদ্রণ' },
  { value: 'ebook', label: 'ই-বুক / PDF', hint: 'ডিজিটাল তাৎক্ষণিক পাঠ' },
  { value: 'combo', label: 'হার্ডকাভার + ই-বুক কম্বো', hint: 'প্রিন্ট ও ডিজিটাল একসাথে' },
  { value: 'audio', label: 'অডিও বই', hint: 'শোনার উপযোগী সংস্করণ' },
  { value: 'magazine', label: 'ম্যাগাজিন / সংখ্যা', hint: 'সাময়িকী ও বিশেষ সংখ্যা' },
];

export const BOOK_SALE_MODE_OPTIONS: OptionItem[] = [
  { value: 'paid', label: 'বিক্রয়যোগ্য (পেইড)' },
  { value: 'free', label: 'সম্পূর্ণ ফ্রি বই' },
  { value: 'preorder', label: 'প্রি-অর্ডার' },
];

export const TARGET_READER_OPTIONS: string[] = [
  'সকল পাঠক',
  'ছাত্র-ছাত্রী ও শিক্ষার্থী',
  'শিশু-কিশোর',
  'তরুণ ও যুবসমাজ',
  'নারী পাঠক',
  'পরিবার ও অভিভাবক',
  'ইসলামিক ও মুসলিম পাঠক',
  'সকল ধর্মের পাঠক',
  'গবেষক ও শিক্ষাবিদ',
  'সাহিত্যপ্রেমী',
  'কর্মজীবী ও উদ্যোক্তা',
];

export const BOOK_AGE_GROUP_OPTIONS: string[] = [
  'সব বয়সের পাঠক',
  '৫–১২ বছর (শিশু)',
  '১৩–১৭ বছর (কিশোর)',
  '১৮–৩০ বছর (তরুণ)',
  '৩০+ বছর (প্রাপ্তবয়স্ক)',
];

export const BOOK_LANGUAGE_OPTIONS: string[] = [
  'বাংলা',
  'ইংরেজি',
  'আরবি',
  'বাংলা ও ইংরেজি',
  'উর্দু',
];

export const BOOK_BINDING_OPTIONS: string[] = [
  'হার্ডকভার (বোর্ড বাঁধাই)',
  'পেপারব্যাক (সফটকভার)',
  'সুইস / থ্রেড বাঁধাই',
  'ডিজিটাল ফাইল (PDF)',
];

export const BOOK_ERA_OPTIONS: string[] = [
  'সমকালীন',
  'আধুনিক',
  'মধ্যযুগ',
  'প্রাচীন',
  'চিরায়ত / ক্লাসিক',
];

export const BOOK_HIGHLIGHT_OPTIONS: string[] = [
  'নতুন সংস্করণ',
  'বেস্টসেলার',
  'লেখকের অটোগ্রাফসহ',
  'ফ্রি নমুনা পড়ার সুবিধা',
  'ক্যাশ অন ডেলিভারি',
  'সীমিত স্টক',
  'গবেষণাধর্মী রেফারেন্সসহ',
  'উপহারের জন্য আদর্শ',
];

export function getBookFormatLabel(bookType?: string): string {
  const found = BOOK_FORMAT_OPTIONS.find((o) => o.value === bookType);
  return found ? found.label : '';
}

export function getSaleModeLabel(saleMode?: string): string {
  const found = BOOK_SALE_MODE_OPTIONS.find((o) => o.value === saleMode);
  return found ? found.label : 'বিক্রয়যোগ্য (পেইড)';
}

export function computeBookDiscountPct(price: number, originalPrice?: number): number {
  const p = Number(price) || 0;
  const o = Number(originalPrice) || 0;
  if (o <= 0 || p < 0 || o <= p) return 0;
  return Math.round(((o - p) / o) * 100);
}

export function mapBookTypeToSupabaseType(bookType?: string): string {
  switch (bookType) {
    case 'ebook':
      return 'pdf';
    case 'magazine':
      return 'mag';
    case 'hardcover':
    case 'paperback':
    case 'combo':
    default:
      return 'hard';
  }
}

export function mapSupabaseTypeToBookType(rawType?: string): string {
  if (rawType === 'pdf' || rawType === 'ebook') return 'ebook';
  if (rawType === 'mag') return 'magazine';
  if (rawType === 'audio') return 'audio';
  return 'hardcover';
}

export function sanitizeStringList(list: unknown, maxLen: number): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const clean = String(item ?? '').trim().slice(0, 80);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

export interface BookEditorDraft {
  id?: string;
  title: string;
  enTitle: string;
  author: string;
  editorOrTranslator: string;
  publisher: string;
  category: string;
  subcategory: string;
  bookType: string;
  saleMode: string;
  targetReaders: string[];
  ageGroup: string;
  language: string;
  era: string;
  series: string;
  isIslamic: boolean;
  price: string;
  originalPrice: string;
  pages: string;
  edition: string;
  publishYear: string;
  isbn: string;
  binding: string;
  summary: string;
  description: string;
  highlights: string[];
  tags: string;
  coverUrl: string;
  coverPaletteIndex: number | null;
  pdfId: string;
  googleDocUrl: string;
  stock: boolean;
  featured: boolean;
}

export function createDraftFromBook(book?: Book | null, defaultAuthor = 'শাহ সাব্বির'): BookEditorDraft {
  if (!book) {
    return {
      title: '',
      enTitle: '',
      author: defaultAuthor,
      editorOrTranslator: '',
      publisher: 'মামার বই প্রকাশনা',
      category: 'উপন্যাস',
      subcategory: '',
      bookType: 'hardcover',
      saleMode: 'paid',
      targetReaders: ['সকল পাঠক'],
      ageGroup: 'সব বয়সের পাঠক',
      language: 'বাংলা',
      era: 'সমকালীন',
      series: '',
      isIslamic: false,
      price: '250',
      originalPrice: '320',
      pages: '160',
      edition: '১ম সংস্করণ',
      publishYear: String(new Date().getFullYear()),
      isbn: '',
      binding: 'হার্ডকভার (বোর্ড বাঁধাই)',
      summary: '',
      description: '',
      highlights: ['ক্যাশ অন ডেলিভারি'],
      tags: '',
      coverUrl: '',
      coverPaletteIndex: null,
      pdfId: '',
      googleDocUrl: '',
      stock: true,
      featured: true,
    };
  }

  return {
    id: book.id,
    title: book.title || '',
    enTitle: book.enTitle || '',
    author: book.author || defaultAuthor,
    editorOrTranslator: book.editorOrTranslator || '',
    publisher: book.publisher || 'মামার বই প্রকাশনা',
    category: book.category || 'উপন্যাস',
    subcategory: book.subcategory || '',
    bookType: book.bookType || 'hardcover',
    saleMode: book.saleMode || (book.price === 0 ? 'free' : 'paid'),
    targetReaders:
      book.targetReaders && book.targetReaders.length > 0
        ? [...book.targetReaders]
        : book.isIslamic
        ? ['ইসলামিক ও মুসলিম পাঠক']
        : ['সকল পাঠক'],
    ageGroup: book.ageGroup || 'সব বয়সের পাঠক',
    language: book.language || 'বাংলা',
    era: book.era || 'সমকালীন',
    series: book.series || '',
    isIslamic: Boolean(book.isIslamic || book.category?.includes('ইসলাম')),
    price: String(book.price ?? 0),
    originalPrice: String(book.originalPrice ?? 0),
    pages: String(book.pages ?? 0),
    edition: book.edition || '১ম সংস্করণ',
    publishYear: book.publishYear || String(new Date().getFullYear()),
    isbn: book.isbn || '',
    binding: book.binding || (book.bookType === 'ebook' ? 'ডিজিটাল ফাইল (PDF)' : 'হার্ডকভার (বোর্ড বাঁধাই)'),
    summary: book.summary || '',
    description: book.description || '',
    highlights: book.highlights ? [...book.highlights] : [],
    tags: book.tags || '',
    coverUrl: book.coverUrl || '',
    coverPaletteIndex:
      typeof book.coverPaletteIndex === 'number' ? book.coverPaletteIndex : null,
    pdfId: book.pdfId || '',
    googleDocUrl: book.googleDocUrl || '',
    stock: book.stock !== false,
    featured: Boolean(book.featured),
  };
}

export function buildFirestoreBookPayload(
  draft: BookEditorDraft,
  coverUrl: string
): Record<string, unknown> {
  const effectivePrice = draft.saleMode === 'free' ? 0 : Math.max(0, Number(draft.price) || 0);
  const origPrice = Math.max(0, Number(draft.originalPrice) || 0);
  const payload: Record<string, unknown> = {
    title: draft.title.trim().slice(0, 240),
    enTitle: draft.enTitle.trim().slice(0, 240),
    author: (draft.author.trim() || 'শাহ সাব্বির').slice(0, 120),
    editorOrTranslator: draft.editorOrTranslator.trim().slice(0, 120),
    publisher: (draft.publisher.trim() || 'মামার বই প্রকাশনা').slice(0, 120),
    category: (draft.category.trim() || 'উপন্যাস').slice(0, 64),
    subcategory: draft.subcategory.trim().slice(0, 100),
    bookType: draft.bookType || 'hardcover',
    saleMode: draft.saleMode || (effectivePrice === 0 ? 'free' : 'paid'),
    targetReaders: sanitizeStringList(draft.targetReaders, 16),
    ageGroup: draft.ageGroup.trim().slice(0, 64),
    language: (draft.language.trim() || 'বাংলা').slice(0, 40),
    era: draft.era.trim().slice(0, 64),
    series: draft.series.trim().slice(0, 120),
    isIslamic: Boolean(draft.isIslamic),
    description: draft.description.trim().slice(0, 5000),
    summary: draft.summary.trim().slice(0, 600),
    highlights: sanitizeStringList(draft.highlights, 12),
    tags: draft.tags.trim().slice(0, 500),
    coverUrl: coverUrl.trim().slice(0, 500000),
    price: effectivePrice,
    originalPrice: origPrice,
    pages: Math.max(0, Number(draft.pages) || 0),
    edition: draft.edition.trim().slice(0, 64),
    publishYear: draft.publishYear.trim().slice(0, 16),
    isbn: draft.isbn.trim().slice(0, 40),
    binding: draft.binding.trim().slice(0, 64),
    stock: Boolean(draft.stock),
    featured: Boolean(draft.featured),
    pdfId: draft.pdfId.trim().slice(0, 128),
    googleDocUrl: draft.googleDocUrl.trim().slice(0, 2048),
  };
  if (typeof draft.coverPaletteIndex === 'number' && draft.coverPaletteIndex >= 0) {
    payload.coverPaletteIndex = Math.floor(draft.coverPaletteIndex) % 8;
  }
  return payload;
}

export function buildSupabaseBookPatch(
  draft: BookEditorDraft,
  coverUrl: string
): Record<string, unknown> {
  const effectivePrice = draft.saleMode === 'free' ? 0 : Math.max(0, Number(draft.price) || 0);
  const origPrice = Math.max(0, Number(draft.originalPrice) || 0);
  return {
    title: draft.title.trim(),
    author: draft.author.trim() || 'শাহ সাব্বির',
    author_name: draft.author.trim() || 'শাহ সাব্বির',
    category: draft.category.trim() || 'উপন্যাস',
    subcategory: draft.subcategory.trim(),
    type: mapBookTypeToSupabaseType(draft.bookType),
    mode: draft.saleMode || (effectivePrice <= 0 ? 'free' : 'paid'),
    series: draft.series.trim(),
    era: draft.era.trim(),
    muslim: Boolean(draft.isIslamic),
    description: draft.description.trim(),
    cover_url: coverUrl.trim(),
    cover_thumb: coverUrl.trim(),
    price: origPrice > effectivePrice ? origPrice : effectivePrice,
    sale_price: origPrice > effectivePrice ? effectivePrice : 0,
    page_count: Math.max(0, Number(draft.pages) || 0),
    stock: draft.stock ? 10 : 0,
    is_popular: Boolean(draft.featured),
    // Extra Rokomari fields preserved inside Firestore admin_overrides for seamless round-trip
    enTitle: draft.enTitle.trim(),
    editorOrTranslator: draft.editorOrTranslator.trim(),
    publisher: draft.publisher.trim(),
    targetReaders: sanitizeStringList(draft.targetReaders, 16),
    ageGroup: draft.ageGroup.trim(),
    language: draft.language.trim(),
    edition: draft.edition.trim(),
    publishYear: draft.publishYear.trim(),
    isbn: draft.isbn.trim(),
    binding: draft.binding.trim(),
    summary: draft.summary.trim(),
    highlights: sanitizeStringList(draft.highlights, 12),
    tags: draft.tags.trim(),
    bookType: draft.bookType,
    saleMode: draft.saleMode,
    coverPaletteIndex: draft.coverPaletteIndex,
  };
}
