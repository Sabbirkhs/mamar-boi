import { Book } from '../types/dhushor';
import { mapSupabaseTypeToBookType } from './bookMetadata';

// Existing MAMAR BOI public Supabase read-only REST config (publishable client key; override via VITE_SUPABASE_* env vars)
const SUPABASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) ||
  'https://jfofcnevprdoehxqjjth.supabase.co';
const SUPABASE_PUBLISHABLE_KEY =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY) ||
  'sb_publishable_p648PWrE3ZIU1q4OrV2veg_wORfGrX-';
const CACHE_KEY = 'mb_supabase_public_cache_v2';
const CACHE_TTL_MS = 10 * 60 * 1000;

export interface SupabaseBookRaw {
  id: string;
  title?: string;
  author?: string;
  author_name?: string;
  category?: string;
  subcategory?: string;
  type?: string;
  mode?: string;
  description?: string;
  cover_url?: string;
  cover_thumb?: string;
  price?: number;
  sale_price?: number;
  old_price?: number;
  page_count?: number;
  pages?: number;
  stock?: number | boolean;
  series?: string;
  muslim?: boolean;
  is_popular?: boolean;
  popular?: boolean;
  era?: string;
  created_at?: string;
  enTitle?: string;
  editorOrTranslator?: string;
  publisher?: string;
  targetReaders?: string[];
  ageGroup?: string;
  language?: string;
  edition?: string;
  publishYear?: string;
  isbn?: string;
  binding?: string;
  summary?: string;
  highlights?: string[];
  tags?: string;
  bookType?: string;
  saleMode?: string;
  coverPaletteIndex?: number | null;
}

export interface SupabaseAuthor {
  id: string;
  name: string;
  bio?: string;
  photo_url?: string;
  role?: string;
  verified?: boolean;
  link?: string;
  links?: string;
  sort?: number;
}

export interface SupabaseWriter {
  id: string;
  name: string;
  photo_url?: string;
  intro?: string;
  bio?: string;
  genres?: string;
  works_count?: number;
}

export interface SupabaseContrib {
  id: string;
  book_title?: string;
  book_cover?: string;
  badge?: string;
  author_name?: string;
  author_photo?: string;
  role?: string;
  bio?: string;
  notable?: string;
  book_link?: string;
}

export interface SupabaseAudioTrack {
  id: string;
  section?: string;
  title: string;
  description?: string;
  hashtags?: string;
  thumb_path?: string;
  file_path?: string;
  duration_sec?: number;
  published?: boolean;
}

export interface SupabaseCommunityPost {
  id: string;
  title?: string;
  body?: string;
  author_name?: string;
  category?: string;
  created_at?: string;
}

export interface SupabaseTestimonial {
  id: string;
  name?: string;
  quote?: string;
  text?: string;
  book_id?: string;
  book_title?: string;
  rating?: number;
  created_at?: string;
}

export interface SupabaseJointBook {
  id: string;
  title: string;
  en_title?: string;
  cover?: string;
  intro?: string;
  theme?: string;
  genre?: string;
  rules?: string;
  total_ch?: number;
  max_chars?: number;
  chapters?: Array<{ no?: number; name?: string; note?: string }>;
  deadline?: string;
  status?: string;
  public_read?: boolean;
  created_at?: string;
}

export interface SupabasePromo {
  id: string;
  book_id: string;
  badge?: string;
  headline?: string;
  blurb?: string;
  placement?: string;
  active?: boolean;
  sort?: number;
}

export interface SupabaseSiteSettings {
  bkash: string;
  nagad: string;
  rocket: string;
  whatsapp: string;
  deliveryDhaka: number;
  deliveryOutside: number;
  bannerUrl: string;
  videoTitle: string;
  videoUrl: string;
  icons: Record<string, string>;
}

export interface SupabaseFounderProfile {
  id?: string | number;
  name?: string;
  designation?: string;
  designation_en?: string;
  short_bio?: string;
  bio?: string;
  message?: string;
  vision?: string;
  mission?: string;
  education?: string;
  interests?: string;
  photo_url?: string;
  cover_url?: string;
  contact_url?: string;
  video_url?: string;
  published?: boolean;
}

export interface SupabaseFounderLink {
  id: string;
  label: string;
  url: string;
  sort?: number;
}

export interface SupabaseFounderPost {
  id: string;
  title: string;
  category?: string;
  body?: string;
  image_url?: string;
  status?: string;
  published_at?: string;
}

export interface SupabaseBestPost {
  id: string;
  title: string;
  category?: string;
  author_name?: string;
  body?: string;
  excerpt?: string;
  cover_url?: string;
  created_at?: string;
}

