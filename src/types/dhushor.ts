export type LiteraryCategory =
  | 'গল্প'
  | 'অণুগল্প'
  | 'কবিতা'
  | 'ছড়া'
  | 'উপন্যাস'
  | 'ধারাবাহিক'
  | 'প্রবন্ধ'
  | 'নাটক'
  | 'ভ্রমণকাহিনি'
  | 'স্মৃতিকথা'
  | 'চিঠি';

export const LITERARY_CATEGORIES: LiteraryCategory[] = [
  'গল্প',
  'অণুগল্প',
  'কবিতা',
  'ছড়া',
  'উপন্যাস',
  'ধারাবাহিক',
  'প্রবন্ধ',
  'নাটক',
  'ভ্রমণকাহিনি',
  'স্মৃতিকথা',
  'চিঠি',
];

export type ReligionCategory =
  | 'ইসলাম'
  | 'সনাতন ধর্ম'
  | 'বৌদ্ধ ধর্ম'
  | 'খ্রিস্টান ধর্ম'
  | 'ইহুদি ধর্ম'
  | 'শিখ ধর্ম'
  | 'তুলনামূলক ধর্মতত্ত্ব';

export const RELIGION_CATEGORIES: ReligionCategory[] = [
  'ইসলাম',
  'সনাতন ধর্ম',
  'বৌদ্ধ ধর্ম',
  'খ্রিস্টান ধর্ম',
  'ইহুদি ধর্ম',
  'শিখ ধর্ম',
  'তুলনামূলক ধর্মতত্ত্ব',
];

export type ContentKind = 'story' | 'religion';

export interface SiteSettings {
  id?: string;
  authorName: string;
  authorTitle: string;
  authorBio: string;
  authorAvatarUrl: string;
  heroTitle: string;
  heroSubtitle: string;
  heroBannerUrl: string;
  verifiedAuthor: boolean;
  facebookUrl: string;
  youtubeUrl: string;
  email: string;
  whatsappNumber: string;
  dhakaDeliveryFee: number;
  outsideDhakaDeliveryFee: number;
  assetVersion: number;
  popularBookIds?: string[];
  showcaseBookIds?: string[];
  heroStoryIds?: string[];
  updatedAt?: number;
}

export interface Story {
  id: string;
  title: string;
  author: string;
  category: string;
  kind: ContentKind;
  religionName?: string;
  scriptureRef?: string;
  content: string;
  excerpt: string;
  coverUrl?: string;
  googleDocUrl?: string;
  featured: boolean;
  likes: number;
  createdAt: number;
  updatedAt?: number;
}

export interface Book {
  id: string;
  title: string;
  enTitle?: string;
  author: string;
  editorOrTranslator?: string;
  publisher?: string;
  category: string;
  subcategory?: string;
  bookType?: string;
  saleMode?: string;
  targetReaders?: string[];
  ageGroup?: string;
  language?: string;
  era?: string;
  series?: string;
  isIslamic?: boolean;
  description: string;
  summary?: string;
  highlights?: string[];
  tags?: string;
  coverUrl: string;
  coverPaletteIndex?: number;
  price: number;
  originalPrice?: number;
  pages?: number;
  edition?: string;
  publishYear?: string;
  isbn?: string;
  binding?: string;
  stock: boolean;
  featured: boolean;
  pdfId?: string;
  googleDocUrl?: string;
  createdAt: number;
}

export interface PdfItem {
  id: string;
  title: string;
  author: string;
  category: string;
  description: string;
  coverUrl?: string;
  accessType: 'free' | 'premium';
  fileUrl?: string;
  price?: number;
  pages?: number;
  fileSizeMb?: string;
  allowDownload: boolean;
  featured: boolean;
  createdAt: number;
}

export interface PdfSecret {
  id: string;
  pdfId: string;
  encryptedUrl: string;
  iv: string;
  updatedAt: number;
}

export interface PdfCode {
  id: string; // sha256 hex of code
  pdfId: string;
  pdfTitle?: string;
  label?: string;
  active: boolean;
  maxUses: number;
  usedCount: number;
  createdAt: number;
}

export interface PdfCodeLog {
  id: string;
  pdfId: string;
  codeHash: string;
  userUid: string;
  userEmail?: string;
  redeemedAt: number;
}

export interface Blog {
  id: string;
  title: string;
  sourceUrl: string;
  siteName: string;
  author: string;
  excerpt: string;
  content: string;
  coverUrl?: string;
  featured: boolean;
  createdAt: number;
}

export interface Quote {
  id: string;
  text: string;
  author: string;
  source?: string;
  featured: boolean;
  createdAt: number;
}

export interface Poster {
  id: string;
  title: string;
  caption?: string;
  imageUrl: string;
  featured: boolean;
  createdAt: number;
}

export interface VideoPlaylistEntry {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  author?: string;
}

export interface VideoItem {
  id: string;
  title: string;
  youtubeUrl: string;
  youtubeId: string;
  playlistId?: string;
  isPlaylist?: boolean;
  playlistItems?: VideoPlaylistEntry[];
  thumbnailUrl: string;
  channelName: string;
  category: string;
  featured: boolean;
  createdAt: number;
}

export interface RealityVideo {
  id: string;
  title: string;
  youtubeUrl: string;
  youtubeId: string;
  thumbnailUrl: string;
  category: string;
  description: string;
  duration?: string;
  featured: boolean;
  createdAt: number;
}

export interface CommentItem {
  id: string;
  targetType:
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
  targetId: string;
  userUid: string;
  userName: string;
  userPhoto?: string;
  text: string;
  createdAt: number;
}

export interface OrderCartItem {
  bookId: string;
  title: string;
  price: number;
  qty: number;
  format?: 'hardcover' | 'ebook';
  downloadUrl?: string;
}

export interface OrderItem {
  id: string;
  userUid: string;
  customerName: string;
  phone: string;
  address: string;
  zone: 'dhaka' | 'outside';
  deliveryFee: number;
  subtotal: number;
  total: number;
  items: OrderCartItem[];
  note?: string;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  createdAt: number;
}

export interface ReadingDiaryEntry {
  id: string;
  title: string;
  note: string;
  refId?: string;
  refType?: string;
  updatedAt: number;
}

export interface CoverAnalysis {
  theme: string;
  mood: string;
  motif: 'moon' | 'lamp' | 'waves' | 'mountain' | 'quill' | 'lotus' | 'geometric';
  characterSummary: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
  tagline: string;
}

export type ActiveSection =
  | 'home'
  | 'bookshelf'
  | 'library'
  | 'religions'
  | 'pdf'
  | 'shop'
  | 'videos'
  | 'reality'
  | 'blogs'
  | 'quotes'
  | 'account'
  | 'writer'
  | 'admin';
