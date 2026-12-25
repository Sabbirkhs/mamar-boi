import React, { useEffect, useState } from 'react';
import mammoth from 'mammoth';
import {
  Settings,
  Feather,
  BookOpen,
  FileText,
  Globe,
  Tv,
  Film,
  Quote as QuoteIcon,
  Image as ImageIcon,
  ShoppingBag,
  Sparkles,
  RefreshCw,
  Trash2,
  Star,
  Upload,
  RotateCcw,
  KeyRound,
  Copy,
  Check,
  Wand2,
  Flame,
  Pencil,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Blog,
  Book,
  CoverAnalysis,
  LITERARY_CATEGORIES,
  OrderItem,
  PdfCode,
  PdfCodeLog,
  PdfItem,
  Poster,
  Quote,
  RELIGION_CATEGORIES,
  RealityVideo,
  SiteSettings,
  Story,
  VideoItem,
} from '../types/dhushor';
import { auth, db, isVerifiedAdmin, User } from '../lib/firebase';
import { DEFAULT_SITE_SETTINGS } from '../lib/defaults';
import { uploadImageAsset, uploadPdfAsset } from '../lib/mediaUpload';
import { renderAiCoverBlob } from '../lib/canvasExport';
import {
  encryptSecretUrl,
  generateRandomAccessCode,
  sha256Hex,
} from '../lib/crypto';
import { invalidateAllCaches, invalidateCache } from '../lib/cache';
import {
  computeNextPopularIds,
  computeNextShowcaseIds,
  getShowcaseBooks,
  isBookInShowcase,
  isBookPopular,
  sanitizeSiteSettingsForFirestore,
} from '../lib/popularBooks';
import { resolveBookCover } from '../lib/autoCover';
import { LoginPanel } from './LoginPanel';
import {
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
import { getValidSbSession, sbAuthedUpdate } from '../lib/supabaseAuth';
import { deleteEntityItem, saveEntityEdit } from '../lib/adminOverrides';
import { ClassicAdminManager } from './ClassicAdminManager';
import { FounderLinksManager } from './FounderLinksManager';
import { Icon3D, Icon3DTone, VerifiedAuthor } from './Icon3D';

interface AdminPanelProps {
  user: User | null;
  sbUserEmail?: string;
  settings: SiteSettings;
  sbSettings?: SupabaseSiteSettings;
  stories: Story[];
  books: Book[];
  allBooks?: Book[];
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
  pdfs: PdfItem[];
  blogs: Blog[];
  quotes: Quote[];
  posters: Poster[];
  videos: VideoItem[];
  realityVideos: RealityVideo[];
  onRefreshAll: () => Promise<void>;
  onSettingsUpdated: (s: SiteSettings) => void;
  onGoogleSignIn?: () => void;
  onGoogleSignOut?: () => void;
  googleBusy?: boolean;
  authError?: string;
  authPopupHelp?: boolean;
  authDomainHelp?: boolean;
  onClearAuthError?: () => void;
}

type AdminTab =
  | 'settings'
  | 'classic'
  | 'stories'
  | 'books'
  | 'pdfs'
  | 'blogs'
  | 'videos'
  | 'reality'
  | 'quotes'
  | 'posters'
  | 'orders';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  user,
  sbUserEmail = '',
  settings,
  sbSettings,
  stories,
  books,
  allBooks,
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
  pdfs,
  blogs,
  quotes,
  posters,
  videos,
  realityVideos,
  onRefreshAll,
  onSettingsUpdated,
  onGoogleSignIn,
  onGoogleSignOut,
  googleBusy = false,
  authError = '',
  authPopupHelp = false,
  authDomainHelp = false,
  onClearAuthError,
}) => {
  const [tab, setTab] = useState<AdminTab>('settings');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [popularBusyId, setPopularBusyId] = useState('');
  const [showcaseBusyId, setShowcaseBusyId] = useState('');
  const mergedCatalog = allBooks && allBooks.length > 0 ? allBooks : books;

  // Dirty-guarded SiteSettings form
  const [settingsForm, setSettingsForm] = useState<SiteSettings>(settings);
  const [settingsDirty, setSettingsDirty] = useState(false);

  useEffect(() => {
    if (!settingsDirty) {
      setSettingsForm(settings);
    }
  }, [settings, settingsDirty]);

  // Story / Religion form
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [stKind, setStKind] = useState<'story' | 'religion'>('story');
  const [stTitle, setStTitle] = useState('');
  const [stAuthor, setStAuthor] = useState('');
  const [stCategory, setStCategory] = useState<string>(LITERARY_CATEGORIES[0]);
  const [stReligion, setStReligion] = useState<string>(RELIGION_CATEGORIES[0]);
  const [stScriptureRef, setStScriptureRef] = useState('');
  const [stExcerpt, setStExcerpt] = useState('');
  const [stContent, setStContent] = useState('');
  const [stCoverUrl, setStCoverUrl] = useState('');
  const [stGoogleDocUrl, setStGoogleDocUrl] = useState('');
  const [stFeatured, setStFeatured] = useState(true);
  const [stHeroBanner, setStHeroBanner] = useState(false);
  const [aiNote, setAiNote] = useState<CoverAnalysis | null>(null);

  // Book form
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [bkTitle, setBkTitle] = useState('');
  const [bkAuthor, setBkAuthor] = useState('');
  const [bkCategory, setBkCategory] = useState('উপন্যাস');
  const [bkPrice, setBkPrice] = useState('250');
  const [bkOrigPrice, setBkOrigPrice] = useState('320');
  const [bkPages, setBkPages] = useState('160');
  const [bkDesc, setBkDesc] = useState('');
  const [bkCoverUrl, setBkCoverUrl] = useState('');
  const [bkPdfId, setBkPdfId] = useState('');
  const [bkGoogleDocUrl, setBkGoogleDocUrl] = useState('');
  const [bkStock, setBkStock] = useState(true);
  const [bkFeatured, setBkFeatured] = useState(true);

  // PDF + Premium Secret & Code form
  const [editingPdfId, setEditingPdfId] = useState<string | null>(null);
  const [pdfTitle, setPdfTitle] = useState('');
  const [pdfAuthor, setPdfAuthor] = useState('');
  const [pdfCategory, setPdfCategory] = useState('গল্পগ্রন্থ');
  const [pdfDesc, setPdfDesc] = useState('');
  const [pdfCoverUrl, setPdfCoverUrl] = useState('');
  const [pdfAccessType, setPdfAccessType] = useState<'free' | 'premium'>('free');
  const [pdfFileUrl, setPdfFileUrl] = useState('');
  const [pdfSecretUrl, setPdfSecretUrl] = useState('');
  const [pdfCodeInput, setPdfCodeInput] = useState(() => generateRandomAccessCode());
  const [pdfPrice, setPdfPrice] = useState('100');
  const [pdfPages, setPdfPages] = useState('80');
  const [pdfSizeMb, setPdfSizeMb] = useState('');
  const [pdfAllowDownload, setPdfAllowDownload] = useState(true);
  const [pdfFeatured, setPdfFeatured] = useState(true);
  const [generatedCodeNotice, setGeneratedCodeNotice] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Lazy-loaded PDF code logs & orders
  const [codeLogs, setCodeLogs] = useState<PdfCodeLog[]>([]);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [logsLoaded, setLogsLoaded] = useState(false);

  // Blog form
  const [editingBlogId, setEditingBlogId] = useState<string | null>(null);
  const [blUrl, setBlUrl] = useState('');
  const [blTitle, setBlTitle] = useState('');
  const [blSiteName, setBlSiteName] = useState('');
  const [blAuthor, setBlAuthor] = useState('');
  const [blExcerpt, setBlExcerpt] = useState('');
  const [blContent, setBlContent] = useState('');
  const [blCoverUrl, setBlCoverUrl] = useState('');

  // Video form
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [vdUrl, setVdUrl] = useState('');
  const [vdTitle, setVdTitle] = useState('');
  const [vdChannel, setVdChannel] = useState('');
  const [vdCategory, setVdCategory] = useState('সাহিত্য আলোচনা');
  const [vdThumb, setVdThumb] = useState('');
  const [vdYoutubeId, setVdYoutubeId] = useState('');
  const [vdPlaylistId, setVdPlaylistId] = useState('');
  const [vdIsPlaylist, setVdIsPlaylist] = useState(false);
  const [vdPlaylistItems, setVdPlaylistItems] = useState<VideoItem['playlistItems']>([]);

  // Reality Documentary form
  const [editingRealityId, setEditingRealityId] = useState<string | null>(null);
  const [rvUrl, setRvUrl] = useState('');
  const [rvTitle, setRvTitle] = useState('');
  const [rvYoutubeId, setRvYoutubeId] = useState('');
  const [rvThumb, setRvThumb] = useState('');
  const [rvCategory, setRvCategory] = useState('ইতিহাস ও ঐতিহ্য');
  const [rvDuration, setRvDuration] = useState('');
  const [rvDesc, setRvDesc] = useState('');

  // Quote & Poster forms
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [qtText, setQtText] = useState('');
  const [qtAuthor, setQtAuthor] = useState('');
  const [qtSource, setQtSource] = useState('');

  const [editingPosterId, setEditingPosterId] = useState<string | null>(null);
  const [psTitle, setPsTitle] = useState('');
  const [psCaption, setPsCaption] = useState('');
  const [psImageUrl, setPsImageUrl] = useState('');

  if (!isVerifiedAdmin(user)) {
    return (
      <div className="max-w-4xl mx-auto py-4">
        <LoginPanel
          variant="admin"
          currentEmail={user?.email}
          sbEmail={sbUserEmail}
          onGoogleSignIn={() => onGoogleSignIn?.()}
          onGoogleSignOut={onGoogleSignOut}
          googleBusy={googleBusy}
          errorMsg={authError}
          suggestPopupHelp={authPopupHelp}
          suggestDomainHelp={authDomainHelp}
          onClearError={onClearAuthError}
        />
      </div>
    );
  }

  const notify = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
  };

  const fail = (err: unknown, fallback: string) => {
    setStatusMsg('');
    const raw = err instanceof Error ? err.message : fallback;
    if (/permission|insufficient/i.test(raw)) {
      const currentEmail = auth.currentUser?.email || 'লগইন নেই';
      const verified = auth.currentUser?.emailVerified ? 'verified' : 'unverified';
      setErrorMsg(
        `${fallback}: Missing or insufficient permissions. (অ্যাকাউন্ট: ${currentEmail}, ${verified})। অনুগ্রহ করে লগআউট করে পুনরায় sabibirahmed9@gmail.com Google অ্যাকাউন্ট দিয়ে লগইন করুন।`
      );
      return;
    }
    setErrorMsg(raw);
  };

  const saveSettings = async (next: SiteSettings, msg = 'সেটিংস সেভ ও লাইভ আপডেট হয়েছে!') => {
    setBusy(true);
    try {
      const payload: SiteSettings = {
        ...DEFAULT_SITE_SETTINGS,
        ...settings,
        ...next,
        assetVersion: (next.assetVersion || settings.assetVersion || 1) + 1,
        updatedAt: Date.now(),
      };
      const cleanPayload = sanitizeSiteSettingsForFirestore(payload);
      await setDoc(doc(db, 'site_settings', 'main'), cleanPayload);
      invalidateCache('doc_site_settings_main');
      setSettingsDirty(false);
      setSettingsForm(payload);
      onSettingsUpdated(payload);
      notify(msg);
    } catch (err) {
      fail(err, 'সেটিংস সেভ করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleImageUploadImmediate = async (
    file: File,
    field: 'authorAvatarUrl' | 'heroBannerUrl'
  ) => {
    setBusy(true);
    try {
      const url = await uploadImageAsset(file);
      const updated: SiteSettings = { ...settingsForm, [field]: url };
      await saveSettings(
        updated,
        field === 'authorAvatarUrl'
          ? 'লেখকের ছবি আপলোড ও লাইভ আপডেট হয়েছে!'
          : 'হিরো ব্যানার আপলোড ও লাইভ আপডেট হয়েছে!'
      );
    } catch (err) {
      fail(err, 'ছবি আপলোড ব্যর্থ হয়েছে');
      setBusy(false);
    }
  };

  const handleResetDefaultImage = async (field: 'authorAvatarUrl' | 'heroBannerUrl') => {
    const defUrl =
      field === 'authorAvatarUrl'
        ? DEFAULT_SITE_SETTINGS.authorAvatarUrl
        : DEFAULT_SITE_SETTINGS.heroBannerUrl;
    const updated: SiteSettings = { ...settingsForm, [field]: defUrl };
    await saveSettings(updated, 'ডিফল্ট ছবিতে রিসেট ও লাইভ আপডেট হয়েছে!');
  };

  const handleDocxImport = async (file: File) => {
    try {
      if (file.name.toLowerCase().endsWith('.docx')) {
        const buf = await file.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer: buf });
        setStContent(res.value.trim());
      } else {
        const txt = await file.text();
        setStContent(txt.trim());
      }
      if (!stTitle) {
        setStTitle(file.name.replace(/\.(docx|txt)$/i, ''));
      }
      notify('ফাইল থেকে লেখা ইমপোর্ট সম্পন্ন হয়েছে!');
    } catch (err) {
      fail(err, 'ফাইল ইমপোর্ট করা যায়নি');
    }
  };

  const runAiCoverStudio = async (params: {
    title: string;
    content: string;
    category: string;
    author: string;
    onCoverUrl: (url: string) => void;
  }) => {
    if (!params.title.trim()) {
      setErrorMsg('AI কভার তৈরির আগে শিরোনাম লিখুন।');
      return;
    }
    setBusy(true);
    try {
      const token = await user!.getIdToken();
      const resp = await fetch('/api/generate-cover-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: params.title,
          content: params.content,
          category: params.category,
        }),
      });
      const data = (await resp.json()) as CoverAnalysis & { error?: string };
      if (!resp.ok || data.error) {
        throw new Error(data.error || 'AI কভার বিশ্লেষণ ব্যর্থ হয়েছে');
      }
      setAiNote(data);
      const blob = await renderAiCoverBlob({
        title: params.title,
        author: params.author || settings.authorName || 'শাহ সাব্বির',
        category: params.category,
        analysis: data,
      });
      const uploadedUrl = await uploadImageAsset(blob);
      params.onCoverUrl(uploadedUrl);
      notify(`AI কভার তৈরি ও আপলোড হয়েছে (থিম: ${data.theme})`);
    } catch (err) {
      fail(err, 'AI কভার জেনারেট ব্যর্থ হয়েছে');
    } finally {
      setBusy(false);
    }
  };

  const resetStoryForm = () => {
    setEditingStoryId(null);
    setStTitle('');
    setStAuthor('');
    setStExcerpt('');
    setStContent('');
    setStCoverUrl('');
    setStGoogleDocUrl('');
    setStScriptureRef('');
    setStHeroBanner(false);
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stTitle.trim() || !stContent.trim()) {
      setErrorMsg('শিরোনাম ও মূল লেখা আবশ্যক।');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: stTitle.trim(),
        author: stAuthor.trim() || settings.authorName || 'শাহ সাব্বির',
        category: stKind === 'religion' ? stReligion : stCategory,
        kind: stKind,
        religionName: stKind === 'religion' ? stReligion : '',
        scriptureRef: stKind === 'religion' ? stScriptureRef.trim() : '',
        excerpt: stExcerpt.trim() || stContent.trim().slice(0, 160),
        content: stContent.trim(),
        coverUrl: stCoverUrl.trim(),
        googleDocUrl: stGoogleDocUrl.trim(),
        featured: stFeatured,
      };
      let targetId = editingStoryId;
      if (editingStoryId) {
        await updateDoc(doc(db, 'stories', editingStoryId), {
          ...payload,
          updatedAt: Date.now(),
        });
      } else {
        const newStoryRef = await addDoc(collection(db, 'stories'), {
          ...payload,
          likes: 0,
          createdAt: Date.now(),
        });
        targetId = newStoryRef.id;
      }
      if (stHeroBanner && targetId) {
        const nextHeroIds = Array.from(
          new Set([targetId, ...(settings.heroStoryIds || [])])
        ).slice(0, 20);
        const nextSettings: SiteSettings = {
          ...settings,
          heroStoryIds: nextHeroIds,
          assetVersion: (settings.assetVersion || 1) + 1,
          updatedAt: Date.now(),
        };
        await setDoc(
          doc(db, 'site_settings', 'main'),
          sanitizeSiteSettingsForFirestore({ ...DEFAULT_SITE_SETTINGS, ...nextSettings })
        );
        invalidateCache('doc_site_settings_main');
        onSettingsUpdated(nextSettings);
      }
      invalidateCache('col_stories_100');
      const wasEdit = Boolean(editingStoryId);
      resetStoryForm();
      await onRefreshAll();
      notify(
        wasEdit
          ? 'লেখাটি সফলভাবে আপডেট হয়েছে!'
          : stHeroBanner
          ? 'নতুন লেখা প্রকাশিত হয়েছে এবং হিরো ব্যানারে যুক্ত হয়েছে!'
          : 'নতুন লেখা সফলভাবে প্রকাশিত হয়েছে!'
      );
    } catch (err) {
      fail(err, 'লেখা প্রকাশ/আপডেট করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const resetBookForm = () => {
    setEditingBookId(null);
    setBkTitle('');
    setBkAuthor('');
    setBkCategory('উপন্যাস');
    setBkPrice('250');
    setBkOrigPrice('320');
    setBkPages('160');
    setBkDesc('');
    setBkCoverUrl('');
    setBkPdfId('');
    setBkGoogleDocUrl('');
    setBkStock(true);
    setBkFeatured(true);
  };

  const handlePublishBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkTitle.trim()) {
      setErrorMsg('বইয়ের নাম আবশ্যক।');
      return;
    }
    setBusy(true);
    try {
      const resolvedAuthor = bkAuthor.trim() || 'শাহ সাব্বির';
      if (editingBookId && editingBookId.startsWith('sb_')) {
        const sbId = editingBookId.slice(3);
        const priceNum = Number(bkPrice) || 0;
        const origNum = Number(bkOrigPrice) || 0;
        await saveEntityEdit('book', sbId, {
          title: bkTitle.trim(),
          author: resolvedAuthor,
          author_name: resolvedAuthor,
          category: bkCategory.trim() || 'উপন্যাস',
          description: bkDesc.trim(),
          cover_url: bkCoverUrl.trim(),
          cover_thumb: bkCoverUrl.trim(),
          price: origNum > priceNum ? origNum : priceNum,
          sale_price: origNum > priceNum ? priceNum : 0,
          mode: priceNum <= 0 ? 'free' : 'paid',
          page_count: Number(bkPages) || 0,
          stock: bkStock ? 10 : 0,
          is_popular: bkFeatured,
        });
      } else if (editingBookId) {
        await updateDoc(doc(db, 'books', editingBookId), {
          title: bkTitle.trim(),
          author: resolvedAuthor,
          category: bkCategory.trim() || 'উপন্যাস',
          description: bkDesc.trim(),
          coverUrl: bkCoverUrl.trim(),
          price: Number(bkPrice) || 0,
          originalPrice: Number(bkOrigPrice) || 0,
          pages: Number(bkPages) || 0,
          stock: bkStock,
          featured: bkFeatured,
          pdfId: bkPdfId.trim(),
          googleDocUrl: bkGoogleDocUrl.trim(),
          updatedAt: Date.now(),
        });
        invalidateCache('col_books_100');
      } else {
        await addDoc(collection(db, 'books'), {
          title: bkTitle.trim(),
          author: resolvedAuthor,
          category: bkCategory.trim() || 'উপন্যাস',
          description: bkDesc.trim(),
          coverUrl: bkCoverUrl.trim(),
          price: Number(bkPrice) || 0,
          originalPrice: Number(bkOrigPrice) || 0,
          pages: Number(bkPages) || 0,
          stock: bkStock,
          featured: bkFeatured,
          pdfId: bkPdfId.trim(),
          googleDocUrl: bkGoogleDocUrl.trim(),
          createdAt: Date.now(),
        });
        invalidateCache('col_books_100');
      }
      const wasEdit = Boolean(editingBookId);
      resetBookForm();
      await onRefreshAll();
      notify(wasEdit ? `বই আপডেট হয়েছে (লেখক: ${resolvedAuthor})!` : `বই প্রকাশিত হয়েছে (লেখক: ${resolvedAuthor})!`);
    } catch (err) {
      fail(err, 'বই প্রকাশ/আপডেট করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const resetPdfForm = () => {
    setEditingPdfId(null);
    setPdfTitle('');
    setPdfAuthor('');
    setPdfDesc('');
    setPdfCoverUrl('');
    setPdfFileUrl('');
    setPdfSecretUrl('');
    setPdfCodeInput(generateRandomAccessCode());
  };

  const handlePublishPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfTitle.trim()) {
      setErrorMsg('পিডিএফ বইয়ের নাম দিন।');
      return;
    }
    if (!editingPdfId && pdfAccessType === 'free' && !pdfFileUrl.trim()) {
      setErrorMsg('ফ্রি পিডিএফের ফাইল আপলোড বা লিংক দিন।');
      return;
    }
    if (!editingPdfId && pdfAccessType === 'premium' && (!pdfSecretUrl.trim() || !pdfCodeInput.trim())) {
      setErrorMsg('প্রিমিয়াম পিডিএফের গোপন ফাইল লিংক ও অ্যাক্সেস কোড আবশ্যক।');
      return;
    }

    setBusy(true);
    try {
      let targetPdfId = editingPdfId;
      if (editingPdfId) {
        const patch: Record<string, unknown> = {
          title: pdfTitle.trim(),
          author: pdfAuthor.trim() || settings.authorName || 'শাহ সাব্বির',
          category: pdfCategory.trim() || 'বই',
          description: pdfDesc.trim(),
          coverUrl: pdfCoverUrl.trim(),
          accessType: pdfAccessType,
          price: pdfAccessType === 'premium' ? Number(pdfPrice) || 0 : 0,
          pages: Number(pdfPages) || 0,
          fileSizeMb: pdfSizeMb.trim(),
          allowDownload: pdfAllowDownload,
          featured: pdfFeatured,
          updatedAt: Date.now(),
        };
        if (pdfAccessType === 'free' && pdfFileUrl.trim()) {
          patch.fileUrl = pdfFileUrl.trim();
        }
        await updateDoc(doc(db, 'pdfs', editingPdfId), patch);
      } else {
        const pdfRef = await addDoc(collection(db, 'pdfs'), {
          title: pdfTitle.trim(),
          author: pdfAuthor.trim() || settings.authorName || 'শাহ সাব্বির',
          category: pdfCategory.trim() || 'বই',
          description: pdfDesc.trim(),
          coverUrl: pdfCoverUrl.trim(),
          accessType: pdfAccessType,
          fileUrl: pdfAccessType === 'free' ? pdfFileUrl.trim() : '',
          price: pdfAccessType === 'premium' ? Number(pdfPrice) || 0 : 0,
          pages: Number(pdfPages) || 0,
          fileSizeMb: pdfSizeMb.trim(),
          allowDownload: pdfAllowDownload,
          featured: pdfFeatured,
          createdAt: Date.now(),
        });
        targetPdfId = pdfRef.id;
      }

      if (pdfAccessType === 'premium' && pdfSecretUrl.trim() && pdfCodeInput.trim() && targetPdfId) {
        const plainCode = pdfCodeInput.trim();
        const codeHash = await sha256Hex(plainCode);
        const { encryptedUrl, iv } = await encryptSecretUrl(pdfSecretUrl.trim(), plainCode);

        await setDoc(doc(db, 'pdf_secrets', targetPdfId), {
          pdfId: targetPdfId,
          encryptedUrl,
          iv,
          updatedAt: Date.now(),
        });

        await setDoc(doc(db, 'pdf_codes', codeHash), {
          pdfId: targetPdfId,
          pdfTitle: pdfTitle.trim(),
          label: 'প্রাথমিক ক্রেতা কোড',
          active: true,
          maxUses: 50,
          usedCount: 0,
          createdAt: Date.now(),
        } as Omit<PdfCode, 'id'>);

        setGeneratedCodeNotice(plainCode);
      }

      invalidateCache('col_pdfs_100');
      const wasEdit = Boolean(editingPdfId);
      resetPdfForm();
      await onRefreshAll();
      notify(wasEdit ? 'পিডিএফ তথ্য আপডেট করা হয়েছে!' : 'পিডিএফ সফলভাবে সংরক্ষণ করা হয়েছে!');
    } catch (err) {
      fail(err, 'পিডিএফ সংরক্ষণ ব্যর্থ হয়েছে');
    } finally {
      setBusy(false);
    }
  };

  const loadCodeLogsLazy = async () => {
    setBusy(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'pdf_code_logs'), orderBy('redeemedAt', 'desc'), limit(40))
      );
      setCodeLogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PdfCodeLog, 'id'>) })));
      setLogsLoaded(true);
    } catch (err) {
      fail(err, 'কোড লগ লোড করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const loadOrdersLazy = async () => {
    setBusy(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(40))
      );
      setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderItem, 'id'>) })));
      setOrdersLoaded(true);
    } catch (err) {
      fail(err, 'অর্ডার তালিকা লোড করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleFetchBlogMeta = async () => {
    if (!blUrl.trim()) return;
    setBusy(true);
    try {
      const resp = await fetch(`/api/blog-meta?url=${encodeURIComponent(blUrl.trim())}`);
      const data = await resp.json();
      if (!resp.ok || data.error) throw new Error(data.error || 'ব্লগ পড়া যায়নি');
      setBlTitle(data.title || '');
      setBlSiteName(data.siteName || '');
      setBlAuthor(data.author || '');
      setBlExcerpt(data.excerpt || '');
      setBlCoverUrl(data.coverUrl || '');
      setBlContent(data.content || '');
      notify('ব্লগের মেটাডেটা ও মূল লেখা অটো-লোড হয়েছে!');
    } catch (err) {
      fail(err, 'ব্লগ মেটাডেটা আনা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleFetchYoutubeMeta = async (target: 'video' | 'reality') => {
    const raw = target === 'video' ? vdUrl.trim() : rvUrl.trim();
    if (!raw) return;
    setBusy(true);
    try {
      const resp = await fetch(`/api/youtube-meta?url=${encodeURIComponent(raw)}`);
      const data = await resp.json();
      if (!resp.ok || data.error) throw new Error(data.error || 'ইউটিউব তথ্য আনা যায়নি');
      if (target === 'video') {
        setVdTitle(data.title || '');
        setVdChannel(data.channelName || '');
        setVdThumb(data.thumbnailUrl || '');
        setVdYoutubeId(data.youtubeId || '');
        setVdPlaylistId(data.playlistId || '');
        setVdIsPlaylist(Boolean(data.isPlaylist));
        setVdPlaylistItems(data.playlistItems || []);
      } else {
        setRvTitle(data.title || '');
        setRvYoutubeId(data.youtubeId || '');
        setRvThumb(data.thumbnailUrl || '');
      }
      notify('ইউটিউব তথ্য স্বয়ংক্রিয়ভাবে লোড হয়েছে!');
    } catch (err) {
      fail(err, 'ইউটিউব তথ্য আনা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDoc = async (col: string, id: string) => {
    setBusy(true);
    try {
      await deleteDoc(doc(db, col, id));
      invalidateCache(`col_${col}_100`);
      await onRefreshAll();
      notify('আইটেম মুছে ফেলা হয়েছে।');
    } catch (err) {
      fail(err, 'মুছে ফেলা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFeatured = async (col: string, id: string, current: boolean) => {
    setBusy(true);
    try {
      await updateDoc(doc(db, col, id), { featured: !current, updatedAt: Date.now() });
      invalidateCache(`col_${col}_100`);
      await onRefreshAll();
      notify('ফিচার্ড স্ট্যাটাস আপডেট হয়েছে!');
    } catch (err) {
      fail(err, 'আপডেট করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePopularBook = async (book: Book) => {
    setPopularBusyId(book.id);
    try {
      const nextIds = computeNextPopularIds(mergedCatalog, settings.popularBookIds, book.id);
      const nextSettings: SiteSettings = {
        ...settings,
        popularBookIds: nextIds,
        assetVersion: (settings.assetVersion || 1) + 1,
        updatedAt: Date.now(),
      };
      await setDoc(
        doc(db, 'site_settings', 'main'),
        sanitizeSiteSettingsForFirestore({ ...DEFAULT_SITE_SETTINGS, ...nextSettings })
      );
      invalidateCache('doc_site_settings_main');
      setSettingsForm(nextSettings);
      onSettingsUpdated(nextSettings);

      const nowPopular = nextIds.includes(book.id);
      if (book.id.startsWith('sb_')) {
        const sbId = book.id.slice(3);
        await saveEntityEdit('book', sbId, { is_popular: nowPopular }).catch(() => null);
      } else {
        await updateDoc(doc(db, 'books', book.id), {
          featured: nowPopular,
          updatedAt: Date.now(),
        }).catch(() => null);
        invalidateCache('col_books_100');
      }

      notify(
        nowPopular
          ? `«${book.title}» জনপ্রিয় বই হিসেবে যুক্ত করা হয়েছে!`
          : `«${book.title}» থেকে জনপ্রিয় ট্যাগ মুছে ফেলা হয়েছে।`
      );
    } catch (err) {
      fail(err, 'জনপ্রিয় বই আপডেট করা যায়নি');
    } finally {
      setPopularBusyId('');
    }
  };

  const handleToggleShowcaseBook = async (book: Book) => {
    setShowcaseBusyId(book.id);
    try {
      const nextShowcaseIds = computeNextShowcaseIds(
        mergedCatalog,
        settings.popularBookIds,
        settings.showcaseBookIds,
        book.id
      );
      const nextSettings: SiteSettings = {
        ...settings,
        showcaseBookIds: nextShowcaseIds,
        assetVersion: (settings.assetVersion || 1) + 1,
        updatedAt: Date.now(),
      };
      await setDoc(
        doc(db, 'site_settings', 'main'),
        sanitizeSiteSettingsForFirestore({ ...DEFAULT_SITE_SETTINGS, ...nextSettings })
      );
      invalidateCache('doc_site_settings_main');
      setSettingsForm(nextSettings);
      onSettingsUpdated(nextSettings);
      const nowSelected = nextShowcaseIds.includes(book.id);
      notify(
        nowSelected
          ? `«${book.title}» হোমপেজ «নির্বাচিত সংস্করণ»-এ যুক্ত হয়েছে!`
          : `«${book.title}» হোমপেজ «নির্বাচিত সংস্করণ» থেকে সরানো হয়েছে।`
      );
    } catch (err) {
      fail(err, 'নির্বাচিত সংস্করণ আপডেট করা যায়নি');
    } finally {
      setShowcaseBusyId('');
    }
  };

  const handleToggleHeroStory = async (story: Story) => {
    setBusy(true);
    try {
      const current = settings.heroStoryIds || [];
      const exists = current.includes(story.id);
      const nextHeroIds = exists
        ? current.filter((id) => id !== story.id)
        : [story.id, ...current].slice(0, 20);
      const nextSettings: SiteSettings = {
        ...settings,
        heroStoryIds: nextHeroIds,
        assetVersion: (settings.assetVersion || 1) + 1,
        updatedAt: Date.now(),
      };
      await setDoc(
        doc(db, 'site_settings', 'main'),
        sanitizeSiteSettingsForFirestore({ ...DEFAULT_SITE_SETTINGS, ...nextSettings })
      );
      invalidateCache('doc_site_settings_main');
      setSettingsForm(nextSettings);
      onSettingsUpdated(nextSettings);
      notify(
        exists
          ? `«${story.title}» হিরো ব্যানার থেকে সরানো হয়েছে।`
          : `«${story.title}» হিরো ব্যানারে যুক্ত করা হয়েছে!`
      );
    } catch (err) {
      fail(err, 'হিরো ব্যানার আপডেট করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: Icon3DTone;
  }> = [
    { id: 'settings', label: 'সেটিংস ও ছবি', icon: Settings, tone: 'slate' },
    { id: 'classic', label: 'মূল ৩২টি ট্যাব ও জনপ্রিয় বই', icon: Flame, tone: 'amber' },
    { id: 'stories', label: 'সাহিত্য ও বিশ্বধর্ম', icon: Feather, tone: 'indigo' },
    { id: 'books', label: 'বই ও দোকান', icon: BookOpen, tone: 'gold' },
    { id: 'pdfs', label: 'পিডিএফ ও কোড', icon: FileText, tone: 'teal' },
    { id: 'blogs', label: 'এক্সটারনাল ব্লগ', icon: Globe, tone: 'sky' },
    { id: 'videos', label: 'ভিডিও ও প্লেলিস্ট', icon: Tv, tone: 'crimson' },
    { id: 'reality', label: 'ডকুমেন্টারি', icon: Film, tone: 'navy' },
    { id: 'quotes', label: 'উক্তি', icon: QuoteIcon, tone: 'plum' },
    { id: 'posters', label: 'পোস্টার', icon: ImageIcon, tone: 'rose' },
    { id: 'orders', label: 'অর্ডারসমূহ', icon: ShoppingBag, tone: 'emerald' },
  ];

  return (
    <div className="space-y-6">
      {/* Admin Header */}
      <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-serif-bn">অ্যাডমিন কন্ট্রোল প্যানেল</h2>
          <p className="text-xs text-[var(--dp-muted)]">
            লগইনকৃত অ্যাডমিন: {user?.email} • কোটা-সাশ্রয়ী ক্যাশ ও লাইভ আপডেট সক্রিয়
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('classic')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)] text-xs font-bold hover:opacity-90 cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <span>জনপ্রিয় বই ও ৩২টি ট্যাব</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              invalidateAllCaches();
              await onRefreshAll();
              notify('সব ক্যাশ পরিষ্কার করে নতুন ডেটা আনা হয়েছে!');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>সব ডেটা রিফ্রেশ করুন</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* 3D Tactile Admin Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                if (t.id === 'orders' && !ordersLoaded) loadOrdersLazy();
              }}
              className={`tile-3d group inline-flex items-center gap-2 px-3 py-2 rounded-2xl text-xs font-bold cursor-pointer border ${
                active
                  ? 'bg-[var(--dp-navy)] text-[#fbf7ee] border-[var(--dp-accent)]'
                  : 'border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)]'
              }`}
            >
              <Icon3D icon={t.icon} tone={t.tone} size="sm" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SITE SETTINGS + LIVE HERO & PROFILE UPLOAD/RESET */}
      {tab === 'settings' && (
        <div className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Author Avatar Upload & Reset */}
            <div className="p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] space-y-3">
              <div className="font-bold text-sm">লেখকের প্রোফাইল ছবি (লাইভ আপডেট)</div>
              <div className="flex items-center gap-4">
                <img
                  key={`adm-avatar-${settings.assetVersion}`}
                  src={settingsForm.authorAvatarUrl}
                  alt="Author"
                  className="w-16 h-16 rounded-2xl object-cover border border-[var(--dp-border)] bg-white"
                />
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#101a36] text-white text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>নতুন ছবি আপলোড</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUploadImmediate(f, 'authorAvatarUrl');
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleResetDefaultImage('authorAvatarUrl')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ডিফল্ট রিসেট</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Hero Cover Upload & Reset */}
            <div className="p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] space-y-3">
              <div className="font-bold text-sm">হিরো কভার ব্যানার (লাইভ আপডেট)</div>
              <div className="flex items-center gap-4">
                <img
                  key={`adm-hero-${settings.assetVersion}`}
                  src={settingsForm.heroBannerUrl}
                  alt="Hero"
                  className="w-24 h-16 rounded-xl object-cover border border-[var(--dp-border)] bg-[#101a36]"
                />
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#101a36] text-white text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>ব্যানার আপলোড</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUploadImmediate(f, 'heroBannerUrl');
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleResetDefaultImage('heroBannerUrl')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ডিফল্ট রিসেট</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveSettings(settingsForm);
            }}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            <input
              type="text"
              placeholder="লেখকের নাম"
              value={settingsForm.authorName}
              onChange={(e) => {
                setSettingsDirty(true);
                setSettingsForm({ ...settingsForm, authorName: e.target.value });
              }}
              className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <input
              type="text"
              placeholder="লেখকের পদবি / পরিচিতি শিরোনাম"
              value={settingsForm.authorTitle}
              onChange={(e) => {
                setSettingsDirty(true);
                setSettingsForm({ ...settingsForm, authorTitle: e.target.value });
              }}
              className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <input
              type="text"
              placeholder="হিরো শিরোনাম"
              value={settingsForm.heroTitle}
              onChange={(e) => {
                setSettingsDirty(true);
                setSettingsForm({ ...settingsForm, heroTitle: e.target.value });
              }}
              className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <input
              type="text"
              placeholder="হিরো উপ-শিরোনাম"
              value={settingsForm.heroSubtitle}
              onChange={(e) => {
                setSettingsDirty(true);
                setSettingsForm({ ...settingsForm, heroSubtitle: e.target.value });
              }}
              className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <textarea
              rows={3}
              placeholder="লেখকের সংক্ষিপ্ত জীবনী"
              value={settingsForm.authorBio}
              onChange={(e) => {
                setSettingsDirty(true);
                setSettingsForm({ ...settingsForm, authorBio: e.target.value });
              }}
              className="md:col-span-2 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <input
              type="text"
              placeholder="Facebook URL"
              value={settingsForm.facebookUrl}
              onChange={(e) => {
                setSettingsDirty(true);
                setSettingsForm({ ...settingsForm, facebookUrl: e.target.value });
              }}
              className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <input
              type="text"
              placeholder="YouTube URL"
              value={settingsForm.youtubeUrl}
              onChange={(e) => {
                setSettingsDirty(true);
                setSettingsForm({ ...settingsForm, youtubeUrl: e.target.value });
              }}
              className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <input
              type="text"
              placeholder="WhatsApp নম্বর (যেমন 88017...)"
              value={settingsForm.whatsappNumber}
              onChange={(e) => {
                setSettingsDirty(true);
                setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value });
              }}
              className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="ঢাকা ডেলিভারি"
                value={settingsForm.dhakaDeliveryFee}
                onChange={(e) => {
                  setSettingsDirty(true);
                  setSettingsForm({
                    ...settingsForm,
                    dhakaDeliveryFee: Number(e.target.value) || 0,
                  });
                }}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="number"
                placeholder="বাইরে ডেলিভারি"
                value={settingsForm.outsideDhakaDeliveryFee}
                onChange={(e) => {
                  setSettingsDirty(true);
                  setSettingsForm({
                    ...settingsForm,
                    outsideDhakaDeliveryFee: Number(e.target.value) || 0,
                  });
                }}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            </div>

            <div className="md:col-span-2 flex items-center justify-between pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={settingsForm.verifiedAuthor}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setSettingsForm({ ...settingsForm, verifiedAuthor: e.target.checked });
                  }}
                />
                <span>ভেরিফাইড লেখক ব্যাজ দেখান</span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-[#9a6b24] text-white font-bold text-sm cursor-pointer"
              >
                সেটিংস সেভ করুন
              </button>
            </div>
          </form>

          <FounderLinksManager
            links={founderLinks}
            onRefreshAll={onRefreshAll}
          />
        </div>
      )}

      {/* TAB 2: STORIES & WORLD RELIGIONS + .DOCX IMPORT + AI COVER STUDIO */}
      {tab === 'stories' && (
        <div className="space-y-6">
          <form
            onSubmit={handlePublishStory}
            className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-lg">
                {editingStoryId ? 'সাহিত্য / বিশ্বধর্ম নোট এডিট করুন' : 'নতুন সাহিত্য বা বিশ্বধর্ম নোট প্রকাশ'}
              </h3>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>.docx / .txt ইমপোর্ট</span>
                <input
                  type="file"
                  accept=".docx,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleDocxImport(f);
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={stKind}
                onChange={(e) => setStKind(e.target.value as 'story' | 'religion')}
                className="px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              >
                <option value="story">সাহিত্য বিভাগ</option>
                <option value="religion">বিশ্বধর্ম কর্নার</option>
              </select>

              {stKind === 'story' ? (
                <select
                  value={stCategory}
                  onChange={(e) => setStCategory(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                >
                  {LITERARY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={stReligion}
                  onChange={(e) => setStReligion(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                >
                  {RELIGION_CATEGORIES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}

              <input
                type="text"
                placeholder={`লেখক (খালি রাখলে ${settings.authorName})`}
                value={stAuthor}
                onChange={(e) => setStAuthor(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            </div>

            <input
              type="text"
              placeholder="শিরোনাম *"
              value={stTitle}
              onChange={(e) => setStTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />

            {stKind === 'religion' && (
              <input
                type="text"
                placeholder="যাচাইকৃত ধর্মগ্রন্থ / তথ্যসূত্র (যেমন: সূরা আল-বাকারা, আয়াত ২৫৫)"
                value={stScriptureRef}
                onChange={(e) => setStScriptureRef(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            )}

            <input
              type="text"
              placeholder="Google Docs লিংক (ঐচ্ছিক - Read-only প্রিভিউ ও .txt এক্সপোর্টের জন্য)"
              value={stGoogleDocUrl}
              onChange={(e) => setStGoogleDocUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />

            <textarea
              rows={2}
              placeholder="সংক্ষিপ্ত সারমর্ম (ঐচ্ছিক)"
              value={stExcerpt}
              onChange={(e) => setStExcerpt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[var(--dp-heading)]">
                সরাসরি এখানেই লিখুন ও প্রকাশ করুন (Google Docs ছাড়াই):
              </div>
              <textarea
                rows={8}
                placeholder="আপনার সম্পূর্ণ গল্প, কবিতা বা ধর্মীয় নোট সরাসরি এখানে লিখুন (অথবা .docx ইমপোর্ট করুন) *"
                value={stContent}
                onChange={(e) => setStContent(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAiCoverStudio({
                    title: stTitle,
                    content: stContent || stExcerpt,
                    category: stKind === 'religion' ? stReligion : stCategory,
                    author: stAuthor || settings.authorName,
                    onCoverUrl: setStCoverUrl,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>AI কভার তৈরি করুন</span>
              </button>

              {stCoverUrl && (
                <img
                  src={stCoverUrl}
                  alt="Cover preview"
                  className="w-10 h-14 rounded object-cover border"
                />
              )}

              <label className="inline-flex items-center gap-1.5 text-xs font-semibold ml-auto">
                <input
                  type="checkbox"
                  checked={stFeatured}
                  onChange={(e) => setStFeatured(e.target.checked)}
                />
                <span>নির্বাচিত (Featured)</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                <input
                  type="checkbox"
                  checked={stHeroBanner}
                  onChange={(e) => setStHeroBanner(e.target.checked)}
                />
                <span>হিরো ব্যানারে যুক্ত করুন</span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="btn-3d-gold px-6 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer"
              >
                {editingStoryId ? 'আপডেট সেভ করুন' : 'প্রকাশ করুন'}
              </button>
              {editingStoryId && (
                <button
                  type="button"
                  onClick={resetStoryForm}
                  className="px-4 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>

            {aiNote && (
              <div className="p-3 rounded-xl bg-[var(--dp-surface-alt)] text-xs">
                <strong>AI বিশ্লেষণ:</strong> থিম: {aiNote.theme} • মেজাজ: {aiNote.mood} •{' '}
                {aiNote.characterSummary}
              </div>
            )}
          </form>

          <div className="space-y-2.5">
            {stories.map((s) => {
              const inHero = (settings.heroStoryIds || []).includes(s.id);
              return (
                <div
                  key={s.id}
                  className="surface-3d p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm truncate">{s.title}</div>
                    <div className="text-xs text-[var(--dp-muted)] flex flex-wrap items-center gap-1.5">
                      <span>{s.kind === 'religion' ? `বিশ্বধর্ম: ${s.religionName}` : s.category}</span>
                      <span>·</span>
                      <VerifiedAuthor name={s.author} tickSize={12} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleHeroStory(s)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition ${
                        inHero
                          ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                          : 'border border-[var(--dp-accent)] text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:bg-[var(--dp-accent)] hover:text-white'
                      }`}
                    >
                      {inHero ? 'হিরো ব্যানারে আছে ✓' : 'হিরো ব্যানারে যুক্ত করুন'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleFeatured('stories', s.id, s.featured)}
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        s.featured ? 'text-amber-500' : 'text-[var(--dp-muted)]'
                      }`}
                      title="নির্বাচিত টগল"
                    >
                      <Star className="w-4 h-4 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStoryId(s.id);
                        setStKind(s.kind || 'story');
                        setStTitle(s.title);
                        setStAuthor(s.author || '');
                        setStCategory(s.category || LITERARY_CATEGORIES[0]);
                        setStReligion(s.religionName || RELIGION_CATEGORIES[0]);
                        setStScriptureRef(s.scriptureRef || '');
                        setStExcerpt(s.excerpt || '');
                        setStContent(s.content || '');
                        setStCoverUrl(s.coverUrl || '');
                        setStGoogleDocUrl(s.googleDocUrl || '');
                        setStFeatured(Boolean(s.featured));
                        setStHeroBanner(inHero);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                      title="এডিট করুন"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc('stories', s.id)}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                      title="ডিলিট করুন"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: CLASSIC 32 ADMIN TABS & POPULAR BOOKS MANAGER */}
      {tab === 'classic' && (
        <ClassicAdminManager
          allBooks={mergedCatalog}
          stories={stories}
          settings={settings}
          sbSettings={sbSettings}
          rawBooks={rawBooks}
          authors={authors}
          writers={writers}
          contribs={contribs}
          audioTracks={audioTracks}
          jointBooks={jointBooks}
          sbBlogPosts={sbBlogPosts}
          sbExchangePosts={sbExchangePosts}
          testimonials={testimonials}
          promos={promos}
          founderProfile={founderProfile}
          founderLinks={founderLinks}
          onTogglePopularBook={handleTogglePopularBook}
          onToggleShowcaseBook={handleToggleShowcaseBook}
          onToggleHeroStory={handleToggleHeroStory}
          onRefreshAll={onRefreshAll}
          popularBusyId={popularBusyId}
          showcaseBusyId={showcaseBusyId}
        />
      )}

      {/* TAB 3: BOOKS & SHOP (Default author = "শাহ সাব্বির" + Signature Auto-Cover) */}
      {tab === 'books' && (
        <div className="space-y-6">
          <form
            onSubmit={handlePublishBook}
            className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4"
          >
            <div className="flex flex-col md:flex-row gap-6 items-start">
              <div className="flex-1 w-full space-y-4">
                <div className="flex items-center gap-3">
                  <Icon3D icon={BookOpen} tone="gold" size="md" />
                  <div>
                    <h3 className="font-serif-bn font-bold text-lg">
                      {editingBookId ? 'বইয়ের তথ্য এডিট করুন' : 'নতুন বই পাবলিশ করুন'}
                    </h3>
                    <p className="text-[11px] text-[var(--dp-muted)]">
                      কভার ছবি না দিলেও ওয়েবসাইটের নিজস্ব সিগনেচার অটো-কভার ডিজাইন স্বয়ংক্রিয়ভাবে তৈরি হবে।
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="বইয়ের নাম *"
                    value={bkTitle}
                    onChange={(e) => setBkTitle(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="text"
                    placeholder='লেখকের নাম (খালি রাখলে "শাহ সাব্বির" বসবে)'
                    value={bkAuthor}
                    onChange={(e) => setBkAuthor(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="ক্যাটাগরি"
                    value={bkCategory}
                    onChange={(e) => setBkCategory(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      placeholder="দাম ৳"
                      value={bkPrice}
                      onChange={(e) => setBkPrice(e.target.value)}
                      className="px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    />
                    <input
                      type="number"
                      placeholder="পূর্বমূল্য"
                      value={bkOrigPrice}
                      onChange={(e) => setBkOrigPrice(e.target.value)}
                      className="px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    />
                    <input
                      type="number"
                      placeholder="পৃষ্ঠা"
                      value={bkPages}
                      onChange={(e) => setBkPages(e.target.value)}
                      className="px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    />
                  </div>
                </div>

                <textarea
                  rows={3}
                  placeholder="বইয়ের সংক্ষিপ্ত বিবরণ"
                  value={bkDesc}
                  onChange={(e) => setBkDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={bkPdfId}
                    onChange={(e) => setBkPdfId(e.target.value)}
                    className="px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  >
                    <option value="">সংযুক্ত পিডিএফ নেই (ঐচ্ছিক)</option>
                    {pdfs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Google Docs লিংক (ঐচ্ছিক)"
                    value={bkGoogleDocUrl}
                    onChange={(e) => setBkGoogleDocUrl(e.target.value)}
                    className="px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
              </div>

              {/* Live 3D Signature Website Auto-Cover Preview */}
              <div className="w-full md:w-44 shrink-0 flex flex-col items-center gap-2 p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)]/70">
                <div className="text-[10px] font-bold text-[var(--dp-accent-dark)] text-center">
                  {bkCoverUrl ? 'নির্বাচিত কভার প্রিভিউ' : 'লাইভ অটো-কভার প্রিভিউ'}
                </div>
                <div className="book-3d-wrap">
                  <div className="book-3d w-28 aspect-[2/3] rounded-r-lg overflow-hidden border border-black/20 shadow-lg">
                    <img
                      src={resolveBookCover({
                        title: bkTitle.trim() || 'নতুন বইয়ের নাম',
                        author: bkAuthor.trim() || 'শাহ সাব্বির',
                        coverUrl: bkCoverUrl,
                      })}
                      alt="Cover preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                {bkCoverUrl && (
                  <button
                    type="button"
                    onClick={() => setBkCoverUrl('')}
                    className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    অটো কভারে ফিরুন
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>কভার আপলোড</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setBusy(true);
                      try {
                        setBkCoverUrl(await uploadImageAsset(f));
                      } catch (err) {
                        fail(err, 'কভার আপলোড ব্যর্থ');
                      } finally {
                        setBusy(false);
                      }
                    }
                  }}
                />
              </label>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAiCoverStudio({
                    title: bkTitle,
                    content: bkDesc,
                    category: bkCategory,
                    author: bkAuthor.trim() || 'শাহ সাব্বির',
                    onCoverUrl: setBkCoverUrl,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>AI কভার</span>
              </button>

              <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={bkStock}
                  onChange={(e) => setBkStock(e.target.checked)}
                />
                <span>স্টকে আছে</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={bkFeatured}
                  onChange={(e) => setBkFeatured(e.target.checked)}
                />
                <span>নির্বাচিত</span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="btn-3d-gold ml-auto px-6 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer"
              >
                {editingBookId ? 'বই আপডেট করুন' : 'বই প্রকাশ করুন'}
              </button>
              {editingBookId && (
                <button
                  type="button"
                  onClick={resetBookForm}
                  className="px-4 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>

          {/* Live Homepage Hero "নির্বাচিত সংস্করণ" Curation Strip */}
          {(() => {
            const activeShowcase = getShowcaseBooks(
              mergedCatalog,
              settings.popularBookIds,
              settings.showcaseBookIds,
              3
            );
            return (
              <div className="surface-3d rounded-3xl border border-[var(--dp-accent)]/45 bg-[var(--dp-surface)] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                      হোমপেজ হিরো ৩ডি শোকেস
                    </div>
                    <h4 className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                      নির্বাচিত সংস্করণ ({activeShowcase.length}টি বই প্রদর্শিত হচ্ছে)
                    </h4>
                  </div>
                  <span className="text-[11px] text-[var(--dp-muted)]">
                    নিচের তালিকা থেকে «নির্বাচিত» বাটনে ক্লিক করে যোগ বা বাদ দিন
                  </span>
                </div>
                {activeShowcase.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {activeShowcase.map((sb) => (
                      <div
                        key={`sc-${sb.id}`}
                        className="p-2.5 rounded-2xl border border-[var(--dp-accent)]/45 bg-[var(--dp-bg)] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={resolveBookCover(sb)}
                            alt={sb.title}
                            className="w-9 h-12 rounded-md object-cover shrink-0 shadow"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-xs truncate">{sb.title}</div>
                            <div className="text-[10px] text-[var(--dp-muted)] truncate">{sb.author}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={showcaseBusyId === sb.id}
                          onClick={() => handleToggleShowcaseBook(sb)}
                          className="px-2 py-1 rounded-lg bg-red-500/12 text-red-600 text-[10px] font-bold hover:bg-red-500/20 cursor-pointer shrink-0"
                        >
                          সরান
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
            <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)] border-b border-[var(--dp-border)] pb-2">
              প্রকাশিত সকল বই ({mergedCatalog.length}টি)
            </div>
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1 scrollbar-thin">
              {mergedCatalog.map((b) => {
                const isPop = isBookPopular(b, settings.popularBookIds);
                const isShowcase = isBookInShowcase(b, settings.showcaseBookIds);
                const isSupabase = b.id.startsWith('sb_');
                return (
                  <div
                    key={b.id}
                    className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                      isPop || isShowcase
                        ? 'border-amber-500 bg-amber-500/8'
                        : 'border-[var(--dp-border)] bg-[var(--dp-bg)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={resolveBookCover(b)}
                        alt={b.title}
                        className="w-10 h-14 rounded-lg object-cover shrink-0 shadow border border-black/15"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{b.title}</div>
                        <div className="text-xs text-[var(--dp-muted)] flex flex-wrap items-center gap-1.5">
                          <VerifiedAuthor name={b.author} tickSize={12} />
                          <span>• {b.price > 0 ? `৳${b.price}` : 'ফ্রি'}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={showcaseBusyId === b.id}
                        onClick={() => handleToggleShowcaseBook(b)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                          isShowcase
                            ? 'bg-[#101a36] text-[#f0c775] border border-[#c79538]'
                            : 'border border-[var(--dp-border)] text-[var(--dp-muted)] hover:border-[var(--dp-navy)]'
                        }`}
                        title="হোমপেজ নির্বাচিত সংস্করণ টগল"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isShowcase ? 'নির্বাচিত ✓' : 'নির্বাচিত'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={popularBusyId === b.id}
                        onClick={() => handleTogglePopularBook(b)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                          isPop
                            ? 'btn-3d-gold text-white'
                            : 'border border-[var(--dp-border)] text-[var(--dp-muted)] hover:border-amber-500'
                        }`}
                        title="জনপ্রিয় বই টগল"
                      >
                        <Star className={`w-3.5 h-3.5 ${isPop ? 'fill-current' : ''}`} />
                        <span>{isPop ? 'জনপ্রিয় ✓' : 'জনপ্রিয় করুন'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBookId(b.id);
                          setBkTitle(b.title);
                          setBkAuthor(b.author || '');
                          setBkCategory(b.category || 'উপন্যাস');
                          setBkPrice(String(b.price ?? 0));
                          setBkOrigPrice(String(b.originalPrice ?? 0));
                          setBkPages(String(b.pages ?? 0));
                          setBkDesc(b.description || '');
                          setBkCoverUrl(b.coverUrl || '');
                          setBkPdfId(b.pdfId || '');
                          setBkGoogleDocUrl(b.googleDocUrl || '');
                          setBkStock(b.stock !== false);
                          setBkFeatured(Boolean(b.featured));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                        title="এডিট করুন"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (isSupabase) {
                            setBusy(true);
                            try {
                              await deleteEntityItem('book', b.id.slice(3));
                              await onRefreshAll();
                              notify('বইটি ডিলিট করা হয়েছে।');
                            } catch (err) {
                              fail(err, 'ডিলিট করা যায়নি');
                            } finally {
                              setBusy(false);
                            }
                          } else {
                            await handleDeleteDoc('books', b.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                        title="ডিলিট করুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PDF LIBRARY + ENCRYPTED PREMIUM CODES + LAZY LOGS */}
      {tab === 'pdfs' && (
        <div className="space-y-6">
          {generatedCodeNotice && (
            <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-bold">তৈরিকৃত প্রিমিয়াম আনলক কোড (ক্রেতাকে দিন):</div>
                <div className="font-mono text-base font-bold mt-1">{generatedCodeNotice}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(generatedCodeNotice);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1500);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#101a36] text-white text-xs font-bold cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'কপি হয়েছে' : 'কপি করুন'}</span>
              </button>
            </div>
          )}

          <form
            onSubmit={handlePublishPdf}
            className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4"
          >
            <h3 className="font-bold text-lg">
              {editingPdfId ? 'পিডিএফ তথ্য এডিট করুন' : 'নতুন পিডিএফ যুক্ত করুন'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="পিডিএফের নাম *"
                value={pdfTitle}
                onChange={(e) => setPdfTitle(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="text"
                placeholder={`লেখক (ডিফল্ট: ${settings.authorName})`}
                value={pdfAuthor}
                onChange={(e) => setPdfAuthor(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <select
                value={pdfAccessType}
                onChange={(e) => setPdfAccessType(e.target.value as 'free' | 'premium')}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              >
                <option value="free">ফ্রি পিডিএফ</option>
                <option value="premium">প্রিমিয়াম (কোড এনক্রিপ্টেড)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101a36] text-white text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>সার্ভারে পিডিএফ আপলোড (সর্বোচ্চ ২৫ MB)</span>
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setBusy(true);
                    try {
                      const res = await uploadPdfAsset(f);
                      setPdfSizeMb(res.sizeMb);
                      if (pdfAccessType === 'premium') setPdfSecretUrl(res.url);
                      else setPdfFileUrl(res.url);
                      notify(`পিডিএফ আপলোড সফল (${res.sizeMb} MB)`);
                    } catch (err) {
                      fail(err, 'পিডিএফ আপলোড ব্যর্থ');
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              </label>

              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>কভার ছবি</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setPdfCoverUrl(await uploadImageAsset(f));
                  }}
                />
              </label>
            </div>

            {pdfAccessType === 'free' ? (
              <input
                type="text"
                placeholder="ফ্রি পিডিএফ URL বা আপলোড পাথ (/api/pdf-file/...)"
                value={pdfFileUrl}
                onChange={(e) => setPdfFileUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            ) : (
              <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-3">
                <div className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" />
                  <span>প্রিমিয়াম এনক্রিপশন ও অ্যাক্সেস কোড (পাবলিক লিস্টে আসল লিংক লুকানো থাকবে)</span>
                </div>
                <input
                  type="text"
                  placeholder="আসল গোপন পিডিএফ URL (/api/pdf-file/... বা https://...)"
                  value={pdfSecretUrl}
                  onChange={(e) => setPdfSecretUrl(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="আনলক কোড"
                    value={pdfCodeInput}
                    onChange={(e) => setPdfCodeInput(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setPdfCodeInput(generateRandomAccessCode())}
                    className="px-3 py-2 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                  >
                    নতুন কোড
                  </button>
                  <input
                    type="number"
                    placeholder="মূল্য ৳"
                    value={pdfPrice}
                    onChange={(e) => setPdfPrice(e.target.value)}
                    className="w-24 px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="ক্যাটাগরি"
                value={pdfCategory}
                onChange={(e) => setPdfCategory(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="number"
                placeholder="পৃষ্ঠা সংখ্যা"
                value={pdfPages}
                onChange={(e) => setPdfPages(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="text"
                placeholder="সাইজ (MB)"
                value={pdfSizeMb}
                onChange={(e) => setPdfSizeMb(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            </div>

            <textarea
              rows={2}
              placeholder="বিবরণ"
              value={pdfDesc}
              onChange={(e) => setPdfDesc(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={pdfAllowDownload}
                  onChange={(e) => setPdfAllowDownload(e.target.checked)}
                />
                <span>পাঠককে ডাউনলোড বাটন দেখান</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={pdfFeatured}
                  onChange={(e) => setPdfFeatured(e.target.checked)}
                />
                <span>নির্বাচিত</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="ml-auto px-6 py-2.5 rounded-xl bg-[#9a6b24] text-white text-xs font-bold cursor-pointer"
              >
                {editingPdfId ? 'পিডিএফ আপডেট করুন' : 'পিডিএফ যুক্ত করুন'}
              </button>
              {editingPdfId && (
                <button
                  type="button"
                  onClick={resetPdfForm}
                  className="px-4 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>

          {/* Lazy-loaded Code Logs */}
          <div className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm">প্রিমিয়াম কোড ব্যবহারের লগ (Lazy Load)</div>
              <button
                type="button"
                onClick={loadCodeLogsLazy}
                className="px-3 py-1.5 rounded-lg bg-[var(--dp-surface-alt)] text-xs font-semibold cursor-pointer"
              >
                {logsLoaded ? 'রিফ্রেশ লগ' : 'লগ লোড করুন'}
              </button>
            </div>
            {codeLogs.map((l) => (
              <div key={l.id} className="text-xs border-t border-[var(--dp-border)] pt-2">
                {l.userEmail || l.userUid} • PDF: {l.pdfId} • {new Date(l.redeemedAt).toLocaleString('bn-BD')}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {pdfs.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm">{p.title}</div>
                  <div className="text-xs text-[var(--dp-muted)]">
                    {p.accessType === 'premium' ? 'প্রিমিয়াম' : 'ফ্রি'} • {p.author}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPdfId(p.id);
                      setPdfTitle(p.title);
                      setPdfAuthor(p.author || '');
                      setPdfCategory(p.category || 'বই');
                      setPdfDesc(p.description || '');
                      setPdfCoverUrl(p.coverUrl || '');
                      setPdfAccessType(p.accessType || 'free');
                      setPdfFileUrl(p.fileUrl || '');
                      setPdfPrice(String(p.price ?? 0));
                      setPdfPages(String(p.pages ?? 0));
                      setPdfSizeMb(p.fileSizeMb || '');
                      setPdfAllowDownload(p.allowDownload !== false);
                      setPdfFeatured(Boolean(p.featured));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                    title="এডিট করুন"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('pdfs', p.id)}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                    title="ডিলিট করুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: EXTERNAL BLOGS */}
      {tab === 'blogs' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!blTitle.trim() || !blUrl.trim()) return;
              setBusy(true);
              try {
                const payload = {
                  title: blTitle.trim(),
                  sourceUrl: blUrl.trim(),
                  siteName: blSiteName.trim() || 'ব্লগ',
                  author: blAuthor.trim() || settings.authorName,
                  excerpt: blExcerpt.trim(),
                  content: blContent.trim(),
                  coverUrl: blCoverUrl.trim(),
                  featured: true,
                };
                if (editingBlogId) {
                  await updateDoc(doc(db, 'blogs', editingBlogId), { ...payload, updatedAt: Date.now() });
                } else {
                  await addDoc(collection(db, 'blogs'), { ...payload, createdAt: Date.now() });
                }
                invalidateCache('col_blogs_100');
                const wasEdit = Boolean(editingBlogId);
                setEditingBlogId(null);
                setBlUrl('');
                setBlTitle('');
                setBlSiteName('');
                setBlAuthor('');
                setBlContent('');
                setBlExcerpt('');
                setBlCoverUrl('');
                await onRefreshAll();
                notify(wasEdit ? 'ব্লগ আপডেট হয়েছে!' : 'এক্সটারনাল ব্লগ সংরক্ষিত হয়েছে!');
              } catch (err) {
                fail(err, 'ব্লগ সংরক্ষণ ব্যর্থ');
              } finally {
                setBusy(false);
              }
            }}
            className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4"
          >
            <h3 className="font-bold text-lg">
              {editingBlogId ? 'এক্সটারনাল ব্লগ এডিট করুন' : 'এক্সটারনাল ব্লগ লিংক থেকে অটো-ইমপোর্ট'}
            </h3>
            <div className="flex gap-2">
              <input
                type="url"
                placeholder="https://example.com/article"
                value={blUrl}
                onChange={(e) => setBlUrl(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleFetchBlogMeta}
                className="px-4 py-2.5 rounded-xl bg-[#101a36] text-white text-xs font-bold cursor-pointer"
              >
                অটো-মেটাডেটা আনুন
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="শিরোনাম *"
                value={blTitle}
                onChange={(e) => setBlTitle(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="text"
                placeholder="ওয়েবসাইটের নাম"
                value={blSiteName}
                onChange={(e) => setBlSiteName(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="text"
                placeholder="লেখক"
                value={blAuthor}
                onChange={(e) => setBlAuthor(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            </div>
            <textarea
              rows={5}
              placeholder="ব্লগের মূল লেখা"
              value={blContent}
              onChange={(e) => setBlContent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-[#9a6b24] text-white text-xs font-bold cursor-pointer"
              >
                {editingBlogId ? 'ব্লগ আপডেট করুন' : 'ব্লগ প্রকাশ করুন'}
              </button>
              {editingBlogId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBlogId(null);
                    setBlUrl('');
                    setBlTitle('');
                    setBlSiteName('');
                    setBlAuthor('');
                    setBlExcerpt('');
                    setBlContent('');
                    setBlCoverUrl('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2">
            {blogs.map((b) => (
              <div
                key={b.id}
                className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">{b.title}</div>
                  <div className="text-xs text-[var(--dp-muted)] truncate">{b.siteName}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBlogId(b.id);
                      setBlUrl(b.sourceUrl || '');
                      setBlTitle(b.title);
                      setBlSiteName(b.siteName || '');
                      setBlAuthor(b.author || '');
                      setBlExcerpt(b.excerpt || '');
                      setBlContent(b.content || '');
                      setBlCoverUrl(b.coverUrl || '');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                    title="এডিট করুন"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('blogs', b.id)}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                    title="ডিলিট করুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: YOUTUBE VIDEOS & PLAYLISTS */}
      {tab === 'videos' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!vdTitle.trim() || (!vdYoutubeId && !vdPlaylistId && !vdUrl.trim())) return;
              setBusy(true);
              try {
                const payload = {
                  title: vdTitle.trim(),
                  youtubeUrl: vdUrl.trim(),
                  youtubeId: vdYoutubeId,
                  playlistId: vdPlaylistId,
                  isPlaylist: vdIsPlaylist,
                  playlistItems: vdPlaylistItems || [],
                  thumbnailUrl: vdThumb,
                  channelName: vdChannel || 'YouTube',
                  category: vdCategory,
                  featured: true,
                };
                if (editingVideoId) {
                  await updateDoc(doc(db, 'videos', editingVideoId), { ...payload, updatedAt: Date.now() });
                } else {
                  await addDoc(collection(db, 'videos'), { ...payload, createdAt: Date.now() });
                }
                invalidateCache('col_videos_100');
                const wasEdit = Boolean(editingVideoId);
                setEditingVideoId(null);
                setVdUrl('');
                setVdTitle('');
                setVdChannel('');
                setVdYoutubeId('');
                setVdPlaylistId('');
                setVdPlaylistItems([]);
                await onRefreshAll();
                notify(wasEdit ? 'ভিডিও আপডেট হয়েছে!' : 'ইউটিউব ভিডিও/প্লেলিস্ট যুক্ত হয়েছে!');
              } catch (err) {
                fail(err, 'ভিডিও যোগ করা যায়নি');
              } finally {
                setBusy(false);
              }
            }}
            className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4"
          >
            <h3 className="font-bold text-lg">
              {editingVideoId ? 'ভিডিও / প্লেলিস্ট এডিট করুন' : 'ইউটিউব ভিডিও বা প্লেলিস্ট যোগ করুন'}
            </h3>
            <div className="flex gap-2">
              <input
                type="url"
                placeholder="YouTube Video অথবা Playlist URL পেস্ট করুন"
                value={vdUrl}
                onChange={(e) => setVdUrl(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <button
                type="button"
                onClick={() => handleFetchYoutubeMeta('video')}
                className="px-4 py-2.5 rounded-xl bg-[#101a36] text-white text-xs font-bold cursor-pointer"
              >
                অটো-তথ্য আনুন
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="শিরোনাম *"
                value={vdTitle}
                onChange={(e) => setVdTitle(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="text"
                placeholder="চ্যানেল"
                value={vdChannel}
                onChange={(e) => setVdChannel(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="text"
                placeholder="ক্যাটাগরি"
                value={vdCategory}
                onChange={(e) => setVdCategory(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            </div>
            {vdPlaylistItems && vdPlaylistItems.length > 0 && (
              <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                প্লেলিস্ট থেকে {vdPlaylistItems.length}টি ভিডিও স্বয়ংক্রিয়ভাবে পাওয়া গেছে!
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-[#9a6b24] text-white text-xs font-bold cursor-pointer"
              >
                {editingVideoId ? 'ভিডিও আপডেট করুন' : 'ভিডিও সেভ করুন'}
              </button>
              {editingVideoId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingVideoId(null);
                    setVdUrl('');
                    setVdTitle('');
                    setVdChannel('');
                    setVdYoutubeId('');
                    setVdPlaylistId('');
                    setVdPlaylistItems([]);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2">
            {videos.map((v) => (
              <div
                key={v.id}
                className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-between gap-2"
              >
                <div className="text-sm font-bold truncate">{v.title}</div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVideoId(v.id);
                      setVdUrl(v.youtubeUrl || '');
                      setVdTitle(v.title);
                      setVdChannel(v.channelName || '');
                      setVdCategory(v.category || 'সাহিত্য আলোচনা');
                      setVdThumb(v.thumbnailUrl || '');
                      setVdYoutubeId(v.youtubeId || '');
                      setVdPlaylistId(v.playlistId || '');
                      setVdIsPlaylist(Boolean(v.isPlaylist));
                      setVdPlaylistItems(v.playlistItems || []);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                    title="এডিট করুন"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('videos', v.id)}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                    title="ডিলিট করুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: REALITY / DOCUMENTARY VIDEOS */}
      {tab === 'reality' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!rvTitle.trim() || (!rvYoutubeId && !rvUrl.trim())) return;
              setBusy(true);
              try {
                const payload = {
                  title: rvTitle.trim(),
                  youtubeUrl: rvUrl.trim(),
                  youtubeId: rvYoutubeId,
                  thumbnailUrl: rvThumb,
                  category: rvCategory.trim() || 'ডকুমেন্টারি',
                  duration: rvDuration.trim(),
                  description: rvDesc.trim(),
                  featured: true,
                };
                if (editingRealityId) {
                  await updateDoc(doc(db, 'reality_videos', editingRealityId), { ...payload, updatedAt: Date.now() });
                } else {
                  await addDoc(collection(db, 'reality_videos'), { ...payload, createdAt: Date.now() });
                }
                invalidateCache('col_reality_videos_100');
                const wasEdit = Boolean(editingRealityId);
                setEditingRealityId(null);
                setRvUrl('');
                setRvTitle('');
                setRvYoutubeId('');
                setRvDuration('');
                setRvDesc('');
                await onRefreshAll();
                notify(wasEdit ? 'ডকুমেন্টারি আপডেট হয়েছে!' : 'রিয়ালিটি ডকুমেন্টারি যুক্ত হয়েছে!');
              } catch (err) {
                fail(err, 'ডকুমেন্টারি সেভ করা যায়নি');
              } finally {
                setBusy(false);
              }
            }}
            className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4"
          >
            <h3 className="font-bold text-lg">
              {editingRealityId ? 'ডকুমেন্টারি এডিট করুন' : 'রিয়ালিটি / ডকুমেন্টারি ভিডিও যোগ করুন'}
            </h3>
            <div className="flex gap-2">
              <input
                type="url"
                placeholder="YouTube Documentary URL"
                value={rvUrl}
                onChange={(e) => setRvUrl(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <button
                type="button"
                onClick={() => handleFetchYoutubeMeta('reality')}
                className="px-4 py-2.5 rounded-xl bg-[#101a36] text-white text-xs font-bold cursor-pointer"
              >
                মেটাডেটা আনুন
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="শিরোনাম *"
                value={rvTitle}
                onChange={(e) => setRvTitle(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="text"
                placeholder="ক্যাটাগরি (যেমন: ইতিহাস, অনুসন্ধান)"
                value={rvCategory}
                onChange={(e) => setRvCategory(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="text"
                placeholder="সময়কাল (যেমন: 24:10)"
                value={rvDuration}
                onChange={(e) => setRvDuration(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            </div>
            <textarea
              rows={2}
              placeholder="সংক্ষিপ্ত বিবরণ"
              value={rvDesc}
              onChange={(e) => setRvDesc(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-[#9a6b24] text-white text-xs font-bold cursor-pointer"
              >
                {editingRealityId ? 'ডকুমেন্টারি আপডেট করুন' : 'ডকুমেন্টারি সেভ করুন'}
              </button>
              {editingRealityId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRealityId(null);
                    setRvUrl('');
                    setRvTitle('');
                    setRvYoutubeId('');
                    setRvDuration('');
                    setRvDesc('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2">
            {realityVideos.map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-sm">{r.title}</div>
                  <div className="text-xs text-[var(--dp-muted)]">{r.category}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRealityId(r.id);
                      setRvUrl(r.youtubeUrl || '');
                      setRvTitle(r.title);
                      setRvYoutubeId(r.youtubeId || '');
                      setRvThumb(r.thumbnailUrl || '');
                      setRvCategory(r.category || 'ইতিহাস ও ঐতিহ্য');
                      setRvDuration(r.duration || '');
                      setRvDesc(r.description || '');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                    title="এডিট করুন"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('reality_videos', r.id)}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                    title="ডিলিট করুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 8: QUOTES */}
      {tab === 'quotes' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!qtText.trim()) return;
              setBusy(true);
              try {
                const payload = {
                  text: qtText.trim(),
                  author: qtAuthor.trim() || settings.authorName || 'শাহ সাব্বির',
                  source: qtSource.trim(),
                  featured: true,
                };
                if (editingQuoteId) {
                  await updateDoc(doc(db, 'quotes', editingQuoteId), { ...payload, updatedAt: Date.now() });
                } else {
                  await addDoc(collection(db, 'quotes'), { ...payload, createdAt: Date.now() });
                }
                invalidateCache('col_quotes_100');
                const wasEdit = Boolean(editingQuoteId);
                setEditingQuoteId(null);
                setQtText('');
                setQtAuthor('');
                setQtSource('');
                await onRefreshAll();
                notify(wasEdit ? 'উক্তি আপডেট হয়েছে!' : 'উক্তি সংরক্ষিত হয়েছে!');
              } catch (err) {
                fail(err, 'উক্তি সেভ করা যায়নি');
              } finally {
                setBusy(false);
              }
            }}
            className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-3"
          >
            <h3 className="font-bold text-lg">
              {editingQuoteId ? 'উক্তি এডিট করুন' : 'নতুন উক্তি যোগ করুন'}
            </h3>
            <textarea
              rows={3}
              placeholder="উক্তি লিখুন *"
              value={qtText}
              onChange={(e) => setQtText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={`বক্তা / লেখক (ডিফল্ট: ${settings.authorName})`}
                value={qtAuthor}
                onChange={(e) => setQtAuthor(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="text"
                placeholder="উৎস / বইয়ের নাম"
                value={qtSource}
                onChange={(e) => setQtSource(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-[#9a6b24] text-white text-xs font-bold cursor-pointer"
              >
                {editingQuoteId ? 'উক্তি আপডেট করুন' : 'উক্তি যোগ করুন'}
              </button>
              {editingQuoteId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingQuoteId(null);
                    setQtText('');
                    setQtAuthor('');
                    setQtSource('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2">
            {quotes.map((q) => (
              <div
                key={q.id}
                className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-between gap-3"
              >
                <div className="text-sm line-clamp-2">“{q.text}” — {q.author}</div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingQuoteId(q.id);
                      setQtText(q.text);
                      setQtAuthor(q.author || '');
                      setQtSource(q.source || '');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                    title="এডিট করুন"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('quotes', q.id)}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                    title="ডিলিট করুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 9: POSTERS */}
      {tab === 'posters' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!psTitle.trim() || !psImageUrl.trim()) return;
              setBusy(true);
              try {
                const payload = {
                  title: psTitle.trim(),
                  caption: psCaption.trim(),
                  imageUrl: psImageUrl.trim(),
                  featured: true,
                };
                if (editingPosterId) {
                  await updateDoc(doc(db, 'posters', editingPosterId), { ...payload, updatedAt: Date.now() });
                } else {
                  await addDoc(collection(db, 'posters'), { ...payload, createdAt: Date.now() });
                }
                invalidateCache('col_posters_100');
                const wasEdit = Boolean(editingPosterId);
                setEditingPosterId(null);
                setPsTitle('');
                setPsCaption('');
                setPsImageUrl('');
                await onRefreshAll();
                notify(wasEdit ? 'পোস্টার আপডেট হয়েছে!' : 'পোস্টার সংরক্ষিত হয়েছে!');
              } catch (err) {
                fail(err, 'পোস্টার যোগ করা যায়নি');
              } finally {
                setBusy(false);
              }
            }}
            className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-3"
          >
            <h3 className="font-bold text-lg">
              {editingPosterId ? 'পোস্টার এডিট করুন' : 'পোস্টার ক্যারোসেলে ছবি যোগ'}
            </h3>
            <input
              type="text"
              placeholder="পোস্টার শিরোনাম *"
              value={psTitle}
              onChange={(e) => setPsTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <input
              type="text"
              placeholder="ক্যাপশন"
              value={psCaption}
              onChange={(e) => setPsCaption(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101a36] text-white text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>পোস্টার আপলোড</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setPsImageUrl(await uploadImageAsset(f));
                  }}
                />
              </label>
              {psImageUrl && (
                <img src={psImageUrl} alt="Poster" className="w-12 h-12 rounded object-cover" />
              )}
              <button
                type="submit"
                disabled={busy}
                className="ml-auto px-6 py-2.5 rounded-xl bg-[#9a6b24] text-white text-xs font-bold cursor-pointer"
              >
                {editingPosterId ? 'পোস্টার আপডেট' : 'পোস্টার প্রকাশ'}
              </button>
              {editingPosterId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPosterId(null);
                    setPsTitle('');
                    setPsCaption('');
                    setPsImageUrl('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2">
            {posters.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-between gap-2"
              >
                <div className="font-bold text-sm truncate">{p.title}</div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPosterId(p.id);
                      setPsTitle(p.title);
                      setPsCaption(p.caption || '');
                      setPsImageUrl(p.imageUrl || '');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                    title="এডিট করুন"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('posters', p.id)}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                    title="ডিলিট করুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 10: LAZY-LOADED ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-lg">বই ও ই-বুক অর্ডারসমূহ</h3>
              <p className="text-xs text-[var(--dp-muted)]">
                ই-বুক অর্ডার «কনফার্ম» করলে ক্রেতার প্রোফাইলের «আমার ডাউনলোড» সেকশনে ডাউনলোড ও পড়ার বাটন স্বয়ংক্রিয়ভাবে চালু হবে।
              </p>
            </div>
            <button
              type="button"
              onClick={loadOrdersLazy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#101a36] text-white text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>রিফ্রেশ</span>
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
              কোনো অর্ডার পাওয়া যায়নি।
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => {
                const hasEbook = ord.items.some((it) => it.format === 'ebook');
                const isEbookOnly = ord.items.length > 0 && ord.items.every((it) => it.format === 'ebook');
                return (
                  <div
                    key={ord.id}
                    className="p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm">
                            {ord.customerName} ({ord.phone})
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              isEbookOnly
                                ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                                : hasEbook
                                ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {isEbookOnly
                              ? 'ই-বুক (ডিজিটাল)'
                              : hasEbook
                              ? 'হার্ডকভার + ই-বুক'
                              : 'হার্ডকভার (ক্যাশ অন ডেলিভারি)'}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--dp-muted)]">
                          {isEbookOnly
                            ? 'ডিজিটাল ডেলিভারি (প্রোফাইলে আনলক হবে)'
                            : `${ord.address} • ${ord.zone === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'}`}
                        </div>
                        {ord.note && (
                          <div className="text-xs font-medium text-[var(--dp-heading)]">
                            {ord.note}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {ord.status === 'pending' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await updateDoc(doc(db, 'orders', ord.id), {
                                  status: 'confirmed',
                                  updatedAt: Date.now(),
                                });
                                setOrders((prev) =>
                                  prev.map((o) =>
                                    o.id === ord.id ? { ...o, status: 'confirmed' } : o
                                  )
                                );
                                notify(
                                  hasEbook
                                    ? 'অর্ডার কনফার্ম হয়েছে! ক্রেতার প্রোফাইলে ই-বুক ডাউনলোড আনলক হয়েছে।'
                                    : 'অর্ডার কনফার্ম করা হয়েছে!'
                                );
                              } catch (err) {
                                fail(err, 'অর্ডার কনফার্ম করা যায়নি');
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {hasEbook ? 'কনফার্ম (ই-বুক আনলক)' : 'কনফার্ম করুন'}
                          </button>
                        )}
                        <select
                          value={ord.status}
                          onChange={async (e) => {
                            const status = e.target.value as OrderItem['status'];
                            setBusy(true);
                            try {
                              await updateDoc(doc(db, 'orders', ord.id), {
                                status,
                                updatedAt: Date.now(),
                              });
                              setOrders((prev) =>
                                prev.map((o) => (o.id === ord.id ? { ...o, status } : o))
                              );
                              notify('অর্ডারের স্ট্যাটাস আপডেট হয়েছে!');
                            } catch (err) {
                              fail(err, 'স্ট্যাটাস আপডেট করা যায়নি');
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs font-bold"
                        >
                          <option value="pending">অপেক্ষমাণ (pending)</option>
                          <option value="confirmed">কনফার্মড (confirmed)</option>
                          <option value="shipped">পাঠানো হয়েছে (shipped)</option>
                          <option value="delivered">ডেলিভারড (delivered)</option>
                          <option value="cancelled">বাতিল (cancelled)</option>
                        </select>
                        <button
                          type="button"
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await deleteDoc(doc(db, 'orders', ord.id));
                              setOrders((prev) => prev.filter((o) => o.id !== ord.id));
                              notify('অর্ডার মুছে ফেলা হয়েছে।');
                            } catch (err) {
                              fail(err, 'অর্ডার মুছে ফেলা যায়নি');
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                          title="অর্ডার ডিলিট করুন"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs bg-[var(--dp-surface-alt)] p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {ord.items
                          .map(
                            (it) =>
                              `${it.title}${it.format === 'ebook' ? ' [ই-বুক]' : ''} × ${it.qty}`
                          )
                          .join(', ')}
                      </span>
                      <strong>মোট: ৳{ord.total}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
