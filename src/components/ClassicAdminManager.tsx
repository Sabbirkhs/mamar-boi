import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Feather,
  FileText,
  Film,
  Flame,
  Globe,
  Headphones,
  Image as ImageIcon,
  Landmark,
  Languages,
  Layers,
  Megaphone,
  MessageSquareQuote,
  Music2,
  Newspaper,
  Package,
  Pencil,
  PenTool,
  Plus,
  ReceiptText,
  RefreshCw,
  Repeat2,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  Wallet,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Book, SiteSettings, Story } from '../types/dhushor';
import { db } from '../lib/firebase';
import { invalidateCache } from '../lib/cache';
import { isBookInShowcase, isBookPopular } from '../lib/popularBooks';
import {
  BOOK_COVER_PALETTES,
  generateClassicBookCoverUrl,
  isCoverFieldKey,
  isImageFieldKey,
  resolveBookCover,
} from '../lib/autoCover';
import {
  buildFirestoreBookPayload,
  buildSupabaseBookPatch,
} from '../lib/bookMetadata';
import { uploadImageAsset } from '../lib/mediaUpload';
import { isSafeHttpUrl } from '../lib/defaults';
import { BookEditorPage, BookEditorSavePayload } from './BookEditorPage';
import {
  getSupabaseAudioThumbUrl,
  getSupabaseAudioUrl,
  mapSupabaseBook,
  SupabaseAudioTrack,
  SupabaseAuthor,
  SupabaseBookRaw,
  SupabaseCommunityPost,
  SupabaseContrib,
  SupabaseFounderLink,
  SupabaseFounderProfile,
  SupabaseJointBook,
  SupabasePromo,
  SupabaseSiteSettings,
  SupabaseTestimonial,
  SupabaseWriter,
} from '../lib/supabase';
import {
  createSupabaseOrOverrideItem,
  deleteEntityItem,
  OverrideEntity,
  saveEntityEdit,
} from '../lib/adminOverrides';
import { Icon3D, Icon3DTone, VerifiedAuthor, VerifiedTick } from './Icon3D';
import { FounderLinksManager } from './FounderLinksManager';
import {
  AUTHOR_APP_STATUS_LABEL,
  AuthorApplicationRecord,
  loadAllAuthorApplicationsAdmin,
  loadAllWriterSubmissionsAdmin,
  publishSubmissionToLibraryAdmin,
  updateAuthorApplicationStatusAdmin,
  updateWriterSubmissionStatusAdmin,
  WRITER_SUBMISSION_STATUS_LABEL,
  WRITER_SUBMISSION_TARGET_LABEL,
  WriterSubmissionRecord,
} from '../lib/writerStudio';

type ClassicAdminTab =
  | 'dash'
  | 'popular'
  | 'prod'
  | 'ord'
  | 'authapps'
  | 'blog'
  | 'wr'
  | 'anc'
  | 'xchg'
  | 'lng'
  | 'promo'
  | 'vid'
  | 'dls'
  | 'bookqueue'
  | 'notif'
  | 'payouts'
  | 'auth'
  | 'subs'
  | 'ai'
  | 'cp'
  | 'tm'
  | 'trend'
  | 'pg'
  | 'icons'
  | 'contrib'
  | 'audio'
  | 'best'
  | 'kafela'
  | 'sounds'
  | 'dpost'
  | 'joint'
  | 'set';

interface AdminRecord {
  id: string;
  tab: string;
  title: string;
  subtitle?: string;
  body?: string;
  url?: string;
  status?: string;
  amount?: number;
  createdAt: number;
  updatedAt?: number;
}

interface AuthorModalProfile {
  name: string;
  photoUrl?: string;
  role?: string;
  bio?: string;
  notable?: string;
  links: Array<{ label: string; url: string }>;
  badge?: string;
}

interface ClassicTabDef {
  id: ClassicAdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: Icon3DTone;
  hasStatus?: boolean;
  titlePlaceholder?: string;
  subtitlePlaceholder?: string;
  bodyPlaceholder?: string;
  urlPlaceholder?: string;
  amountPlaceholder?: string;
}

const ALL_32_TABS: ClassicTabDef[] = [
  { id: 'dash', label: 'ড্যাশবোর্ড', icon: BarChart3, tone: 'navy' },
  { id: 'popular', label: 'জনপ্রিয় বই নির্ধারণ', icon: Flame, tone: 'amber' },
  { id: 'prod', label: 'প্রোডাক্ট / বই', icon: Package, tone: 'gold', titlePlaceholder: 'বইয়ের নাম *', subtitlePlaceholder: 'লেখক ও ধরন', amountPlaceholder: 'দাম (৳)', urlPlaceholder: 'কভার ছবির লিংক' },
  { id: 'ord', label: 'অর্ডার', icon: ReceiptText, tone: 'emerald', hasStatus: true, titlePlaceholder: 'অর্ডার / গ্রাহকের নাম *', subtitlePlaceholder: 'বইয়ের নাম ও ফোন', amountPlaceholder: 'মোট টাকা (৳)', bodyPlaceholder: 'ঠিকানা ও পেমেন্ট নোট' },
  { id: 'authapps', label: 'লেখকের আবেদন', icon: UserCheck, tone: 'sky', hasStatus: true, titlePlaceholder: 'আবেদনকারীর নাম *', subtitlePlaceholder: 'বিভাগ / ধরন', bodyPlaceholder: 'সংক্ষিপ্ত পরিচিতি' },
  { id: 'blog', label: 'ব্লগ মডারেশন', icon: FileText, tone: 'indigo', hasStatus: true, titlePlaceholder: 'ব্লগের শিরোনাম *', subtitlePlaceholder: 'লেখকের নাম', bodyPlaceholder: 'ব্লগের মূল লেখা' },
  { id: 'wr', label: 'নবীন লেখক', icon: Sprout, tone: 'emerald', hasStatus: true, titlePlaceholder: 'নবীন লেখকের নাম *', subtitlePlaceholder: 'সাহিত্য ধারা', urlPlaceholder: 'ছবির URL', bodyPlaceholder: 'সংক্ষিপ্ত পরিচিতি' },
  { id: 'anc', label: 'প্রাচীন লাইব্রেরি', icon: Landmark, tone: 'olive', titlePlaceholder: 'বই/গ্রন্থের নাম *', subtitlePlaceholder: 'লেখক ও সময়কাল', urlPlaceholder: 'পড়ার/কভার লিংক', bodyPlaceholder: 'সংক্ষিপ্ত বিবরণ' },
  { id: 'xchg', label: 'বিনিময়', icon: Repeat2, tone: 'teal', hasStatus: true, titlePlaceholder: 'বইয়ের নাম *', subtitlePlaceholder: 'পোস্টকারীর নাম ও এলাকা', bodyPlaceholder: 'বিনিময়ের শর্তাবলী' },
  { id: 'lng', label: 'ভাষা ও অনুবাদ', icon: Languages, tone: 'sky', titlePlaceholder: 'ভাষার নাম বা কী *', subtitlePlaceholder: 'কোড (যেমন bn, en)', bodyPlaceholder: 'অনুবাদ টেক্সট' },
  { id: 'promo', label: 'প্রমোশন', icon: Megaphone, tone: 'rose', hasStatus: true, titlePlaceholder: 'প্রমোশন শিরোনাম *', subtitlePlaceholder: 'ব্যাজ টেক্সট (নতুন/ছাড়)', urlPlaceholder: 'টার্গেট লিংক', bodyPlaceholder: 'বিস্তারিত অফার' },
  { id: 'vid', label: 'ভিডিও', icon: Film, tone: 'crimson', titlePlaceholder: 'ভিডিও শিরোনাম *', subtitlePlaceholder: 'ক্যাটাগরি', urlPlaceholder: 'YouTube / ভিডিও URL *' },
  { id: 'dls', label: 'ডাউনলোড', icon: Download, tone: 'teal', titlePlaceholder: 'ফাইল / বইয়ের নাম *', subtitlePlaceholder: 'পাঠকের তথ্য', amountPlaceholder: 'ডাউনলোড সংখ্যা' },
  { id: 'bookqueue', label: 'বই ও পর্ব অনুমোদন', icon: BookOpen, tone: 'indigo', hasStatus: true, titlePlaceholder: 'বই/পর্বের শিরোনাম *', subtitlePlaceholder: 'লেখকের নাম', bodyPlaceholder: 'পর্বের অংশবিশেষ' },
  { id: 'notif', label: 'নোটিফিকেশন', icon: Bell, tone: 'amber', titlePlaceholder: 'নোটিফিকেশন শিরোনাম *', subtitlePlaceholder: 'প্রাপক (সকল পাঠক)', bodyPlaceholder: 'বিস্তারিত বার্তা *' },
  { id: 'payouts', label: 'পেআউট', icon: Wallet, tone: 'emerald', hasStatus: true, titlePlaceholder: 'লেখকের নাম ও মাধ্যম *', subtitlePlaceholder: 'বিকাশ/নগদ নম্বর', amountPlaceholder: 'পরিমাণ (৳)', bodyPlaceholder: 'মন্তব্য' },
  { id: 'auth', label: 'লেখক', icon: Users, tone: 'sky', hasStatus: true, titlePlaceholder: 'লেখকের নাম *', subtitlePlaceholder: 'পরিচয় / উপাধি', urlPlaceholder: 'ছবি / প্রোফাইল লিংক', bodyPlaceholder: 'বিস্তারিত পরিচিতি' },
  { id: 'subs', label: 'লেখা', icon: PenTool, tone: 'gold', hasStatus: true, titlePlaceholder: 'লেখার শিরোনাম *', subtitlePlaceholder: 'লেখকের নাম ও বিভাগ', bodyPlaceholder: 'মূল লেখা' },
  { id: 'ai', label: 'আসল না নকল', icon: ShieldCheck, tone: 'indigo' },
  { id: 'cp', label: 'কুপন', icon: Tag, tone: 'rose', hasStatus: true, titlePlaceholder: 'কুপন কোড (যেমন MAMAR10) *', subtitlePlaceholder: 'শর্ত বা মেয়াদ', amountPlaceholder: 'ছাড়ের পরিমাণ (৳ বা %)' },
  { id: 'tm', label: 'সংগৃহীত রিভিউ', icon: MessageSquareQuote, tone: 'plum', hasStatus: true, titlePlaceholder: 'পাঠকের নাম *', subtitlePlaceholder: 'বইয়ের নাম', amountPlaceholder: 'রেটিং (1-5)', bodyPlaceholder: 'পাঠকের মতামত *' },
  { id: 'trend', label: 'বিশ্ব ট্রেন্ড', icon: TrendingUp, tone: 'amber', titlePlaceholder: 'ট্রেন্ড শিরোনাম *', subtitlePlaceholder: 'উৎস / দেশ', bodyPlaceholder: 'বিবরণ' },
  { id: 'pg', label: 'পেজ', icon: FileText, tone: 'slate', titlePlaceholder: 'পেজের শিরোনাম *', subtitlePlaceholder: 'স্লাগ (যেমন about)', bodyPlaceholder: 'পেজের কনটেন্ট' },
  { id: 'icons', label: 'আইকন', icon: ImageIcon, tone: 'plum', titlePlaceholder: 'আইকনের নাম/কী *', urlPlaceholder: '৩ডি ছবির URL *' },
  { id: 'contrib', label: 'লেখকদের অবদান', icon: Award, tone: 'gold', titlePlaceholder: 'বই / অবদানের শিরোনাম *', subtitlePlaceholder: 'লেখকের নাম ও ব্যাজ', bodyPlaceholder: 'সংক্ষিপ্ত বিবরণ' },
  { id: 'audio', label: 'অডিও বই', icon: Headphones, tone: 'teal', hasStatus: true, titlePlaceholder: 'অডিও বইয়ের শিরোনাম *', subtitlePlaceholder: 'লেখক / কণ্ঠ', urlPlaceholder: 'অডিও URL *', bodyPlaceholder: 'বিবরণ' },
  { id: 'best', label: 'সেরা লেখা', icon: Newspaper, tone: 'navy', hasStatus: true, titlePlaceholder: 'সেরা লেখার শিরোনাম *', subtitlePlaceholder: 'লেখকের নাম', urlPlaceholder: 'লিংক (ঐচ্ছিক)', bodyPlaceholder: 'সংক্ষিপ্ত অংশ' },
  { id: 'kafela', label: 'ইলাল্লাহ কাফেলা', icon: Landmark, tone: 'olive', hasStatus: true, titlePlaceholder: 'সদস্য / কার্যক্রমের নাম *', subtitlePlaceholder: 'এলাকা / দায়িত্ব', bodyPlaceholder: 'বিস্তারিত' },
  { id: 'sounds', label: 'অডিও শুনি', icon: Music2, tone: 'sky', titlePlaceholder: 'অডিও শিরোনাম *', subtitlePlaceholder: 'বিভাগ', urlPlaceholder: 'অডিও URL *' },
  { id: 'dpost', label: 'শাহ সাব্বির ডিজাইন পোস্ট', icon: Sparkles, tone: 'gold', titlePlaceholder: 'পোস্ট শিরোনাম *', urlPlaceholder: 'ছবির URL', bodyPlaceholder: 'ক্যাপশন / বিবরণ' },
  { id: 'joint', label: 'যৌথ বই আহ্বান', icon: Feather, tone: 'crimson', hasStatus: true, titlePlaceholder: 'যৌথ বইয়ের নাম *', subtitlePlaceholder: 'শেষ তারিখ / শর্ত', bodyPlaceholder: 'বিস্তারিত আহ্বান' },
  { id: 'set', label: 'সেটিংস ও পেমেন্ট', icon: Settings, tone: 'slate', titlePlaceholder: 'সেটিং কী (যেমন bkash)', subtitlePlaceholder: 'মান (Value)' },
];