export interface SupabasePublicData {
  books: Book[];
  rawBooks: SupabaseBookRaw[];
  authors: SupabaseAuthor[];
  writers: SupabaseWriter[];
  contribs: SupabaseContrib[];
  audioTracks: SupabaseAudioTrack[];
  jointBooks: SupabaseJointBook[];
  blogPosts: SupabaseCommunityPost[];
  exchangePosts: SupabaseCommunityPost[];
  testimonials: SupabaseTestimonial[];
  promos: SupabasePromo[];
  founderProfile: SupabaseFounderProfile | null;
  founderLinks: SupabaseFounderLink[];
  founderPosts: SupabaseFounderPost[];
  bestPosts: SupabaseBestPost[];
  siteSettings: SupabaseSiteSettings;
  fetchedAt: number;
}

export const DEFAULT_SB_SETTINGS: SupabaseSiteSettings = {
  bkash: '',
  nagad: '',
  rocket: '',
  whatsapp: '',
  deliveryDhaka: 70,
  deliveryOutside: 90,
  bannerUrl: '',
  videoTitle: '',
  videoUrl: '',
  icons: {},
};

async function fetchRestTable<T>(table: string, query = ''): Promise<T[]> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query}`, {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    return [];
  }
}

export function getSupabaseAudioUrl(filePath?: string): string {
  if (!filePath) return '';
  if (/^https?:\/\//i.test(filePath)) return filePath;
  return `${SUPABASE_URL}/storage/v1/object/public/sounds/${filePath.replace(/^\/+/, '')}`;
}

export function getSupabaseAudioThumbUrl(thumbPath?: string): string {
  if (!thumbPath) return '';
  if (/^https?:\/\//i.test(thumbPath)) return thumbPath;
  return `${SUPABASE_URL}/storage/v1/object/public/sounds/${thumbPath.replace(/^\/+/, '')}`;
}

export function mapSupabaseBook(raw: SupabaseBookRaw): Book {
  const cover = raw.cover_thumb || raw.cover_url || '';
  const createdTs = raw.created_at ? new Date(raw.created_at).getTime() : Date.now();
  let cat = raw.category || 'সাহিত্য';
  if (raw.muslim) cat = 'ইসলামিক বই';
  else if (raw.type === 'mag') cat = 'ম্যাগাজিন';
  else if (raw.type === 'pdf' || raw.type === 'ebook') cat = 'ই-বুক / PDF';
  else if (raw.type === 'hard') cat = 'হার্ডকাভার';
  else if (raw.series) cat = `সিরিজ: ${raw.series}`;

  const effectivePrice =
    raw.mode === 'free'
      ? 0
      : raw.sale_price && Number(raw.sale_price) > 0
      ? Number(raw.sale_price)
      : Number(raw.price || 0);
  const origPrice =
    raw.sale_price && Number(raw.sale_price) > 0 && raw.price && Number(raw.price) > Number(raw.sale_price)
      ? Number(raw.price)
      : raw.old_price
      ? Number(raw.old_price)
      : undefined;

  return {
    id: `sb_${raw.id}`,
    title: String(raw.title || 'শিরোনামহীন বই'),
    enTitle: raw.enTitle ? String(raw.enTitle) : undefined,
    author: String(raw.author || raw.author_name || 'শাহ সাব্বির'),
    editorOrTranslator: raw.editorOrTranslator ? String(raw.editorOrTranslator) : undefined,
    publisher: raw.publisher ? String(raw.publisher) : undefined,
    category: cat,
    subcategory: raw.subcategory ? String(raw.subcategory) : undefined,
    bookType: raw.bookType || mapSupabaseTypeToBookType(raw.type),
    saleMode: raw.saleMode || (raw.mode === 'free' ? 'free' : raw.mode === 'preorder' ? 'preorder' : 'paid'),
    targetReaders: Array.isArray(raw.targetReaders)
      ? raw.targetReaders.map((x) => String(x)).filter(Boolean)
      : raw.muslim
      ? ['ইসলামিক ও মুসলিম পাঠক']
      : undefined,
    ageGroup: raw.ageGroup ? String(raw.ageGroup) : undefined,
    language: raw.language ? String(raw.language) : undefined,
    era: raw.era ? String(raw.era) : undefined,
    series: raw.series ? String(raw.series) : undefined,
    isIslamic: Boolean(raw.muslim),
    description: String(raw.description || ''),
    summary: raw.summary ? String(raw.summary) : undefined,
    highlights: Array.isArray(raw.highlights)
      ? raw.highlights.map((x) => String(x)).filter(Boolean)
      : undefined,
    tags: raw.tags ? String(raw.tags) : undefined,
    coverUrl: cover,
    coverPaletteIndex: typeof raw.coverPaletteIndex === 'number' ? raw.coverPaletteIndex : undefined,
    price: effectivePrice,
    originalPrice: origPrice,
    pages: raw.page_count ? Number(raw.page_count) : raw.pages ? Number(raw.pages) : undefined,
    edition: raw.edition ? String(raw.edition) : undefined,
    publishYear: raw.publishYear ? String(raw.publishYear) : undefined,
    isbn: raw.isbn ? String(raw.isbn) : undefined,
    binding: raw.binding ? String(raw.binding) : undefined,
    stock: raw.stock === false || raw.stock === 0 ? false : true,
    featured: Boolean(raw.is_popular || raw.popular),
    createdAt: Number.isFinite(createdTs) ? createdTs : Date.now(),
  };
}

function parseSiteSettings(rows: Array<{ key: string; value: string }>): SupabaseSiteSettings {
  const map: Record<string, string> = {};
  for (const r of rows) {
    if (r && r.key) map[r.key] = String(r.value ?? '');
  }
  let extRocket = '';
  try {
    if (map.bornika_settings_ext) {
      const ext = JSON.parse(map.bornika_settings_ext) as { rocket?: string };
      extRocket = String(ext.rocket || '');
    }
  } catch {
    // ignore
  }
  const icons: Record<string, string> = {};
  for (const [k, v] of Object.entries(map)) {
    if (k.startsWith('icon_') && /^https?:\/\//i.test(v)) {
      icons[k.slice(5)] = v;
    }
  }
  return {
    bkash: map.bkash || '',
    nagad: map.nagad || '',
    rocket: map.rocket || extRocket || '',
    whatsapp: map.whatsapp || '',
    deliveryDhaka: Number(map.delivery_dhaka) || 70,
    deliveryOutside: Number(map.delivery_outside) || 90,
    bannerUrl: map.banner_url || '',
    videoTitle: map.video_title || '',
    videoUrl: map.video_url || '',
    icons,
  };
}

export async function loadSupabasePublicData(forceRefresh = false): Promise<SupabasePublicData> {
  if (!forceRefresh) {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SupabasePublicData;
        if (parsed && parsed.siteSettings && Date.now() - parsed.fetchedAt < CACHE_TTL_MS) {
          return parsed;
        }
      }
    } catch {
      // ignore invalid cache
    }
  }

  const [
    rawBooks,
    authors,
    writers,
    contribs,
    audioTracks,
    jointBooks,
    blogPosts,
    exchangePosts,
    testimonials,
    promos,
    founderRows,
    founderLinks,
    founderPosts,
    bestPosts,
    settingsRows,
  ] = await Promise.all([
    fetchRestTable<SupabaseBookRaw>('books', '?select=*&order=created_at.desc&limit=120'),
    fetchRestTable<SupabaseAuthor>('authors', '?select=*&order=sort.asc&limit=60'),
    fetchRestTable<SupabaseWriter>('writers', '?select=*&order=sort.asc&limit=60'),
    fetchRestTable<SupabaseContrib>('author_contrib', '?select=*&order=sort.asc&limit=60'),
    fetchRestTable<SupabaseAudioTrack>('audio_tracks', '?select=*&order=created_at.desc&limit=60'),
    fetchRestTable<SupabaseJointBook>('joint_books', '?select=*&order=created_at.desc&limit=50'),
    fetchRestTable<SupabaseCommunityPost>('blog_posts', '?select=*&order=created_at.desc&limit=40'),
    fetchRestTable<SupabaseCommunityPost>('exchange_posts', '?select=*&order=created_at.desc&limit=40'),
    fetchRestTable<SupabaseTestimonial>('testimonials', '?select=*&order=created_at.desc&limit=24'),
    fetchRestTable<SupabasePromo>('promos', '?select=*&order=sort.asc&limit=20'),
    fetchRestTable<SupabaseFounderProfile>('founder_profile', '?select=*&limit=5'),
    fetchRestTable<SupabaseFounderLink>('founder_links', '?select=*&order=sort.asc&limit=30'),
    fetchRestTable<SupabaseFounderPost>('founder_posts', '?select=*&order=published_at.desc&limit=30'),
    fetchRestTable<SupabaseBestPost>('best_posts', '?select=*&order=created_at.desc&limit=30'),
    fetchRestTable<{ key: string; value: string }>('site_settings', '?select=key,value&limit=100'),
  ]);

  const payload: SupabasePublicData = {
    books: rawBooks.map(mapSupabaseBook),
    rawBooks,
    authors,
    writers,
    contribs,
    audioTracks: audioTracks.filter((a) => a.published !== false),
    jointBooks,
    blogPosts,
    exchangePosts,
    testimonials,
    promos: promos.filter((p) => p.active !== false),
    founderProfile: founderRows[0] || null,
    founderLinks,
    founderPosts: founderPosts.filter((p) => !p.status || p.status === 'published'),
    bestPosts,
    siteSettings: parseSiteSettings(settingsRows),
    fetchedAt: Date.now(),
  };

  try {
    if (rawBooks.length > 0 || authors.length > 0) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    }
  } catch {
    // ignore storage quota errors
  }

  return payload;
}

export function mergeBooks(firestoreBooks: Book[], supabaseBooks: Book[]): Book[] {
  const seen = new Set<string>();
  const out: Book[] = [];
  for (const b of firestoreBooks) {
    seen.add(b.title.trim().toLowerCase());
    out.push(b);
  }
  for (const b of supabaseBooks) {
    const key = b.title.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(b);
    }
  }
  return out;
}