const AI_CHECK_PHRASES = [
  'উপসংহারে বলা যায়',
  'উল্লেখ্য যে',
  'পরিশেষে',
  'সামগ্রিকভাবে',
  'গুরুত্বপূর্ণ ভূমিকা',
  'বিভিন্ন দিক',
  'একটি অন্যতম',
  'in conclusion',
  'furthermore',
  'moreover',
  'delve',
  'tapestry',
  'testament',
];

function parseAuthorLinks(link?: string, linksRaw?: string): Array<{ label: string; url: string }> {
  const out: Array<{ label: string; url: string }> = [];
  if (link && isSafeHttpUrl(link)) {
    out.push({ label: 'প্রোফাইল লিংক', url: link });
  }
  if (linksRaw) {
    try {
      const parsed = JSON.parse(linksRaw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && isSafeHttpUrl(item)) {
            out.push({ label: 'লিংক', url: item });
          } else if (item && typeof item === 'object' && isSafeHttpUrl(String(item.url || ''))) {
            out.push({ label: String(item.label || item.name || 'লিংক'), url: String(item.url) });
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
      const splitUrls = linksRaw
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter((s) => isSafeHttpUrl(s));
      splitUrls.forEach((u, i) => out.push({ label: `লিংক ${i + 1}`, url: u }));
    }
  }
  const seen = new Set<string>();
  return out.filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

interface EditFieldDef {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'textarea' | 'checkbox';
  placeholder?: string;
}

interface EntityEditModalState {
  entity: OverrideEntity;
  mode: 'create' | 'edit';
  targetId: string;
  isFirestoreBook?: boolean;
  title: string;
  fields: EditFieldDef[];
  values: Record<string, string | boolean>;
}

interface ClassicAdminManagerProps {
  allBooks: Book[];
  stories: Story[];
  settings: SiteSettings;
  sbSettings?: SupabaseSiteSettings;
  rawBooks?: SupabaseBookRaw[];
  authors?: SupabaseAuthor[];
  writers?: SupabaseWriter[];
  contribs?: SupabaseContrib[];
  audioTracks?: SupabaseAudioTrack[];
  jointBooks?: SupabaseJointBook[];
  sbBlogPosts?: SupabaseCommunityPost[];
  sbExchangePosts?: SupabaseCommunityPost[];
  testimonials?: SupabaseTestimonial[];
  promos?: SupabasePromo[];
  founderProfile?: SupabaseFounderProfile | null;
  founderLinks?: SupabaseFounderLink[];
  onTogglePopularBook: (book: Book) => Promise<void>;
  onToggleShowcaseBook?: (book: Book) => Promise<void>;
  onToggleHeroStory: (story: Story) => Promise<void>;
  onRefreshAll: () => Promise<void>;
  popularBusyId: string;
  showcaseBusyId?: string;
}

export const ClassicAdminManager: React.FC<ClassicAdminManagerProps> = ({
  allBooks,
  stories,
  settings,
  sbSettings,
  rawBooks = [],
  authors = [],
  writers = [],
  contribs = [],
  audioTracks = [],
  jointBooks = [],
  sbBlogPosts = [],
  sbExchangePosts = [],
  testimonials = [],
  promos = [],
  founderProfile = null,
  founderLinks = [],
  onTogglePopularBook,
  onToggleShowcaseBook,
  onToggleHeroStory,
  onRefreshAll,
  popularBusyId,
  showcaseBusyId = '',
}) => {
  const [subTab, setSubTab] = useState<ClassicAdminTab>('dash');
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [allCounts, setAllCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [prodPopularOnly, setProdPopularOnly] = useState(false);

  // Interactive Inspector & Full CRUD Edit Modals inside Admin Panel
  const [authorModal, setAuthorModal] = useState<AuthorModalProfile | null>(null);
  const [jointModal, setJointModal] = useState<SupabaseJointBook | null>(null);
  const [editModal, setEditModal] = useState<EntityEditModalState | null>(null);
  const [bookStudioOpen, setBookStudioOpen] = useState(false);
  const [bookStudioTarget, setBookStudioTarget] = useState<Book | null>(null);
  const [modalUploadBusyKey, setModalUploadBusyKey] = useState<string | null>(null);
  const [modalUploadErr, setModalUploadErr] = useState('');
  const [modalUploadOk, setModalUploadOk] = useState('');
  const [modalCoverPalette, setModalCoverPalette] = useState<number | null>(null);
  const [recordUploadBusy, setRecordUploadBusy] = useState(false);

  const editModalKey = editModal ? `${editModal.entity}:${editModal.mode}:${editModal.targetId}` : '';
  useEffect(() => {
    setModalUploadBusyKey(null);
    setModalUploadErr('');
    setModalUploadOk('');
    setModalCoverPalette(null);
  }, [editModalKey]);

  const handleModalImageUpload = async (fieldKey: string, file: File) => {
    setModalUploadBusyKey(fieldKey);
    setModalUploadErr('');
    setModalUploadOk('');
    try {
      const url = await uploadImageAsset(file);
      setEditModal((prev) =>
        prev ? { ...prev, values: { ...prev.values, [fieldKey]: url } } : prev
      );
      if (fieldKey === 'coverUrl') {
        setModalCoverPalette(null);
      }
      setModalUploadOk('গ্যালারি থেকে ছবি সফলভাবে যুক্ত হয়েছে!');
    } catch (e) {
      setModalUploadErr(e instanceof Error ? e.message : 'ছবি আপলোড করা যায়নি');
    } finally {
      setModalUploadBusyKey(null);
    }
  };

  const handleRecordImageUpload = async (file: File) => {
    setRecordUploadBusy(true);
    setErr('');
    setMsg('');
    try {
      const url = await uploadImageAsset(file);
      setFUrl(url);
      setMsg('গ্যালারি থেকে ছবি যুক্ত হয়েছে!');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'ছবি আপলোড করা যায়নি');
    } finally {
      setRecordUploadBusy(false);
    }
  };

  // Firestore Writer Studio queues
  const [fsWriterSubs, setFsWriterSubs] = useState<WriterSubmissionRecord[]>([]);
  const [fsAuthorApps, setFsAuthorApps] = useState<AuthorApplicationRecord[]>([]);

  // Quick Add / Edit Form (shared across all Firestore-backed tabs — ZERO second password!)
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [fTitle, setFTitle] = useState('');
  const [fSubtitle, setFSubtitle] = useState('');
  const [fBody, setFBody] = useState('');
  const [fUrl, setFUrl] = useState('');
  const [fAmount, setFAmount] = useState('');

  // Founder Profile Editor state
  const [founderForm, setFounderForm] = useState({
    name: founderProfile?.name || settings.authorName || 'শাহ সাব্বির',
    designation: founderProfile?.designation || settings.authorTitle || 'প্রতিষ্ঠাতা ও প্রধান লেখক · মামার বই',
    short_bio: founderProfile?.short_bio || '',
    bio: founderProfile?.bio || settings.authorBio || '',
    message: founderProfile?.message || '',
    vision: founderProfile?.vision || '',
    mission: founderProfile?.mission || '',
    education: founderProfile?.education || '',
    interests: founderProfile?.interests || '',
    photo_url: founderProfile?.photo_url || settings.authorAvatarUrl || '',
    cover_url: founderProfile?.cover_url || settings.heroBannerUrl || '',
    contact_url: founderProfile?.contact_url || '',
  });

  useEffect(() => {
    if (founderProfile) {
      setFounderForm({
        name: founderProfile.name || settings.authorName || 'শাহ সাব্বির',
        designation: founderProfile.designation || settings.authorTitle || 'প্রতিষ্ঠাতা ও প্রধান লেখক · মামার বই',
        short_bio: founderProfile.short_bio || '',
        bio: founderProfile.bio || settings.authorBio || '',
        message: founderProfile.message || '',
        vision: founderProfile.vision || '',
        mission: founderProfile.mission || '',
        education: founderProfile.education || '',
        interests: founderProfile.interests || '',
        photo_url: founderProfile.photo_url || settings.authorAvatarUrl || '',
        cover_url: founderProfile.cover_url || settings.heroBannerUrl || '',
        contact_url: founderProfile.contact_url || '',
      });
    }
  }, [founderProfile, settings.authorName, settings.authorTitle, settings.authorBio, settings.authorAvatarUrl, settings.heroBannerUrl]);

  // Local AI / Originality detector
  const [aiText, setAiText] = useState('');
  const [aiResult, setAiResult] = useState<{ score: number; label: string; hits: string[] } | null>(null);

  const currentTab = ALL_32_TABS.find((t) => t.id === subTab) || ALL_32_TABS[0];

  const loadRecordsForTab = useCallback(async (tabId: ClassicAdminTab) => {
    setErr('');
    if (tabId === 'popular' || tabId === 'ai') {
      setRecords([]);
      return;
    }
    setLoading(true);
    try {
      if (tabId === 'dash') {
        const snap = await getDocs(query(collection(db, 'admin_records'), limit(400)));
        const map: Record<string, number> = {};
        snap.docs.forEach((d) => {
          const t = String((d.data() as { tab?: string }).tab || '');
          map[t] = (map[t] || 0) + 1;
        });
        setAllCounts(map);
        setRecords([]);
      } else {
        const snap = await getDocs(
          query(collection(db, 'admin_records'), where('tab', '==', tabId), limit(150))
        );
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdminRecord, 'id'>),
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setRecords(list);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'ডাটা লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecordsForTab(subTab);
    if (subTab === 'subs' || subTab === 'dash') {
      loadAllWriterSubmissionsAdmin().then(setFsWriterSubs).catch(() => {});
    }
    if (subTab === 'authapps' || subTab === 'dash') {
      loadAllAuthorApplicationsAdmin().then(setFsAuthorApps).catch(() => {});
    }
  }, [subTab, loadRecordsForTab]);

  const resetRecordForm = () => {
    setEditingRecordId(null);
    setFTitle('');
    setFSubtitle('');
    setFBody('');
    setFUrl('');
    setFAmount('');
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    setLoading(true);
    setErr('');
    setMsg('');
    try {
      const payload = {
        tab: subTab,
        title: fTitle.trim(),
        subtitle: fSubtitle.trim(),
        body: fBody.trim(),
        url: fUrl.trim(),
        amount: fAmount ? Number(fAmount) || 0 : 0,
        updatedAt: Date.now(),
      };
      if (editingRecordId) {
        await updateDoc(doc(db, 'admin_records', editingRecordId), payload);
        setMsg(`«${currentTab.label}»-এর তথ্য সফলভাবে আপডেট হয়েছে!`);
      } else {
        await addDoc(collection(db, 'admin_records'), {
          ...payload,
          status: currentTab.hasStatus ? 'pending' : 'active',
          createdAt: Date.now(),
        });
        setMsg(`«${currentTab.label}»-এ নতুন তথ্য সফলভাবে সংরক্ষণ হয়েছে!`);
      }
      resetRecordForm();
      await loadRecordsForTab(subTab);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'তথ্য সংরক্ষণ করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    setLoading(true);
    try {
      await updateDoc(doc(db, 'admin_records', id), { status, updatedAt: Date.now() });
      setRecords((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      setMsg('স্ট্যাটাস আপডেট হয়েছে!');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'আপডেট করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'admin_records', id));
      setRecords((prev) => prev.filter((r) => r.id !== id));
      setMsg('মুছে ফেলা হয়েছে।');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'মুছে ফেলা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSupabaseEntity = async (entity: OverrideEntity, targetId: string, label: string) => {
    setLoading(true);
    setErr('');
    try {
      if (entity === 'book' && !targetId.startsWith('sb_') && targetId.length > 15) {
        await deleteDoc(doc(db, 'books', targetId));
        invalidateCache('col_books_100');
      } else {
        const cleanId = entity === 'book' && targetId.startsWith('sb_') ? targetId.slice(3) : targetId;
        await deleteEntityItem(entity, cleanId);
      }
      await onRefreshAll();
      setMsg(`«${label}» মুছে ফেলা হয়েছে।`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'ডিলিট করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal) return;
    setLoading(true);
    setErr('');
    setMsg('');
    try {
      const v = editModal.values;
      const rawBookCover = String(v.coverUrl || '').trim();
      const resolvedBookSaveCover =
        editModal.entity === 'book' && !rawBookCover && modalCoverPalette !== null
          ? generateClassicBookCoverUrl({
              id: editModal.targetId || 'new',
              title: String(v.title || '').trim() || 'মামার বই',
              author: String(v.author || 'শাহ সাব্বির').trim() || 'শাহ সাব্বির',
              paletteIndex: modalCoverPalette,
            })
          : rawBookCover;
      if (editModal.isFirestoreBook) {
        await updateDoc(doc(db, 'books', editModal.targetId), {
          title: String(v.title || '').trim(),
          author: String(v.author || 'শাহ সাব্বির').trim() || 'শাহ সাব্বির',
          category: String(v.category || 'উপন্যাস').trim(),
          price: Number(v.price) || 0,
          originalPrice: Number(v.originalPrice) || 0,
          pages: Number(v.pages) || 0,
          coverUrl: resolvedBookSaveCover,
          description: String(v.description || '').trim(),
          stock: Boolean(v.stock),
          updatedAt: Date.now(),
        });
        invalidateCache('col_books_100');
      } else {
        const payload: Record<string, unknown> = {};
        if (editModal.entity === 'book') {
          const priceNum = Number(v.price) || 0;
          const origNum = Number(v.originalPrice) || 0;
          Object.assign(payload, {
            title: String(v.title || '').trim(),
            author: String(v.author || 'শাহ সাব্বির').trim() || 'শাহ সাব্বির',
            author_name: String(v.author || 'শাহ সাব্বির').trim() || 'শাহ সাব্বির',
            category: String(v.category || 'সাহিত্য').trim(),
            price: origNum > priceNum ? origNum : priceNum,
            sale_price: origNum > priceNum ? priceNum : 0,
            mode: priceNum <= 0 ? 'free' : 'paid',
            page_count: Number(v.pages) || 0,
            cover_url: resolvedBookSaveCover,
            cover_thumb: resolvedBookSaveCover,
            description: String(v.description || '').trim(),
            stock: v.stock ? 10 : 0,
          });
        } else if (editModal.entity === 'author') {
          Object.assign(payload, {
            name: String(v.name || '').trim(),
            role: String(v.role || '').trim(),
            bio: String(v.bio || '').trim(),
            photo_url: String(v.photo_url || '').trim(),
            link: String(v.link || '').trim(),
            verified: Boolean(v.verified),
          });
        } else if (editModal.entity === 'writer') {
          Object.assign(payload, {
            name: String(v.name || '').trim(),
            genres: String(v.genres || '').trim(),
            intro: String(v.intro || '').trim(),
            bio: String(v.bio || '').trim(),
            photo_url: String(v.photo_url || '').trim(),
            works_count: Number(v.works_count) || 0,
          });
        } else if (editModal.entity === 'contrib') {
          Object.assign(payload, {
            book_title: String(v.book_title || '').trim(),
            author_name: String(v.author_name || '').trim(),
            badge: String(v.badge || '').trim(),
            role: String(v.role || '').trim(),
            bio: String(v.bio || '').trim(),
            notable: String(v.notable || '').trim(),
            book_cover: String(v.book_cover || '').trim(),
            author_photo: String(v.author_photo || '').trim(),
            book_link: String(v.book_link || '').trim(),
          });
        } else if (editModal.entity === 'joint') {
          Object.assign(payload, {
            title: String(v.title || '').trim(),
            en_title: String(v.en_title || '').trim(),
            genre: String(v.genre || '').trim(),
            status: String(v.status || 'চলমান').trim(),
            theme: String(v.theme || '').trim(),
            deadline: String(v.deadline || '').trim(),
            cover: String(v.cover || '').trim(),
            intro: String(v.intro || '').trim(),
            rules: String(v.rules || '').trim(),
          });
        } else if (editModal.entity === 'audio') {
          Object.assign(payload, {
            title: String(v.title || '').trim(),
            section: String(v.section || 'অডিও বই').trim(),
            description: String(v.description || '').trim(),
            hashtags: String(v.hashtags || '').trim(),
            thumb_path: String(v.thumb_path || '').trim(),
            file_path: String(v.file_path || '').trim(),
            published: true,
          });
        } else if (editModal.entity === 'testimonial') {
          Object.assign(payload, {
            name: String(v.name || '').trim(),
            book_title: String(v.book_title || '').trim(),
            rating: Math.min(5, Math.max(1, Number(v.rating) || 5)),
            quote: String(v.quote || '').trim(),
            text: String(v.quote || '').trim(),
          });
        } else if (editModal.entity === 'promo') {
          Object.assign(payload, {
            headline: String(v.headline || '').trim(),
            badge: String(v.badge || '').trim(),
            book_id: String(v.book_id || '').trim(),
            blurb: String(v.blurb || '').trim(),
            active: true,
          });
        } else if (editModal.entity === 'blog' || editModal.entity === 'exchange') {
          Object.assign(payload, {
            title: String(v.title || '').trim(),
            author_name: String(v.author_name || '').trim(),
            category: String(v.category || '').trim(),
            body: String(v.body || '').trim(),
          });
        }

        if (editModal.mode === 'create') {
          await createSupabaseOrOverrideItem(editModal.entity, payload);
        } else {
          await saveEntityEdit(editModal.entity, editModal.targetId, payload);
        }
      }
      setEditModal(null);
      await onRefreshAll();
      setMsg('তথ্য সফলভাবে সংরক্ষণ ও আপডেট হয়েছে!');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'সংরক্ষণ করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveFounderProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr('');
    setMsg('');
    try {
      await saveEntityEdit('founder', '1', { ...founderForm, published: true });
      await onRefreshAll();
      setMsg('প্রতিষ্ঠাতার পরিচিতি সফলভাবে আপডেট হয়েছে!');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'প্রতিষ্ঠাতা পরিচিতি আপডেট করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  const handleRunAiCheck = () => {
    const t = aiText.toLowerCase();
    const hits = AI_CHECK_PHRASES.filter((p) => t.includes(p.toLowerCase()));
    const words = aiText.trim().split(/\s+/).filter(Boolean).length;
    const score = Math.min(95, Math.max(8, hits.length * 18 + (words > 150 ? 10 : 5)));
    setAiResult({
      score,
      label: score >= 50 ? 'AI-এর ধরন বেশি' : score >= 28 ? 'মিশ্র / সম্পাদিত লেখা' : 'মানুষের মৌলিক লেখা মনে হচ্ছে',
      hits,
    });
  };

  const filteredBooks = allBooks.filter((b) => {
    if (prodPopularOnly && !isBookPopular(b, settings.popularBookIds)) return false;
    if (!searchQ.trim()) return true;
    const q = searchQ.trim().toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q)
    );
  });

  const ancientBooks = rawBooks
    .filter(
      (b) =>
        Boolean(b.era && b.era !== 'modern') ||
        (b.category && (b.category.includes('প্রাচীন') || b.category.includes('ক্লাসিক')))
    )
    .map(mapSupabaseBook);

  const popularCount = allBooks.filter((b) => isBookPopular(b, settings.popularBookIds)).length;
  const heroStoryCount = (settings.heroStoryIds || []).length;

  const openAuthorProfileFromAuthor = (a: SupabaseAuthor) => {
    setAuthorModal({
      name: a.name,
      photoUrl: a.photo_url,
      role: a.role || 'নিবন্ধিত লেখক · মামার বই',
      bio: a.bio || 'মামার বইয়ের সম্মানিত লেখক।',
      links: parseAuthorLinks(a.link, a.links),
      badge: a.verified ? 'ভেরিফাইড লেখক' : 'লেখক',
    });
  };

  const openAuthorProfileFromWriter = (w: SupabaseWriter) => {
    setAuthorModal({
      name: w.name,
      photoUrl: w.photo_url,
      role: w.genres ? `নবীন লেখক · ${w.genres}` : 'নবীন লেখক · মামার বই',
      bio: w.bio || w.intro || 'উদীয়মান নবীন সাহিত্যিক।',
      notable: w.works_count ? `প্রকাশিত রচনা: ${w.works_count}টি` : undefined,
      links: [],
      badge: 'নবীন লেখক',
    });
  };

  const openAuthorProfileFromContrib = (c: SupabaseContrib) => {
    setAuthorModal({
      name: c.author_name || 'লেখক',
      photoUrl: c.author_photo || c.book_cover,
      role: c.role || 'বিশেষ অবদান · মামার বই',
      bio: c.bio || '',
      notable: c.notable || (c.book_title ? `গ্রন্থ: ${c.book_title}` : undefined),
      links: isSafeHttpUrl(c.book_link || '') ? [{ label: 'বইটি দেখুন', url: c.book_link! }] : [],
      badge: c.badge || 'অবদানকারী লেখক',
    });
  };

  const tabLiveCount = (id: ClassicAdminTab): number => {
    switch (id) {
      case 'popular':
        return popularCount;
      case 'prod':
        return allBooks.length;
      case 'joint':
        return jointBooks.length;
      case 'audio':
      case 'sounds':
        return audioTracks.length;
      case 'contrib':
        return contribs.length;
      case 'auth':
        return authors.length;
      case 'wr':
        return writers.length;
      case 'tm':
        return testimonials.length;
      case 'blog':
        return sbBlogPosts.length;
      case 'xchg':
        return sbExchangePosts.length;
      case 'promo':
        return promos.length;
      case 'anc':
        return ancientBooks.length;
      default:
        return allCounts[id] || 0;
    }
  };

  return (
    <div className="space-y-6">
      {/* Unified Single-Login Header (ZERO Second Password!) */}
      <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <Icon3D icon={ShieldCheck} tone="emerald" size="md" />
          <div>
            <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
              সব ৩২টি অ্যাডমিন ট্যাব — পূর্ণ ডেটা ও প্রো ৩ডি কন্ট্রোল
            </h3>
            <p className="text-xs text-[var(--dp-muted)]">
              আলাদা পাসওয়ার্ড ছাড়াই প্রোডাক্ট, যৌথ বই আহ্বান, অডিও বই, লেখকের প্রোফাইল ও জনপ্রিয় বই নিয়ন্ত্রণ করুন।
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            loadRecordsForTab(subTab);
            onRefreshAll();
          }}
          className="btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>রিফ্রেশ</span>
        </button>
      </div>

      {/* Tactile 3D Tile Grid for All 32 Original Tabs with Live Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
        {ALL_32_TABS.map((t) => {
          const active = subTab === t.id;
          const cnt = tabLiveCount(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id);
                setFTitle('');
                setFSubtitle('');
                setFBody('');
                setFUrl('');
                setFAmount('');
                setSearchQ('');
                setMsg('');
                setErr('');
              }}
              className={`tile-3d group relative p-3 rounded-2xl border text-center flex flex-col items-center gap-2 cursor-pointer ${
                active
                  ? 'border-[var(--dp-accent)] bg-[var(--dp-navy)] text-[#fbf7ee]'
                  : 'border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)]'
              }`}
            >
              <Icon3D icon={t.icon} tone={t.tone} size="md" />
              <span className="text-[11px] font-bold leading-tight line-clamp-2">
                {t.label}
              </span>
              {cnt > 0 && (
                <span
                  className={`absolute -top-2 -right-2 min-w-[22px] h-5 px-1.5 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow tabular-nums ${
                    t.id === 'popular'
                      ? 'bg-amber-500'
                      : t.id === 'joint'
                      ? 'bg-rose-600'
                      : 'bg-[var(--dp-navy)] border border-[var(--dp-accent)]/60'
                  }`}
                >
                  {cnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {msg && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-300 text-xs font-semibold">
          {err}
        </div>
      )}

      {/* TAB: DASHBOARD KPIs (With Live Existing Counts + Quick Jumps) */}
      {subTab === 'dash' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3.5">
            {[
              { label: 'মোট প্রোডাক্ট / বই', val: allBooks.length, icon: Package, tone: 'gold' as Icon3DTone, jump: 'prod' as ClassicAdminTab },
              { label: 'জনপ্রিয় বই', val: popularCount, icon: Flame, tone: 'amber' as Icon3DTone, jump: 'popular' as ClassicAdminTab },
              { label: 'যৌথ বই আহ্বান', val: jointBooks.length, icon: Feather, tone: 'crimson' as Icon3DTone, jump: 'joint' as ClassicAdminTab },
              { label: 'অডিও বই ট্র্যাক', val: audioTracks.length, icon: Headphones, tone: 'teal' as Icon3DTone, jump: 'audio' as ClassicAdminTab },
              { label: 'মোট লেখক ও নবীন', val: authors.length + writers.length, icon: Users, tone: 'sky' as Icon3DTone, jump: 'auth' as ClassicAdminTab },
              { label: 'লেখকদের অবদান', val: contribs.length, icon: Award, tone: 'gold' as Icon3DTone, jump: 'contrib' as ClassicAdminTab },
              { label: 'পাঠকের মতামত / রিভিউ', val: testimonials.length, icon: MessageSquareQuote, tone: 'plum' as Icon3DTone, jump: 'tm' as ClassicAdminTab },
              { label: 'হিরো স্লাইড গল্প', val: heroStoryCount, icon: Sparkles, tone: 'indigo' as Icon3DTone, jump: 'popular' as ClassicAdminTab },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setSubTab(item.jump)}
                className="tile-3d rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-4 flex flex-col items-center text-center gap-2 cursor-pointer"
              >
                <Icon3D icon={item.icon} tone={item.tone} size="md" />
                <div className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] tabular-nums">
                  {item.val}
                </div>
                <div className="text-[11px] font-semibold text-[var(--dp-muted)]">{item.label}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB: POPULAR BOOKS + HERO BANNER STORIES QUICK CONTROL */}
      {subTab === 'popular' && (
        <div className="space-y-6">
          <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Icon3D icon={Flame} tone="amber" size="md" />
                <div>
                  <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                    জনপ্রিয় বই নির্ধারণ ({popularCount}টি নির্বাচিত)
                  </h3>
                  <p className="text-xs text-[var(--dp-muted)]">
                    যে বইগুলো চালু করবেন, হোমপেজের «জনপ্রিয় বই» সারি ও লাইব্রেরিতে সাথে সাথে সেগুলো দেখাবে।
                  </p>
                </div>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--dp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="বই বা লেখক খুঁজুন..."
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  className="pl-8 pr-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs w-52"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[500px] overflow-y-auto pr-1 scrollbar-thin">
              {filteredBooks.map((book) => {
                const pop = isBookPopular(book, settings.popularBookIds);
                const coverSrc = resolveBookCover(book);
                return (
                  <div
                    key={book.id}
                    className={`p-3 rounded-2xl border flex items-center gap-3 transition ${
                      pop
                        ? 'border-amber-500 bg-amber-500/8 shadow-sm'
                        : 'border-[var(--dp-border)] bg-[var(--dp-bg)]'
                    }`}
                  >
                    <img
                      src={coverSrc}
                      alt={book.title}
                      className="w-11 h-16 rounded-lg object-cover shrink-0 shadow border border-black/15"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-xs text-[var(--dp-heading)] line-clamp-1">
                        {book.title}
                      </div>
                      <div className="text-[11px] text-[var(--dp-muted)]">
                        <VerifiedAuthor name={book.author} tickSize={12} />
                      </div>
                      <div className="text-[10px] font-semibold text-[var(--dp-accent-dark)] tabular-nums">
                        {book.price > 0 ? `৳ ${book.price}` : 'ফ্রি'}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={popularBusyId === book.id}
                        onClick={() => onTogglePopularBook(book)}
                        className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition ${
                          pop
                            ? 'btn-3d-gold text-white'
                            : 'border border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-amber-500'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${pop ? 'fill-current' : ''}`} />
                        <span>{pop ? 'জনপ্রিয় ✓' : 'জনপ্রিয় করুন'}</span>
                      </button>
                      {onToggleShowcaseBook && (() => {
                        const inSc = isBookInShowcase(book, settings.showcaseBookIds);
                        return (
                          <button
                            type="button"
                            disabled={showcaseBusyId === book.id}
                            onClick={() => onToggleShowcaseBook(book)}
                            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold cursor-pointer transition ${
                              inSc
                                ? 'bg-[#101a36] text-[#f0c775] border border-[#c79538]'
                                : 'border border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-muted)] hover:border-[var(--dp-navy)]'
                            }`}
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>{inSc ? 'নির্বাচিত ✓' : 'নির্বাচিত'}</span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Hero Story Banner Picker */}
          {stories.length > 0 && (
            <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Icon3D icon={Sparkles} tone="gold" size="md" />
                <div>
                  <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                    হিরো ব্যানারে গল্প স্লাইড ({heroStoryCount}টি যুক্ত)
                  </h3>
                  <p className="text-xs text-[var(--dp-muted)]">
                    হোমপেজের একদম উপরের হিরো ব্যানারে যেসব গল্প একটার পর একটা স্লাইড করবে তা এখান থেকে বেছে নিন।
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin">
                {stories.map((st) => {
                  const inHero = (settings.heroStoryIds || []).includes(st.id);
                  return (
                    <div
                      key={st.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                        inHero
                          ? 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)]/70'
                          : 'border-[var(--dp-border)] bg-[var(--dp-bg)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-[var(--dp-heading)] truncate">{st.title}</div>
                        <div className="text-[11px] text-[var(--dp-muted)]">
                          <VerifiedAuthor name={st.author} tickSize={11} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleHeroStory(st)}
                        className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer shrink-0 ${
                          inHero
                            ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                            : 'border border-[var(--dp-accent)] text-[var(--dp-accent-dark)] hover:bg-[var(--dp-accent)] hover:text-white'
                        }`}
                      >
                        {inHero ? 'ব্যানারে আছে ✓' : 'হিরো ব্যানারে যুক্ত করুন'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: AI ORIGINALITY DETECTOR */}
      {subTab === 'ai' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 max-w-2xl">
          <div className="flex items-center gap-3">
            <Icon3D icon={ShieldCheck} tone="indigo" size="md" />
            <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
              মামার আসল না নকল (লেখা যাচাই টুল)
            </h3>
          </div>
          <textarea
            rows={7}
            placeholder="যাচাই করতে চান এমন লেখা এখানে পেস্ট করুন..."
            value={aiText}
            onChange={(e) => setAiText(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
          />
          <button
            type="button"
            onClick={handleRunAiCheck}
            className="btn-3d-gold inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>যাচাই করুন</span>
          </button>
          {aiResult && (
            <div className="p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] space-y-1 text-xs">
              <div className="font-bold text-sm text-[var(--dp-heading)]">
                ফলাফল: {aiResult.label} (স্কোর: {aiResult.score}%)
              </div>
              <div className="text-[var(--dp-muted)]">
                সনাক্তকৃত সাধারণ বাক্যাংশ:{' '}
                {aiResult.hits.length > 0 ? aiResult.hits.join(', ') : 'কোনোটিই পাওয়া যায়নি'}
              </div>
            </div>
          )}
        </div>
      )}

      {/* RESTORED EXISTING DATA PANELS PER CLASSIC TAB */}
      {subTab === 'prod' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3">
            <div className="flex items-center gap-3">
              <Icon3D icon={Package} tone="gold" size="md" />
              <div>
                <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                  বিদ্যমান সকল প্রোডাক্ট ও বই ({filteredBooks.length} / {allBooks.length})
                </h3>
                <p className="text-xs text-[var(--dp-muted)]">
                  ওয়েবসাইটের সকল প্রোডাক্ট — কভার না থাকলে নিজস্ব অটো-কভার দেখানো হচ্ছে এবং এখান থেকেই জনপ্রিয় বই ট্যাগ দেওয়া যাবে।
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setBookStudioTarget(null);
                  setBookStudioOpen(true);
                }}
                className="btn-3d-gold px-3.5 py-2 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>নতুন বই (ফুল-পেজ)</span>
              </button>
              <button
                type="button"
                onClick={() => setProdPopularOnly((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer border ${
                  prodPopularOnly
                    ? 'btn-3d-gold text-white border-amber-500'
                    : 'border-[var(--dp-border)] bg-[var(--dp-bg)] text-[var(--dp-heading)]'
                }`}
              >
                <Flame className="w-3.5 h-3.5 inline mr-1" />
                <span>শুধু জনপ্রিয় ({popularCount})</span>
              </button>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--dp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="বই বা লেখক খুঁজুন..."
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  className="pl-8 pr-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs w-48"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-[520px] overflow-y-auto pr-1 scrollbar-thin">
            {filteredBooks.map((bk) => {
              const pop = isBookPopular(bk, settings.popularBookIds);
              const isSb = bk.id.startsWith('sb_');
              return (
                <div
                  key={`prod-${bk.id}`}
                  className={`p-3 rounded-2xl border flex flex-col gap-2.5 transition ${
                    pop
                      ? 'border-amber-500 bg-amber-500/8'
                      : 'border-[var(--dp-border)] bg-[var(--dp-bg)]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={resolveBookCover(bk)}
                      alt={bk.title}
                      className="w-12 h-16 rounded-lg object-cover shrink-0 shadow border border-black/15"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="font-bold text-xs text-[var(--dp-heading)] line-clamp-1">
                        {bk.title}
                      </div>
                      <div className="text-[11px] text-[var(--dp-muted)]">
                        <VerifiedAuthor name={bk.author} tickSize={11} />
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-[var(--dp-surface-alt)] font-semibold">
                          {bk.category}
                        </span>
                        <span className="font-bold text-[var(--dp-accent-dark)] tabular-nums">
                          {bk.price > 0 ? `৳ ${bk.price}` : 'ফ্রি'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[var(--dp-border)]/60">
                    <button
                      type="button"
                      disabled={popularBusyId === bk.id}
                      onClick={() => onTogglePopularBook(bk)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer flex items-center gap-1 ${
                        pop
                          ? 'btn-3d-gold text-white'
                          : 'border border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-amber-500'
                      }`}
                    >
                      <Star className={`w-3 h-3 ${pop ? 'fill-current' : ''}`} />
                      <span>{pop ? 'জনপ্রিয় ✓' : 'জনপ্রিয় দিন'}</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setBookStudioTarget(bk);
                          setBookStudioOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>এডিট</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSupabaseEntity('book', bk.id, bk.title)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-500/12 text-red-600 text-[10px] font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>ডিলিট</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* JOINT BOOKS CALLS (Restores existing 2 joint_books from Supabase + Inspection + Edit/Delete) */}
      {subTab === 'joint' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3">
            <div className="flex items-center gap-3">
              <Icon3D icon={Feather} tone="crimson" size="md" />
              <div>
                <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                  আগের ও চলমান যৌথ বইয়ের আহ্বান ({jointBooks.length}টি বই)
                </h3>
                <p className="text-xs text-[var(--dp-muted)]">
                  বিস্তারিত দেখুন, এডিট করুন বা নতুন যৌথ বই আহ্বান যোগ করুন।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditModal({
                  entity: 'joint',
                  mode: 'create',
                  targetId: '',
                  title: 'নতুন যৌথ বইয়ের আহ্বান যোগ করুন',
                  fields: [
                    { key: 'title', label: 'যৌথ বইয়ের শিরোনাম *' },
                    { key: 'en_title', label: 'ইংরেজি শিরোনাম' },
                    { key: 'genre', label: 'ধরন / বিভাগ' },
                    { key: 'status', label: 'অবস্থা (চলমান / সম্পন্ন)' },
                    { key: 'theme', label: 'মূল থিম' },
                    { key: 'deadline', label: 'জমাদানের শেষ তারিখ' },
                    { key: 'cover', label: 'কভার ছবির লিংক' },
                    { key: 'intro', label: 'পরিচিতি ও বিস্তারিত', type: 'textarea' },
                    { key: 'rules', label: 'নিয়মাবলী ও শর্ত', type: 'textarea' },
                  ],
                  values: {
                    title: '',
                    en_title: '',
                    genre: 'সংকলন',
                    status: 'চলমান',
                    theme: '',
                    deadline: '',
                    cover: '',
                    intro: '',
                    rules: '',
                  },
                })
              }
              className="btn-3d-gold px-3.5 py-2 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন যৌথ বই</span>
            </button>
          </div>

          {jointBooks.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--dp-muted)]">
              এখনো কোনো যৌথ বই পাওয়া যায়নি।
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {jointBooks.map((jb) => {
                const coverSrc = resolveBookCover({
                  id: jb.id,
                  title: jb.title,
                  author: 'যৌথ সংকলন',
                  coverUrl: jb.cover,
                });
                const chCount = Array.isArray(jb.chapters) ? jb.chapters.length : jb.total_ch || 0;
                return (
                  <div
                    key={jb.id}
                    className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] space-y-3"
                  >
                    <button
                      type="button"
                      onClick={() => setJointModal(jb)}
                      className="text-left w-full flex items-start gap-4 cursor-pointer"
                    >
                      <img
                        src={coverSrc}
                        alt={jb.title}
                        className="w-20 h-28 rounded-xl object-cover shrink-0 shadow-md border border-black/15"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10px] font-bold">
                            {jb.status || 'চলমান'}
                          </span>
                          {jb.genre && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--dp-surface-alt)] text-[10px] font-semibold">
                              {jb.genre}
                            </span>
                          )}
                        </div>
                        <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)] line-clamp-1">
                          {jb.title}
                        </div>
                        {jb.intro && (
                          <p className="text-xs text-[var(--dp-ink)] line-clamp-2 leading-relaxed">
                            {jb.intro}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[var(--dp-accent-dark)] pt-1">
                          <span className="inline-flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5" />
                            {chCount}টি অধ্যায়
                          </span>
                          {jb.deadline && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" />
                              {jb.deadline}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--dp-border)]/70">
                      <button
                        type="button"
                        onClick={() => setJointModal(jb)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--dp-accent-dark)] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>বিস্তারিত দেখুন</span>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setEditModal({
                              entity: 'joint',
                              mode: 'edit',
                              targetId: String(jb.id),
                              title: `যৌথ বই এডিট: ${jb.title}`,
                              fields: [
                                { key: 'title', label: 'যৌথ বইয়ের শিরোনাম *' },
                                { key: 'en_title', label: 'ইংরেজি শিরোনাম' },
                                { key: 'genre', label: 'ধরন / বিভাগ' },
                                { key: 'status', label: 'অবস্থা' },
                                { key: 'theme', label: 'মূল থিম' },
                                { key: 'deadline', label: 'শেষ তারিখ' },
                                { key: 'cover', label: 'কভার ছবির লিংক' },
                                { key: 'intro', label: 'পরিচিতি ও বিস্তারিত', type: 'textarea' },
                                { key: 'rules', label: 'নিয়মাবলী ও শর্ত', type: 'textarea' },
                              ],
                              values: {
                                title: jb.title,
                                en_title: jb.en_title || '',
                                genre: jb.genre || '',
                                status: jb.status || 'চলমান',
                                theme: jb.theme || '',
                                deadline: jb.deadline || '',
                                cover: jb.cover || '',
                                intro: jb.intro || '',
                                rules: jb.rules || '',
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>এডিট</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSupabaseEntity('joint', String(jb.id), jb.title)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/12 text-red-600 text-[10px] font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>ডিলিট</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* AUDIO BOOKS & TRACKS (Restores existing "শ্মশাচাপা" audio_tracks + Edit/Delete/Create) */}
      {(subTab === 'audio' || subTab === 'sounds') && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3">
            <div className="flex items-center gap-3">
              <Icon3D icon={Headphones} tone="teal" size="md" />
              <div>
                <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                  সংরক্ষিত অডিও বই ও অডিও ট্র্যাক ({audioTracks.length}টি)
                </h3>
                <p className="text-xs text-[var(--dp-muted)]">
                  অডিও প্লে করে শুনুন, এডিট করুন বা নতুন অডিও ট্র্যাক যোগ করুন।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditModal({
                  entity: 'audio',
                  mode: 'create',
                  targetId: '',
                  title: 'নতুন অডিও বই / ট্র্যাক যোগ করুন',
                  fields: [
                    { key: 'title', label: 'শিরোনাম *' },
                    { key: 'section', label: 'বিভাগ (অডিও বই / অডিও)' },
                    { key: 'description', label: 'লেখক / কণ্ঠ / বিবরণ' },
                    { key: 'hashtags', label: 'হ্যাশট্যাগ' },
                    { key: 'thumb_path', label: 'কভার ছবির লিংক' },
                    { key: 'file_path', label: 'অডিও MP3 URL / পাথ *' },
                  ],
                  values: {
                    title: '',
                    section: 'অডিও বই',
                    description: 'শাহ সাব্বির',
                    hashtags: '',
                    thumb_path: '',
                    file_path: '',
                  },
                })
              }
              className="btn-3d-gold px-3.5 py-2 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন অডিও</span>
            </button>
          </div>

          {audioTracks.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--dp-muted)]">
              কোনো অডিও ট্র্যাক পাওয়া যায়নি।
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {audioTracks.map((tr) => {
                const audioUrl = getSupabaseAudioUrl(tr.file_path);
                const thumbUrl = getSupabaseAudioThumbUrl(tr.thumb_path);
                return (
                  <div
                    key={tr.id}
                    className="p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] space-y-3"
                  >
                    <div className="flex items-start gap-3.5">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={tr.title}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 shadow border border-black/15"
                        />
                      ) : (
                        <Icon3D icon={Music2} tone="teal" size="lg" />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                          {tr.title}
                        </div>
                        {tr.description && (
                          <div className="text-xs text-[var(--dp-muted)]">
                            <VerifiedAuthor name={tr.description} tickSize={12} />
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-[10px]">
                          {tr.section && (
                            <span className="px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 font-bold">
                              {tr.section}
                            </span>
                          )}
                          {tr.hashtags && (
                            <span className="text-[var(--dp-muted)]">{tr.hashtags}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {audioUrl && (
                      <audio controls preload="none" src={audioUrl} className="w-full h-9" />
                    )}
                    <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[var(--dp-border)]/60">
                      <button
                        type="button"
                        onClick={() =>
                          setEditModal({
                            entity: 'audio',
                            mode: 'edit',
                            targetId: String(tr.id),
                            title: `অডিও এডিট: ${tr.title}`,
                            fields: [
                              { key: 'title', label: 'শিরোনাম *' },
                              { key: 'section', label: 'বিভাগ' },
                              { key: 'description', label: 'লেখক / কণ্ঠ / বিবরণ' },
                              { key: 'hashtags', label: 'হ্যাশট্যাগ' },
                              { key: 'thumb_path', label: 'কভার ছবির লিংক' },
                              { key: 'file_path', label: 'অডিও MP3 URL / পাথ' },
                            ],
                            values: {
                              title: tr.title,
                              section: tr.section || 'অডিও বই',
                              description: tr.description || '',
                              hashtags: tr.hashtags || '',
                              thumb_path: tr.thumb_path || '',
                              file_path: tr.file_path || '',
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>এডিট</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSupabaseEntity('audio', String(tr.id), tr.title)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/12 text-red-600 text-[10px] font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>ডিলিট</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* AUTHORS (16), EMERGING WRITERS (2), & CONTRIBUTIONS (1) — WITH CLICKABLE 3D MODAL + EDIT/DELETE */}
      {subTab === 'auth' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3">
            <div className="flex items-center gap-3">
              <Icon3D icon={Users} tone="sky" size="md" />
              <div>
                <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                  মামার বইয়ের লেখক তালিকা ({authors.length} জন)
                </h3>
                <p className="text-xs text-[var(--dp-muted)]">
                  প্রোফাইল দেখুন, অথবা যে কোনো লেখকের তথ্য সরাসরি এডিট বা ডিলিট করুন।
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setEditModal({
                    entity: 'author',
                    mode: 'create',
                    targetId: '',
                    title: 'নতুন লেখক প্রোফাইল যোগ করুন',
                    fields: [
                      { key: 'name', label: 'লেখকের নাম *' },
                      { key: 'role', label: 'পরিচয় / উপাধি' },
                      { key: 'photo_url', label: 'প্রোফাইল ছবির লিংক' },
                      { key: 'link', label: 'প্রোফাইল / ফেসবুক লিংক' },
                      { key: 'bio', label: 'জীবনী ও পরিচিতি', type: 'textarea' },
                      { key: 'verified', label: 'ভেরিফাইড ব্লু টিক', type: 'checkbox' },
                    ],
                    values: {
                      name: '',
                      role: 'নিবন্ধিত লেখক · মামার বই',
                      photo_url: '',
                      link: '',
                      bio: '',
                      verified: true,
                    },
                  })
                }
                className="btn-3d-gold px-3 py-2 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>নতুন লেখক</span>
              </button>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--dp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="লেখকের নাম খুঁজুন..."
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  className="pl-8 pr-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs w-48"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-[500px] overflow-y-auto pr-1 scrollbar-thin">
            {authors
              .filter((a) => !searchQ.trim() || a.name.toLowerCase().includes(searchQ.trim().toLowerCase()))
              .map((a) => (
                <div
                  key={a.id}
                  className="tile-3d p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex flex-col justify-between gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => openAuthorProfileFromAuthor(a)}
                    className="text-left flex items-start gap-3 cursor-pointer"
                  >
                    <div className="w-14 h-14 rounded-2xl overflow-hidden border border-[var(--dp-accent)]/50 bg-[var(--dp-surface-alt)] shrink-0 shadow">
                      {a.photo_url ? (
                        <img src={a.photo_url} alt={a.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-serif-bn font-bold text-lg text-[var(--dp-heading)]">
                          {a.name.slice(0, 1)}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-serif-bn font-bold text-sm text-[var(--dp-heading)]">
                        <VerifiedAuthor name={a.name} tickSize={14} />
                      </div>
                      {a.bio && (
                        <p className="text-[11px] text-[var(--dp-muted)] line-clamp-2 leading-relaxed">
                          {a.bio}
                        </p>
                      )}
                    </div>
                  </button>
                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[var(--dp-border)]/60">
                    <button
                      type="button"
                      onClick={() => openAuthorProfileFromAuthor(a)}
                      className="text-[10px] font-bold text-[var(--dp-accent-dark)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>প্রোফাইল</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setEditModal({
                            entity: 'author',
                            mode: 'edit',
                            targetId: String(a.id),
                            title: `লেখক এডিট: ${a.name}`,
                            fields: [
                              { key: 'name', label: 'লেখকের নাম *' },
                              { key: 'role', label: 'পরিচয় / উপাধি' },
                              { key: 'photo_url', label: 'প্রোফাইল ছবির লিংক' },
                              { key: 'link', label: 'প্রোফাইল লিংক' },
                              { key: 'bio', label: 'জীবনী ও পরিচিতি', type: 'textarea' },
                              { key: 'verified', label: 'ভেরিফাইড ব্লু টিক', type: 'checkbox' },
                            ],
                            values: {
                              name: a.name,
                              role: a.role || '',
                              photo_url: a.photo_url || '',
                              link: a.link || '',
                              bio: a.bio || '',
                              verified: a.verified !== false,
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>এডিট</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSupabaseEntity('author', String(a.id), a.name)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-500/12 text-red-600 text-[10px] font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>ডিলিট</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {subTab === 'wr' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3">
            <div className="flex items-center gap-3">
              <Icon3D icon={Sprout} tone="emerald" size="md" />
              <div>
                <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                  আমাদের নবীন লেখক প্রোফাইল ({writers.length} জন)
                </h3>
                <p className="text-xs text-[var(--dp-muted)]">
                  প্রোফাইল দেখুন, এডিট করুন বা নতুন নবীন লেখক যোগ করুন।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditModal({
                  entity: 'writer',
                  mode: 'create',
                  targetId: '',
                  title: 'নতুন নবীন লেখক যোগ করুন',
                  fields: [
                    { key: 'name', label: 'লেখকের নাম *' },
                    { key: 'genres', label: 'সাহিত্য ধারা' },
                    { key: 'photo_url', label: 'ছবির URL' },
                    { key: 'works_count', label: 'প্রকাশিত রচনা সংখ্যা', type: 'number' },
                    { key: 'intro', label: 'সংক্ষিপ্ত পরিচিতি' },
                    { key: 'bio', label: 'বিস্তারিত জীবনী', type: 'textarea' },
                  ],
                  values: { name: '', genres: '', photo_url: '', works_count: '0', intro: '', bio: '' },
                })
              }
              className="btn-3d-gold px-3 py-2 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন নবীন লেখক</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {writers.map((w) => (
              <div
                key={w.id}
                className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex flex-col justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => openAuthorProfileFromWriter(w)}
                  className="text-left w-full flex items-start gap-3.5 cursor-pointer"
                >
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border border-emerald-500/40 bg-[var(--dp-surface-alt)] shrink-0 shadow">
                    {w.photo_url ? (
                      <img src={w.photo_url} alt={w.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-serif-bn font-bold text-xl text-[var(--dp-heading)]">
                        {w.name.slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                      <VerifiedAuthor name={w.name} tickSize={14} />
                    </div>
                    {w.genres && (
                      <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {w.genres}
                      </div>
                    )}
                    {(w.intro || w.bio) && (
                      <p className="text-xs text-[var(--dp-muted)] line-clamp-2">{w.intro || w.bio}</p>
                    )}
                  </div>
                </button>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--dp-border)]/60">
                  <button
                    type="button"
                    onClick={() => openAuthorProfileFromWriter(w)}
                    className="text-[10px] font-bold text-[var(--dp-accent-dark)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>পূর্ণ প্রোফাইল</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setEditModal({
                          entity: 'writer',
                          mode: 'edit',
                          targetId: String(w.id),
                          title: `নবীন লেখক এডিট: ${w.name}`,
                          fields: [
                            { key: 'name', label: 'লেখকের নাম *' },
                            { key: 'genres', label: 'সাহিত্য ধারা' },
                            { key: 'photo_url', label: 'ছবির URL' },
                            { key: 'works_count', label: 'প্রকাশিত রচনা সংখ্যা', type: 'number' },
                            { key: 'intro', label: 'সংক্ষিপ্ত পরিচিতি' },
                            { key: 'bio', label: 'বিস্তারিত জীবনী', type: 'textarea' },
                          ],
                          values: {
                            name: w.name,
                            genres: w.genres || '',
                            photo_url: w.photo_url || '',
                            works_count: String(w.works_count || 0),
                            intro: w.intro || '',
                            bio: w.bio || '',
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>এডিট</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSupabaseEntity('writer', String(w.id), w.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/12 text-red-600 text-[10px] font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>ডিলিট</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'contrib' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3">
            <div className="flex items-center gap-3">
              <Icon3D icon={Award} tone="gold" size="md" />
              <div>
                <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                  লেখকদের অবদান ও লেখক প্রোফাইল ({contribs.length})
                </h3>
                <p className="text-xs text-[var(--dp-muted)]">
                  প্রতিটি অবদান কার্ডে ক্লিক করলে লেখকের প্রোফাইল খুলবে, এবং এডিট/ডিলিট করা যাবে।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditModal({
                  entity: 'contrib',
                  mode: 'create',
                  targetId: '',
                  title: 'নতুন লেখকের অবদান যোগ করুন',
                  fields: [
                    { key: 'book_title', label: 'বই / রচনার শিরোনাম *' },
                    { key: 'author_name', label: 'লেখকের নাম *' },
                    { key: 'badge', label: 'ব্যাজ (যেমন: বিশেষ অবদান)' },
                    { key: 'role', label: 'পদবি / ভূমিকা' },
                    { key: 'book_cover', label: 'বইয়ের কভার URL' },
                    { key: 'author_photo', label: 'লেখকের ছবি URL' },
                    { key: 'book_link', label: 'বইয়ের লিংক' },
                    { key: 'notable', label: 'উল্লেখযোগ্য তথ্য' },
                    { key: 'bio', label: 'লেখকের পরিচিতি', type: 'textarea' },
                  ],
                  values: {
                    book_title: '',
                    author_name: '',
                    badge: 'বিশেষ অবদান',
                    role: '',
                    book_cover: '',
                    author_photo: '',
                    book_link: '',
                    notable: '',
                    bio: '',
                  },
                })
              }
              className="btn-3d-gold px-3 py-2 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন অবদান</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {contribs.map((c) => {
              const coverSrc = resolveBookCover({
                id: c.id,
                title: c.book_title || 'অবদান',
                author: c.author_name || 'লেখক',
                coverUrl: c.book_cover,
              });
              return (
                <div
                  key={c.id}
                  className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex flex-col justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => openAuthorProfileFromContrib(c)}
                    className="text-left w-full flex items-start gap-4 cursor-pointer"
                  >
                    <img
                      src={coverSrc}
                      alt={c.book_title || ''}
                      className="w-16 h-24 rounded-xl object-cover shrink-0 shadow border border-black/15"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {c.badge && (
                        <span className="inline-block px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          {c.badge}
                        </span>
                      )}
                      <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)] line-clamp-1">
                        {c.book_title || 'বিশেষ রচনা'}
                      </div>
                      <div className="flex items-center gap-2">
                        {c.author_photo && (
                          <img
                            src={c.author_photo}
                            alt={c.author_name || ''}
                            className="w-6 h-6 rounded-full object-cover border border-[var(--dp-accent)]"
                          />
                        )}
                        <span className="text-xs font-semibold text-[var(--dp-ink)]">
                          <VerifiedAuthor name={c.author_name || 'লেখক'} tickSize={12} />
                        </span>
                      </div>
                      {c.bio && (
                        <p className="text-xs text-[var(--dp-muted)] line-clamp-2">{c.bio}</p>
                      )}
                    </div>
                  </button>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--dp-border)]/60">
                    <button
                      type="button"
                      onClick={() => openAuthorProfileFromContrib(c)}
                      className="text-[10px] font-bold text-[var(--dp-accent-dark)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>লেখকের প্রোফাইল</span>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setEditModal({
                            entity: 'contrib',
                            mode: 'edit',
                            targetId: String(c.id),
                            title: `অবদান এডিট: ${c.author_name || c.book_title}`,
                            fields: [
                              { key: 'book_title', label: 'বই / রচনার শিরোনাম *' },
                              { key: 'author_name', label: 'লেখকের নাম *' },
                              { key: 'badge', label: 'ব্যাজ' },
                              { key: 'role', label: 'পদবি / ভূমিকা' },
                              { key: 'book_cover', label: 'বইয়ের কভার URL' },
                              { key: 'author_photo', label: 'লেখকের ছবি URL' },
                              { key: 'book_link', label: 'বইয়ের লিংক' },
                              { key: 'notable', label: 'উল্লেখযোগ্য তথ্য' },
                              { key: 'bio', label: 'লেখকের পরিচিতি', type: 'textarea' },
                            ],
                            values: {
                              book_title: c.book_title || '',
                              author_name: c.author_name || '',
                              badge: c.badge || '',
                              role: c.role || '',
                              book_cover: c.book_cover || '',
                              author_photo: c.author_photo || '',
                              book_link: c.book_link || '',
                              notable: c.notable || '',
                              bio: c.bio || '',
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>এডিট</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSupabaseEntity('contrib', String(c.id), c.book_title || 'অবদান')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/12 text-red-600 text-[10px] font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>ডিলিট</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* OTHER RESTORED SUPABASE LISTS: TESTIMONIALS, ANCIENT BOOKS, PROMOS, BLOG, EXCHANGE, FOUNDER */}
      {subTab === 'tm' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3">
            <div className="flex items-center gap-3">
              <Icon3D icon={MessageSquareQuote} tone="plum" size="md" />
              <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                বিদ্যমান পাঠকের রিভিউ ({testimonials.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditModal({
                  entity: 'testimonial',
                  mode: 'create',
                  targetId: '',
                  title: 'নতুন পাঠক রিভিউ যোগ করুন',
                  fields: [
                    { key: 'name', label: 'পাঠকের নাম *' },
                    { key: 'book_title', label: 'বইয়ের নাম' },
                    { key: 'rating', label: 'রেটিং (১-৫)', type: 'number' },
                    { key: 'quote', label: 'পাঠকের মতামত *', type: 'textarea' },
                  ],
                  values: { name: '', book_title: '', rating: '5', quote: '' },
                })
              }
              className="btn-3d-gold px-3 py-1.5 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন রিভিউ</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {testimonials.map((t) => (
              <div key={t.id} className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[var(--dp-heading)]">{t.name || 'পাঠক'}</span>
                  <span className="text-amber-500 text-xs">{'★'.repeat(Math.min(5, t.rating || 5))}</span>
                </div>
                <p className="text-xs text-[var(--dp-ink)] leading-relaxed">“{t.quote || t.text}”</p>
                <div className="flex items-center justify-between pt-1.5 border-t border-[var(--dp-border)]/60">
                  <div className="text-[10px] text-[var(--dp-muted)]">
                    {t.book_title ? `বই: ${t.book_title}` : ''}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEditModal({
                          entity: 'testimonial',
                          mode: 'edit',
                          targetId: String(t.id),
                          title: `রিভিউ এডিট: ${t.name || 'পাঠক'}`,
                          fields: [
                            { key: 'name', label: 'পাঠকের নাম *' },
                            { key: 'book_title', label: 'বইয়ের নাম' },
                            { key: 'rating', label: 'রেটিং (১-৫)', type: 'number' },
                            { key: 'quote', label: 'পাঠকের মতামত *', type: 'textarea' },
                          ],
                          values: {
                            name: t.name || '',
                            book_title: t.book_title || '',
                            rating: String(t.rating || 5),
                            quote: t.quote || t.text || '',
                          },
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>এডিট</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSupabaseEntity('testimonial', String(t.id), t.name || 'রিভিউ')}
                      className="px-2 py-1 rounded-lg bg-red-500/12 text-red-600 text-[10px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>ডিলিট</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'anc' && ancientBooks.length > 0 && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
          <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
            <Icon3D icon={Landmark} tone="olive" size="md" />
            <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
              প্রাচীন লাইব্রেরির বইসমূহ ({ancientBooks.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ancientBooks.map((bk) => (
              <div key={bk.id} className="p-3 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex items-center gap-3">
                <img src={resolveBookCover(bk)} alt={bk.title} className="w-11 h-16 rounded-lg object-cover shrink-0 shadow" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs truncate">{bk.title}</div>
                  <div className="text-[11px] text-[var(--dp-muted)]">
                    <VerifiedAuthor name={bk.author} tickSize={11} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'promo' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3">
            <div className="flex items-center gap-3">
              <Icon3D icon={Megaphone} tone="rose" size="md" />
              <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                সক্রিয় প্রমোশন ও লাইব্রেরি স্লাইডার ({promos.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditModal({
                  entity: 'promo',
                  mode: 'create',
                  targetId: '',
                  title: 'নতুন প্রমোশন যুক্ত করুন',
                  fields: [
                    { key: 'headline', label: 'শিরোনাম *' },
                    { key: 'badge', label: 'ব্যাজ (যেমন: বিশেষ স্লাইড)' },
                    { key: 'book_id', label: 'সংযুক্ত বইয়ের ID' },
                    { key: 'blurb', label: 'বিবরণ', type: 'textarea' },
                  ],
                  values: { headline: '', badge: 'বিশেষ স্লাইড', book_id: '', blurb: '' },
                })
              }
              className="btn-3d-gold px-3 py-1.5 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন প্রমো</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {promos.map((pr) => (
              <div key={pr.id} className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] space-y-2">
                {pr.badge && (
                  <span className="inline-block px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10px] font-bold">
                    {pr.badge}
                  </span>
                )}
                <div className="font-bold text-sm">{pr.headline || `Promo #${pr.book_id}`}</div>
                {pr.blurb && <p className="text-xs text-[var(--dp-muted)]">{pr.blurb}</p>}
                <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[var(--dp-border)]/60">
                  <button
                    type="button"
                    onClick={() =>
                      setEditModal({
                        entity: 'promo',
                        mode: 'edit',
                        targetId: String(pr.id),
                        title: `প্রমো এডিট: ${pr.headline || pr.book_id}`,
                        fields: [
                          { key: 'headline', label: 'শিরোনাম *' },
                          { key: 'badge', label: 'ব্যাজ' },
                          { key: 'book_id', label: 'বইয়ের ID' },
                          { key: 'blurb', label: 'বিবরণ', type: 'textarea' },
                        ],
                        values: {
                          headline: pr.headline || '',
                          badge: pr.badge || '',
                          book_id: pr.book_id || '',
                          blurb: pr.blurb || '',
                        },
                      })
                    }
                    className="px-2 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>এডিট</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSupabaseEntity('promo', String(pr.id), pr.headline || 'প্রমো')}
                    className="px-2 py-1 rounded-lg bg-red-500/12 text-red-600 text-[10px] font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>ডিলিট</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'blog' && sbBlogPosts.length > 0 && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
          <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
            <Icon3D icon={FileText} tone="indigo" size="md" />
            <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
              বিদ্যমান ব্লগ কমিউনিটি পোস্ট ({sbBlogPosts.length})
            </h3>
          </div>
          <div className="space-y-2">
            {sbBlogPosts.map((bp) => (
              <div key={bp.id} className="p-3 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs">{bp.title}</div>
                  <div className="text-[11px] text-[var(--dp-muted)]">{bp.author_name || 'পাঠক'}</div>
                  {bp.body && <p className="text-xs mt-1 line-clamp-2">{bp.body}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setEditModal({
                        entity: 'blog',
                        mode: 'edit',
                        targetId: String(bp.id),
                        title: `ব্লগ এডিট: ${bp.title || ''}`,
                        fields: [
                          { key: 'title', label: 'শিরোনাম *' },
                          { key: 'author_name', label: 'লেখকের নাম' },
                          { key: 'category', label: 'বিভাগ' },
                          { key: 'body', label: 'মূল লেখা', type: 'textarea' },
                        ],
                        values: {
                          title: bp.title || '',
                          author_name: bp.author_name || '',
                          category: bp.category || '',
                          body: bp.body || '',
                        },
                      })
                    }
                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSupabaseEntity('blog', String(bp.id), bp.title || 'ব্লগ')}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'xchg' && sbExchangePosts.length > 0 && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
          <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
            <Icon3D icon={Repeat2} tone="teal" size="md" />
            <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
              বিদ্যমান বই বিনিময় পোস্ট ({sbExchangePosts.length})
            </h3>
          </div>
          <div className="space-y-2">
            {sbExchangePosts.map((ep) => (
              <div key={ep.id} className="p-3 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs">{ep.title}</div>
                  <div className="text-[11px] text-[var(--dp-muted)]">{ep.author_name || 'পাঠক'}</div>
                  {ep.body && <p className="text-xs mt-1 line-clamp-2">{ep.body}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setEditModal({
                        entity: 'exchange',
                        mode: 'edit',
                        targetId: String(ep.id),
                        title: `বিনিময় পোস্ট এডিট: ${ep.title || ''}`,
                        fields: [
                          { key: 'title', label: 'বইয়ের নাম *' },
                          { key: 'author_name', label: 'পোস্টকারী' },
                          { key: 'category', label: 'ধরন / এলাকা' },
                          { key: 'body', label: 'বিস্তারিত', type: 'textarea' },
                        ],
                        values: {
                          title: ep.title || '',
                          author_name: ep.author_name || '',
                          category: ep.category || '',
                          body: ep.body || '',
                        },
                      })
                    }
                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSupabaseEntity('exchange', String(ep.id), ep.title || 'পোস্ট')}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'authapps' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
          <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
            <Icon3D icon={UserCheck} tone="sky" size="md" />
            <div>
              <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                লেখকের আবেদনসমূহ (Firestore · {fsAuthorApps.length}টি)
              </h3>
              <p className="text-xs text-[var(--dp-muted)]">
                লেখক স্টুডিও থেকে আসা সকল আবেদন সরাসরি অনুমোদন বা বাতিল করুন।
              </p>
            </div>
          </div>
          {fsAuthorApps.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--dp-muted)]">
              এখনো কোনো নতুন লেখকের আবেদন জমা পড়েনি।
            </div>
          ) : (
            <div className="space-y-3">
              {fsAuthorApps.map((app) => (
                <div
                  key={app.id}
                  className="p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                        {app.name}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--dp-accent-dark)]">
                        {AUTHOR_APP_STATUS_LABEL[app.status]}
                      </span>
                    </div>
                    {app.genres && (
                      <div className="text-[11px] text-[var(--dp-muted)]">ধারা: {app.genres}</div>
                    )}
                    <p className="text-xs text-[var(--dp-ink)] leading-relaxed">{app.bio}</p>
                    {app.sampleTitle && (
                      <div className="text-[11px] text-[var(--dp-muted)]">নমুনা লেখা: {app.sampleTitle}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await updateAuthorApplicationStatusAdmin(app.id, 'approved');
                        setFsAuthorApps((prev) =>
                          prev.map((x) => (x.id === app.id ? { ...x, status: 'approved' } : x))
                        );
                        setMsg(`«${app.name}»-এর লেখক আবেদন অনুমোদিত হয়েছে।`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>অনুমোদন</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateAuthorApplicationStatusAdmin(app.id, 'rejected');
                        setFsAuthorApps((prev) =>
                          prev.map((x) => (x.id === app.id ? { ...x, status: 'rejected' } : x))
                        );
                        setMsg(`«${app.name}»-এর আবেদন বাতিল করা হয়েছে।`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-600 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>বাতিল</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'subs' && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
          <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
            <Icon3D icon={PenTool} tone="gold" size="md" />
            <div>
              <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                লেখক স্টুডিও থেকে জমা লেখা ({fsWriterSubs.length}টি)
              </h3>
              <p className="text-xs text-[var(--dp-muted)]">
                অনুমোদন করুন অথবা এক ক্লিকে সরাসরি মূল লাইব্রেরিতে প্রকাশ করুন।
              </p>
            </div>
          </div>
          {fsWriterSubs.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--dp-muted)]">
              এখনো লেখক স্টুডিও থেকে কোনো লেখা জমা পড়েনি।
            </div>
          ) : (
            <div className="space-y-3">
              {fsWriterSubs.map((sub) => (
                <div
                  key={sub.id}
                  className="p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[var(--dp-accent-dark)]">
                        {WRITER_SUBMISSION_TARGET_LABEL[sub.target]} · {sub.kind} · {WRITER_SUBMISSION_STATUS_LABEL[sub.status]}
                      </div>
                      <h4 className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                        {sub.title}
                      </h4>
                      <div className="text-xs text-[var(--dp-muted)]">লেখক: {sub.authorName}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {sub.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await publishSubmissionToLibraryAdmin(sub);
                              setFsWriterSubs((prev) =>
                                prev.map((x) => (x.id === sub.id ? { ...x, status: 'approved' } : x))
                              );
                              await onRefreshAll();
                              setMsg(`«${sub.title}» অনুমোদিত হয়ে মূল লাইব্রেরিতে প্রকাশিত হয়েছে!`);
                            } catch (e) {
                              setErr(e instanceof Error ? e.message : 'প্রকাশ করা যায়নি');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[var(--dp-navy)] text-[#fbf7ee] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                          <span>লাইব্রেরিতে প্রকাশ</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await updateWriterSubmissionStatusAdmin(sub.id, 'approved');
                          setFsWriterSubs((prev) =>
                            prev.map((x) => (x.id === sub.id ? { ...x, status: 'approved' } : x))
                          );
                          setMsg(`«${sub.title}» অনুমোদিত হয়েছে।`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
                      >
                        অনুমোদন
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateWriterSubmissionStatusAdmin(sub.id, 'rejected', 'অনুগ্রহ করে লেখাটি পরিমার্জন করে পুনরায় জমা দিন।');
                          setFsWriterSubs((prev) =>
                            prev.map((x) => (x.id === sub.id ? { ...x, status: 'rejected' } : x))
                          );
                          setMsg(`«${sub.title}» সংশোধনের জন্য পাঠানো হয়েছে।`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold cursor-pointer"
                      >
                        সংশোধন
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, 'writer_submissions', sub.id));
                          setFsWriterSubs((prev) => prev.filter((x) => x.id !== sub.id));
                          setMsg(`«${sub.title}» মুছে ফেলা হয়েছে।`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-red-500/12 text-red-600 text-[11px] font-bold cursor-pointer"
                      >
                        ডিলিট
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--dp-ink)] line-clamp-3 whitespace-pre-line font-serif-bn">
                    {sub.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'icons' && sbSettings && Object.keys(sbSettings.icons || {}).length > 0 && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
          <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
            <Icon3D icon={ImageIcon} tone="plum" size="md" />
            <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
              বিদ্যমান লাইব্রেরি আইকন ({Object.keys(sbSettings.icons).length}টি)
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {Object.entries(sbSettings.icons).map(([k, url]) => (
              <div key={k} className="p-3 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex flex-col items-center gap-2 text-center">
                <img src={url} alt={k} className="w-12 h-12 rounded-xl object-contain" />
                <span className="text-[11px] font-bold truncate w-full">{k}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'set' && (
        <div className="space-y-5">
          {sbSettings && (
            <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
              <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
                <Icon3D icon={Settings} tone="slate" size="md" />
                <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                  বিদ্যমান পেমেন্ট ও ডেলিভারি সেটিংস
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                {[
                  { k: 'বিকাশ', v: sbSettings.bkash || 'সেট করা নেই' },
                  { k: 'নগদ', v: sbSettings.nagad || 'সেট করা নেই' },
                  { k: 'রকেট', v: sbSettings.rocket || 'সেট করা নেই' },
                  { k: 'WhatsApp', v: sbSettings.whatsapp || settings.whatsappNumber || '—' },
                  { k: 'ঢাকা চার্জ', v: `৳ ${sbSettings.deliveryDhaka}` },
                  { k: 'বাইরে চার্জ', v: `৳ ${sbSettings.deliveryOutside}` },
                ].map((row) => (
                  <div key={row.k} className="p-3 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)]">
                    <div className="text-[10px] text-[var(--dp-muted)] font-semibold">{row.k}</div>
                    <div className="font-bold text-xs mt-0.5 truncate">{row.v}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Founder Profile ("প্রতিষ্ঠাতা পরিচিতি") Editor */}
          <form
            onSubmit={handleSaveFounderProfile}
            className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4"
          >
            <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
              <Icon3D icon={Award} tone="gold" size="md" />
              <div>
                <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                  প্রতিষ্ঠাতা পরিচিতি এডিটর
                </h3>
                <p className="text-xs text-[var(--dp-muted)]">
                  লাইব্রেরির «প্রতিষ্ঠাতা পরিচিতি» পাতার সব তথ্য এখান থেকেই পরিবর্তন করুন।
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                placeholder="প্রতিষ্ঠাতার নাম"
                value={founderForm.name}
                onChange={(e) => setFounderForm({ ...founderForm, name: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)]"
              />
              <input
                type="text"
                placeholder="পদবি (যেমন: প্রতিষ্ঠাতা · মামার বই)"
                value={founderForm.designation}
                onChange={(e) => setFounderForm({ ...founderForm, designation: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)]"
              />
              <input
                type="text"
                placeholder="ছবির URL (Portrait)"
                value={founderForm.photo_url}
                onChange={(e) => setFounderForm({ ...founderForm, photo_url: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)]"
              />
              <input
                type="text"
                placeholder="কভার ব্যানার URL"
                value={founderForm.cover_url}
                onChange={(e) => setFounderForm({ ...founderForm, cover_url: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)]"
              />
              <input
                type="text"
                placeholder="শিক্ষাগত যোগ্যতা"
                value={founderForm.education}
                onChange={(e) => setFounderForm({ ...founderForm, education: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)]"
              />
              <input
                type="text"
                placeholder="আগ্রহ ও শখ"
                value={founderForm.interests}
                onChange={(e) => setFounderForm({ ...founderForm, interests: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)]"
              />
            </div>
            <textarea
              rows={2}
              placeholder="সংক্ষিপ্ত পরিচিতি"
              value={founderForm.short_bio}
              onChange={(e) => setFounderForm({ ...founderForm, short_bio: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs"
            />
            <textarea
              rows={2}
              placeholder="পাঠকদের উদ্দেশে বাণী"
              value={founderForm.message}
              onChange={(e) => setFounderForm({ ...founderForm, message: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs"
            />
            <textarea
              rows={3}
              placeholder="বিস্তারিত জীবনী"
              value={founderForm.bio}
              onChange={(e) => setFounderForm({ ...founderForm, bio: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <textarea
                rows={2}
                placeholder="ভিশন / লক্ষ্য"
                value={founderForm.vision}
                onChange={(e) => setFounderForm({ ...founderForm, vision: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)]"
              />
              <textarea
                rows={2}
                placeholder="মিশন / উদ্দেশ্য"
                value={founderForm.mission}
                onChange={(e) => setFounderForm({ ...founderForm, mission: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-3d-gold px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>প্রতিষ্ঠাতা পরিচিতি সেভ করুন</span>
            </button>
          </form>

          <FounderLinksManager
            links={founderLinks}
            onRefreshAll={onRefreshAll}
          />
        </div>
      )}

      {/* ALL OTHER 29 TABS: Instant Password-Free Firestore CRUD */}
      {subTab !== 'popular' && subTab !== 'dash' && subTab !== 'ai' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddRecord}
            className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3"
          >
            <div className="flex items-center gap-3 pb-1">
              <Icon3D icon={currentTab.icon} tone={currentTab.tone} size="md" />
              <div>
                <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                  {editingRecordId ? `${currentTab.label} এডিট করুন` : `নতুন ${currentTab.label} যুক্ত করুন`}
                </div>
                <div className="text-[11px] text-[var(--dp-muted)]">
                  সরাসরি এখানে লিখে সেভ করুন — আলাদা পাসওয়ার্ড লাগবে না।
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                type="text"
                placeholder={currentTab.titlePlaceholder || 'শিরোনাম *'}
                value={fTitle}
                onChange={(e) => setFTitle(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              {currentTab.subtitlePlaceholder && (
                <input
                  type="text"
                  placeholder={currentTab.subtitlePlaceholder}
                  value={fSubtitle}
                  onChange={(e) => setFSubtitle(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
              )}
              {currentTab.urlPlaceholder && (
                <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                  <input
                    type="text"
                    placeholder={currentTab.urlPlaceholder}
                    value={fUrl}
                    onChange={(e) => setFUrl(e.target.value)}
                    className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  {['dpost', 'icons', 'wr', 'auth', 'anc', 'contrib'].includes(currentTab.id) && (
                    <div className="flex items-center gap-2">
                      {fUrl.trim() && (
                        <img
                          src={fUrl.trim()}
                          alt="প্রিভিউ"
                          className="w-10 h-10 rounded-lg object-cover border border-[var(--dp-border)] bg-white shrink-0"
                        />
                      )}
                      <label className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] text-xs font-bold cursor-pointer hover:border-[var(--dp-accent)]">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{recordUploadBusy ? 'আপলোড হচ্ছে...' : 'গ্যালারি থেকে ছবি'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          disabled={recordUploadBusy}
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) await handleRecordImageUpload(f);
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
              {currentTab.amountPlaceholder && (
                <input
                  type="number"
                  placeholder={currentTab.amountPlaceholder}
                  value={fAmount}
                  onChange={(e) => setFAmount(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
              )}
            </div>

            {currentTab.bodyPlaceholder && (
              <textarea
                rows={3}
                placeholder={currentTab.bodyPlaceholder}
                value={fBody}
                onChange={(e) => setFBody(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={loading}
                className="btn-3d inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
              >
                {editingRecordId || currentTab.id === 'set' ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{editingRecordId ? 'আপডেট সেভ করুন' : 'সংরক্ষণ করুন'}</span>
              </button>
              {editingRecordId && (
                <button
                  type="button"
                  onClick={resetRecordForm}
                  className="px-4 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>

          <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--dp-border)] pb-2.5">
              <span className="font-bold text-sm text-[var(--dp-heading)]">
                নতুন সংযোজিত {currentTab.label} ({records.length})
              </span>
              {loading && <span className="text-xs text-[var(--dp-muted)]">লোড হচ্ছে...</span>}
            </div>

            {records.length === 0 && !loading ? (
              <div className="py-6 text-center text-xs text-[var(--dp-muted)]">
                অ্যাডমিন প্যানেল থেকে নতুন সংযোজিত আইটেমগুলো এখানে দেখাবে। উপরের ফর্ম থেকে সরাসরি যোগ করুন।
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1 scrollbar-thin">
                {records.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="font-bold text-sm text-[var(--dp-heading)] truncate">
                        {rec.title}
                      </div>
                      {rec.subtitle && (
                        <div className="text-[11px] text-[var(--dp-muted)] truncate">
                          {rec.subtitle}
                        </div>
                      )}
                      {rec.body && (
                        <p className="text-[11px] text-[var(--dp-ink)] line-clamp-2">{rec.body}</p>
                      )}
                      {Boolean(rec.amount) && (
                        <div className="text-[11px] font-bold text-[var(--dp-accent-dark)] tabular-nums">
                          পরিমাণ: {rec.amount}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {currentTab.hasStatus && (
                        <>
                          <span className="px-2 py-0.5 rounded-full bg-[var(--dp-surface-alt)] text-[10px] font-bold">
                            {rec.status === 'approved'
                              ? 'অনুমোদিত'
                              : rec.status === 'rejected'
                              ? 'বাতিল'
                              : 'অপেক্ষমাণ'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(rec.id, 'approved')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>অনুমোদন</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(rec.id, 'rejected')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>বাতিল</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecordId(rec.id);
                          setFTitle(rec.title || '');
                          setFSubtitle(rec.subtitle || '');
                          setFBody(rec.body || '');
                          setFUrl(rec.url || '');
                          setFAmount(rec.amount ? String(rec.amount) : '');
                        }}
                        className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                        title="এডিট করুন"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(rec.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                        title="মুছে ফেলুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3D CLICKABLE AUTHOR PROFILE MODAL INSIDE ADMIN PANEL */}
      {authorModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAuthorModal(null)}
        >
          <div
            className="surface-3d max-w-lg w-full max-h-[88vh] overflow-y-auto rounded-3xl border border-[var(--dp-accent)]/50 bg-[var(--dp-surface)] p-6 space-y-5 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setAuthorModal(null)}
              className="absolute top-4 right-4 p-2 rounded-xl hover:bg-[var(--dp-surface-alt)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] shrink-0 shadow-lg">
                {authorModal.photoUrl ? (
                  <img src={authorModal.photoUrl} alt={authorModal.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-serif-bn font-bold text-2xl text-[var(--dp-heading)]">
                    {authorModal.name.slice(0, 1)}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                {authorModal.badge && (
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold mb-1">
                    {authorModal.badge}
                  </span>
                )}
                <div className="flex items-center gap-1.5">
                  <h3 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)] truncate">
                    {authorModal.name}
                  </h3>
                  <VerifiedTick size={18} />
                </div>
                {authorModal.role && (
                  <p className="text-xs font-semibold text-[var(--dp-muted)] mt-0.5">
                    {authorModal.role}
                  </p>
                )}
              </div>
            </div>

            {authorModal.bio && (
              <p className="text-sm text-[var(--dp-ink)] leading-relaxed whitespace-pre-line">
                {authorModal.bio}
              </p>
            )}

            {authorModal.notable && (
              <div className="p-3 rounded-2xl bg-[var(--dp-surface-alt)] text-xs font-semibold text-[var(--dp-heading)]">
                {authorModal.notable}
              </div>
            )}

            {authorModal.links.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {authorModal.links.map((lk) => (
                  <a
                    key={lk.url}
                    href={lk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs font-semibold hover:border-[var(--dp-accent)]"
                  >
                    <Globe className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                    <span>{lk.label}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}

            {/* Books by this Author */}
            {(() => {
              const target = authorModal.name.trim().toLowerCase();
              const matchingBooks = allBooks.filter((b) =>
                b.author.trim().toLowerCase().includes(target)
              );
              if (matchingBooks.length === 0) return null;
              return (
                <div className="space-y-2.5 pt-2 border-t border-[var(--dp-border)]">
                  <div className="text-xs font-bold text-[var(--dp-heading)]">
                    প্রকাশিত বইসমূহ ({matchingBooks.length}টি)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {matchingBooks.map((mb) => (
                      <div
                        key={`am-${mb.id}`}
                        className="p-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex items-center gap-2.5"
                      >
                        <img
                          src={resolveBookCover(mb)}
                          alt={mb.title}
                          className="w-10 h-14 rounded object-cover shrink-0 shadow"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-xs line-clamp-1">{mb.title}</div>
                          <div className="text-[10px] text-[var(--dp-accent-dark)] font-semibold">
                            {mb.price > 0 ? `৳ ${mb.price}` : 'ফ্রি'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* JOINT BOOK INSPECTOR MODAL */}
      {jointModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setJointModal(null)}
        >
          <div
            className="surface-3d max-w-2xl w-full max-h-[88vh] overflow-y-auto rounded-3xl border border-[var(--dp-accent)]/50 bg-[var(--dp-surface)] p-6 space-y-5 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setJointModal(null)}
              className="absolute top-4 right-4 p-2 rounded-xl hover:bg-[var(--dp-surface-alt)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col sm:flex-row gap-5 items-start">
              <img
                src={resolveBookCover({
                  id: jointModal.id,
                  title: jointModal.title,
                  author: 'যৌথ সংকলন',
                  coverUrl: jointModal.cover,
                })}
                alt={jointModal.title}
                className="w-28 h-40 rounded-2xl object-cover shrink-0 shadow-lg border border-black/20"
              />
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300">
                    {jointModal.status || 'চলমান'}
                  </span>
                  {jointModal.genre && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--dp-surface-alt)]">
                      {jointModal.genre}
                    </span>
                  )}
                  {jointModal.deadline && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      শেষ তারিখ: {jointModal.deadline}
                    </span>
                  )}
                </div>
                <h3 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)]">
                  {jointModal.title}
                </h3>
                {jointModal.en_title && (
                  <p className="text-xs text-[var(--dp-muted)]">{jointModal.en_title}</p>
                )}
                {jointModal.theme && (
                  <p className="text-xs font-semibold text-[var(--dp-accent-dark)]">
                    থিম: {jointModal.theme}
                  </p>
                )}
                {jointModal.intro && (
                  <p className="text-sm text-[var(--dp-ink)] leading-relaxed">{jointModal.intro}</p>
                )}
              </div>
            </div>

            {jointModal.rules && (
              <div className="p-4 rounded-2xl bg-[var(--dp-surface-alt)] space-y-1">
                <div className="text-xs font-bold text-[var(--dp-heading)]">নিয়মাবলী ও শর্ত:</div>
                <p className="text-xs text-[var(--dp-ink)] whitespace-pre-line leading-relaxed">
                  {jointModal.rules}
                </p>
              </div>
            )}

            {Array.isArray(jointModal.chapters) && jointModal.chapters.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-[var(--dp-heading)]">
                  অধ্যায় তালিকা ({jointModal.chapters.length}টি)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {jointModal.chapters.map((ch, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs"
                    >
                      <div className="font-bold text-[var(--dp-heading)]">
                        {ch.no ? `${ch.no}. ` : `${idx + 1}. `}
                        {ch.name || 'অধ্যায়'}
                      </div>
                      {ch.note && (
                        <div className="text-[11px] text-[var(--dp-muted)] mt-0.5">{ch.note}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* UNIFIED 3D ENTITY EDIT / CREATE MODAL (Single Login, Instant Save) */}
      {editModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditModal(null)}
        >
          <form
            onSubmit={handleSaveEditModal}
            onClick={(e) => e.stopPropagation()}
            className="surface-3d max-w-xl w-full max-h-[88vh] overflow-y-auto rounded-3xl border border-[var(--dp-accent)]/50 bg-[var(--dp-surface)] p-6 space-y-4 relative shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setEditModal(null)}
              className="absolute top-4 right-4 p-2 rounded-xl hover:bg-[var(--dp-surface-alt)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3 pr-8">
              <Icon3D icon={Pencil} tone="gold" size="sm" />
              <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                {editModal.title}
              </h3>
            </div>

            {editModal.entity === 'book' && (
              <div className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)]/70 p-4 flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                <div className="shrink-0 flex flex-col items-center gap-1.5">
                  <div className="book-3d-wrap">
                    <div className="book-3d w-28 aspect-[2/3] rounded-r-lg overflow-hidden border border-black/20 shadow-lg bg-[#fbf7ee]">
                      <img
                        src={resolveBookCover({
                          id: editModal.targetId || 'new',
                          title: String(editModal.values.title || '').trim() || 'নতুন বইয়ের নাম',
                          author: String(editModal.values.author || '').trim() || 'শাহ সাব্বির',
                          coverUrl: String(editModal.values.coverUrl || '').trim(),
                          paletteIndex: modalCoverPalette ?? undefined,
                        })}
                        alt="কভার প্রিভিউ"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-[var(--dp-accent-dark)] text-center">
                    {String(editModal.values.coverUrl || '').trim()
                      ? 'নির্বাচিত কভার'
                      : 'লাইভ অটো-কভার'}
                  </span>
                </div>

                <div className="flex-1 w-full space-y-3">
                  <div>
                    <div className="text-xs font-bold text-[var(--dp-heading)]">
                      বইয়ের কভার (গ্যালারি বা অটো-কভার)
                    </div>
                    <p className="text-[11px] text-[var(--dp-muted)] leading-relaxed mt-0.5">
                      গ্যালারি থেকে নিজের ছবি দিন, অথবা খালি রাখুন — ওয়েবসাইট নিজেই নাম ও লেখক দিয়ে সুন্দর সিগনেচার কভার তৈরি করবে।
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer hover:opacity-95">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {modalUploadBusyKey === 'coverUrl' ? 'আপলোড হচ্ছে...' : 'গ্যালারি থেকে ছবি দিন'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                        disabled={modalUploadBusyKey !== null}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) await handleModalImageUpload('coverUrl', f);
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        const generated = generateClassicBookCoverUrl({
                          id: editModal.targetId || 'new',
                          title: String(editModal.values.title || '').trim() || 'মামার বই',
                          author: String(editModal.values.author || '').trim() || 'শাহ সাব্বির',
                          paletteIndex: modalCoverPalette ?? undefined,
                        });
                        setEditModal((prev) =>
                          prev ? { ...prev, values: { ...prev.values, coverUrl: generated } } : prev
                        );
                        setModalUploadErr('');
                        setModalUploadOk('সিগনেচার অটো-কভার তৈরি করে বসানো হয়েছে!');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--dp-accent)]/50 bg-[var(--dp-accent)]/12 text-[var(--dp-accent-dark)] text-xs font-bold cursor-pointer hover:bg-[var(--dp-accent)]/20"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>অটো-কভার তৈরি করুন</span>
                    </button>

                    {String(editModal.values.coverUrl || '').trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditModal((prev) =>
                            prev ? { ...prev, values: { ...prev.values, coverUrl: '' } } : prev
                          );
                          setModalCoverPalette(null);
                          setModalUploadOk('লাইভ অটো-কভারে ফিরিয়ে নেওয়া হয়েছে।');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-rose-500/30 text-rose-600 text-[11px] font-bold cursor-pointer hover:bg-rose-500/10"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>অটো কভারে ফিরুন</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold text-[var(--dp-muted)]">
                      অটো-কভারের রঙ বেছে নিন:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {BOOK_COVER_PALETTES.map((pal, idx) => {
                        const selected = modalCoverPalette === idx;
                        return (
                          <button
                            key={pal.label}
                            type="button"
                            title={pal.label}
                            onClick={() => {
                              setModalCoverPalette(idx);
                              setEditModal((prev) =>
                                prev ? { ...prev, values: { ...prev.values, coverUrl: '' } } : prev
                              );
                              setModalUploadErr('');
                              setModalUploadOk(`অটো-কভারের রঙ «${pal.label}» নির্বাচন করা হয়েছে।`);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${
                              selected
                                ? 'border-[var(--dp-accent)] ring-2 ring-[var(--dp-accent)]/40 bg-[var(--dp-surface)]'
                                : 'border-[var(--dp-border)] bg-[var(--dp-surface)]/80 hover:border-[var(--dp-accent)]/60'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                              style={{
                                background: `linear-gradient(180deg, ${pal.colors[0]}, ${pal.colors[1]})`,
                              }}
                            />
                            <span>{pal.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {modalUploadOk && (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                {modalUploadOk}
              </div>
            )}
            {modalUploadErr && (
              <div className="px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-300 text-xs font-semibold">
                {modalUploadErr}
              </div>
            )}

            <div className="space-y-3">
              {editModal.fields.map((fld) => {
                const val = editModal.values[fld.key];
                if (fld.type === 'checkbox') {
                  return (
                    <label key={fld.key} className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) =>
                          setEditModal({
                            ...editModal,
                            values: { ...editModal.values, [fld.key]: e.target.checked },
                          })
                        }
                      />
                      <span>{fld.label}</span>
                    </label>
                  );
                }
                if (fld.type === 'textarea') {
                  return (
                    <div key={fld.key} className="space-y-1">
                      <label className="text-[11px] font-bold text-[var(--dp-muted)]">{fld.label}</label>
                      <textarea
                        rows={3}
                        value={String(val ?? '')}
                        placeholder={fld.placeholder}
                        onChange={(e) =>
                          setEditModal({
                            ...editModal,
                            values: { ...editModal.values, [fld.key]: e.target.value },
                          })
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                      />
                    </div>
                  );
                }
                if (isImageFieldKey(fld.key)) {
                  const strVal = String(val ?? '');
                  const isBookCoverField = editModal.entity === 'book' && fld.key === 'coverUrl';
                  const previewSrc = strVal.trim()
                    ? strVal.trim()
                    : isCoverFieldKey(fld.key)
                    ? resolveBookCover({
                        id: editModal.targetId || 'new',
                        title: String(editModal.values.title || editModal.values.book_title || '').trim() || 'মামার বই',
                        author: String(editModal.values.author || editModal.values.author_name || '').trim() || 'শাহ সাব্বির',
                        paletteIndex: isBookCoverField ? (modalCoverPalette ?? undefined) : undefined,
                      })
                    : '';
                  return (
                    <div key={fld.key} className="space-y-1.5">
                      <label className="text-[11px] font-bold text-[var(--dp-muted)]">
                        {isBookCoverField ? 'কভার ছবির লিংক (ঐচ্ছিক — গ্যালারি থেকে দিলেও এখানে বসবে)' : fld.label}
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {!isBookCoverField && previewSrc && (
                          <img
                            src={previewSrc}
                            alt={fld.label}
                            className={`rounded-lg object-cover border border-[var(--dp-border)] bg-[#fbf7ee] shrink-0 ${
                              isCoverFieldKey(fld.key) ? 'w-10 h-14' : 'w-10 h-10 rounded-full'
                            }`}
                          />
                        )}
                        <input
                          type="text"
                          value={strVal}
                          placeholder={
                            fld.placeholder ||
                            (isCoverFieldKey(fld.key)
                              ? 'খালি রাখলে অটো-কভার তৈরি হবে, অথবা ছবির লিংক দিন'
                              : 'ছবির লিংক দিন বা গ্যালারি থেকে বেছে নিন')
                          }
                          onChange={(e) => {
                            if (isBookCoverField) setModalCoverPalette(null);
                            setEditModal({
                              ...editModal,
                              values: { ...editModal.values, [fld.key]: e.target.value },
                            });
                          }}
                          className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                        />
                        {!isBookCoverField && (
                          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] text-xs font-bold cursor-pointer hover:border-[var(--dp-accent)]">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {modalUploadBusyKey === fld.key ? 'আপলোড হচ্ছে...' : 'গ্যালারি থেকে ছবি'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              className="hidden"
                              disabled={modalUploadBusyKey !== null}
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) await handleModalImageUpload(fld.key, f);
                              }}
                            />
                          </label>
                        )}
                        {!isBookCoverField && strVal.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditModal({
                                ...editModal,
                                values: { ...editModal.values, [fld.key]: '' },
                              })
                            }
                            className="px-2.5 py-2 rounded-xl border border-rose-500/30 text-rose-600 text-[11px] font-bold cursor-pointer hover:bg-rose-500/10"
                          >
                            মুছুন
                          </button>
                        )}
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={fld.key} className="space-y-1">
                    <label className="text-[11px] font-bold text-[var(--dp-muted)]">{fld.label}</label>
                    <input
                      type={fld.type === 'number' ? 'number' : 'text'}
                      value={String(val ?? '')}
                      placeholder={fld.placeholder}
                      onChange={(e) =>
                        setEditModal({
                          ...editModal,
                          values: { ...editModal.values, [fld.key]: e.target.value },
                        })
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--dp-border)]">
              <button
                type="button"
                onClick={() => setEditModal(null)}
                className="px-4 py-2 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn-3d-gold px-5 py-2 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>সেভ করুন</span>
              </button>
            </div>
          </form>
        </div>
      )}
      {bookStudioOpen && (
        <BookEditorPage
          book={bookStudioTarget}
          defaultAuthor={settings.authorName || 'শাহ সাব্বির'}
          onCancel={() => {
            setBookStudioOpen(false);
            setBookStudioTarget(null);
          }}
          onSave={async (payload: BookEditorSavePayload) => {
            const { draft, resolvedCoverUrl } = payload;
            const wasEdit = Boolean(bookStudioTarget);
            if (bookStudioTarget && !bookStudioTarget.id.startsWith('sb_')) {
              await updateDoc(doc(db, 'books', bookStudioTarget.id), {
                ...buildFirestoreBookPayload(draft, resolvedCoverUrl),
                updatedAt: Date.now(),
              });
              invalidateCache('col_books_100');
            } else if (bookStudioTarget) {
              await saveEntityEdit(
                'book',
                bookStudioTarget.id.slice(3),
                buildSupabaseBookPatch(draft, resolvedCoverUrl)
              );
            } else {
              await createSupabaseOrOverrideItem(
                'book',
                buildSupabaseBookPatch(draft, resolvedCoverUrl)
              );
            }
            setBookStudioOpen(false);
            setBookStudioTarget(null);
            await onRefreshAll();
            setMsg(
              wasEdit
                ? `«${draft.title.trim()}» সফলভাবে আপডেট হয়েছে!`
                : `«${draft.title.trim()}» সফলভাবে যুক্ত হয়েছে!`
            );
          }}
        />
      )}
    </div>
  );
};
