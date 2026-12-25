import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Download,
  Feather,
  Heart,
  LogIn,
  LogOut,
  Megaphone,
  NotebookPen,
  Package,
  PenTool,
  Plus,
  RefreshCw,
  Repeat2,
  Send,
  Shield,
  Sparkles,
  User as UserIcon,
  Wallet,
  CheckCircle2,
  FileText,
  Save,
  Trash2,
  Palette,
  ArrowLeft,
  Eye,
  Pencil,
  X,
} from 'lucide-react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { ActiveSection, Book, OrderItem, PdfItem, SiteSettings } from '../types/dhushor';
import { ADMIN_EMAIL, db, isVerifiedAdmin, User } from '../lib/firebase';
import { LoginPanel } from './LoginPanel';
import {
  AUTHOR_APP_STATUS_LABEL,
  AuthorApplicationRecord,
  deleteWriterSubmissionCloud,
  filterSubmissionsByStatus,
  loadMyAuthorApplications,
  loadMyWriterSubmissions,
  loadWriterProfileCloud,
  saveWriterProfileCloud,
  saveWriterSubmissionCloud,
  submitAuthorApplicationCloud,
  WRITER_SUBMISSION_STATUS_LABEL,
  WRITER_SUBMISSION_TARGET_LABEL,
  WriterSubmissionRecord,
  WriterSubmissionStatus,
  WriterSubmissionTarget,
} from '../lib/writerStudio';
import {
  fetchSbRolesAndProfile,
  getValidSbSession,
  sbAuthedDelete,
  sbAuthedGet,
  sbAuthedInsert,
  sbAuthedUpdate,
  sbAuthedUpsert,
  sbSignIn,
  sbSignOut,
  sbSignUp,
  SupabaseRoles,
  SupabaseSession,
  SupabaseUserProfile,
} from '../lib/supabaseAuth';
import { sanitizeWhatsappNumber } from '../lib/defaults';
import { SupabaseBookRaw, SupabaseSiteSettings, SupabaseWriter } from '../lib/supabase';
import { extractUnlockedEbookItems } from '../lib/ecommerce';
import { Icon3D, Icon3DTone, VerifiedAuthor, VerifiedTick } from './Icon3D';
import { resolveBookCover } from '../lib/autoCover';

const WISH_KEY = 'mb_wishlist_ids_v1';
const LOCAL_PROF_KEY = 'mb_local_profile_v1';
const LOCAL_WRITER_KEY = 'mb_local_writer_draft_v1';

interface SbOrderRow {
  id: string;
  amount?: number;
  discount?: number;
  delivery_fee?: number;
  trx_id?: string;
  status?: string;
  ship_status?: string;
  created_at?: string;
  books?: { title?: string; cover_url?: string; cover_thumb?: string; type?: string };
  order_items?: Array<{
    book_id?: string;
    qty?: number;
    price?: number;
    books?: { title?: string; cover_url?: string; cover_thumb?: string; type?: string };
  }>;
}

interface SbDownloadRow {
  id?: string;
  created_at?: string;
  books?: { title?: string; cover_url?: string };
}

interface SbSubmissionRow {
  id: string;
  title?: string;
  kind?: string;
  target?: string;
  body?: string;
  status?: string;
  publish_info?: string;
  created_at?: string;
}

interface SbBlogRow {
  id: string;
  title?: string;
  category?: string;
  status?: string;
  excerpt?: string;
  body?: string;
  created_at?: string;
}

interface SbExchangeRow {
  id: string;
  title?: string;
  body?: string;
  category?: string;
  status?: string;
  created_at?: string;
}

interface SbNotifRow {
  id: string;
  title?: string;
  body?: string;
  is_read?: boolean;
  created_at?: string;
}

interface SbPayoutRow {
  id: string;
  amount?: number;
  status?: string;
  method?: string;
  note?: string;
  created_at?: string;
}

interface SbFounderPostRow {
  id: string;
  title?: string;
  body?: string;
  status?: string;
  created_at?: string;
}

interface SbFounderAdRow {
  id: string;
  title?: string;
  body?: string;
  link?: string;
  active?: boolean;
  created_at?: string;
}

interface SbAuthorAppRow {
  id: string;
  name?: string;
  status?: string;
  note?: string;
  created_at?: string;
}

const SHIP_STEPS: Array<{ key: string; label: string }> = [
  { key: 'new', label: 'নতুন' },
  { key: 'processing', label: 'প্রক্রিয়াধীন' },
  { key: 'shipped', label: 'পাঠানো হয়েছে' },
  { key: 'delivered', label: 'ডেলিভারড' },
];

const FS_STATUS_LABEL: Record<string, string> = {
  pending: 'যাচাই চলছে',
  confirmed: 'নিশ্চিত হয়েছে',
  shipped: 'পাঠানো হয়েছে',
  delivered: 'ডেলিভারড',
  cancelled: 'বাতিল',
};

const SB_STATUS_LABEL: Record<string, string> = {
  pending: 'যাচাই চলছে',
  approved: 'অনুমোদিত',
  rejected: 'বাতিল',
};

type AccountTab =
  | 'grid'
  | 'orders'
  | 'downloads'
  | 'wish'
  | 'blog'
  | 'subs'
  | 'exchange'
  | 'notif'
  | 'prof';

type WriterTab = 'profile' | 'works' | 'submit' | 'payouts' | 'ads';

interface AccountAndWriterProps {
  mode: 'account' | 'writer';
  user: User | null;
  books: Book[];
  rawBooks?: SupabaseBookRaw[];
  pdfs?: PdfItem[];
  writers: SupabaseWriter[];
  settings: SiteSettings;
  sbSettings: SupabaseSiteSettings;
  onNavigate: (sec: ActiveSection) => void;
  onOpenBook: (book: Book) => void;
  onOpenPdf?: (pdf: PdfItem) => void;
  onOpenDiary: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  googleBusy?: boolean;
  authError?: string;
  authPopupHelp?: boolean;
  authDomainHelp?: boolean;
  onClearAuthError?: () => void;
}

function readWishlistIds(): string[] {
  try {
    const raw = localStorage.getItem(WISH_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export const AccountAndWriter: React.FC<AccountAndWriterProps> = ({
  mode,
  user,
  books,
  rawBooks = [],
  pdfs = [],
  writers,
  settings,
  sbSettings,
  onNavigate,
  onOpenBook,
  onOpenPdf,
  onOpenDiary,
  onGoogleSignIn,
  onGoogleSignOut,
  googleBusy = false,
  authError = '',
  authPopupHelp = false,
  authDomainHelp = false,
  onClearAuthError,
}) => {
  const isGoogleAdmin = isVerifiedAdmin(user);
  const waNumber = sanitizeWhatsappNumber(sbSettings.whatsapp || settings.whatsappNumber || '');

  // Supabase optional email/password session (bridges original MAMAR BOI accounts seamlessly)
  const [sbSession, setSbSession] = useState<SupabaseSession | null>(null);
  const [sbRoles, setSbRoles] = useState<SupabaseRoles>({
    isAdmin: false,
    isFounder: false,
    isAuthor: false,
    isWriter: false,
    roles: [],
  });
  const [sbProfile, setSbProfile] = useState<SupabaseUserProfile | null>(null);
  const [sbAuthMode, setSbAuthMode] = useState<'login' | 'signup'>('login');
  const [sbEmail, setSbEmail] = useState('');
  const [sbPass, setSbPass] = useState('');
  const [sbNameInput, setSbNameInput] = useState('');
  const [showSbAuthBox, setShowSbAuthBox] = useState(false);

  const [accTab, setAccTab] = useState<AccountTab>('grid');
  const [writerTab, setWriterTab] = useState<WriterTab>('profile');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Wishlist (localStorage + synced)
  const [wishIds, setWishIds] = useState<string[]>(() => readWishlistIds());

  // Firestore Orders (owner only)
  const [fsOrders, setFsOrders] = useState<OrderItem[]>([]);

  // Supabase User Data
  const [sbOrders, setSbOrders] = useState<SbOrderRow[]>([]);
  const [sbDownloads, setSbDownloads] = useState<SbDownloadRow[]>([]);
  const [sbSubs, setSbSubs] = useState<SbSubmissionRow[]>([]);
  const [sbBlogs, setSbBlogs] = useState<SbBlogRow[]>([]);
  const [sbExchanges, setSbExchanges] = useState<SbExchangeRow[]>([]);
  const [sbNotifs, setSbNotifs] = useState<SbNotifRow[]>([]);
  const [sbPayouts, setSbPayouts] = useState<SbPayoutRow[]>([]);
  const [sbAuthorApps, setSbAuthorApps] = useState<SbAuthorAppRow[]>([]);
  const [sbFounderPosts, setSbFounderPosts] = useState<SbFounderPostRow[]>([]);
  const [sbFounderAds, setSbFounderAds] = useState<SbFounderAdRow[]>([]);

  // Profile Edit state
  const [profName, setProfName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profAddress, setProfAddress] = useState('');
  const [profAvatar, setProfAvatar] = useState('');

  // Firestore Author Studio state (works for ALL Google Sign-In users + local guest drafts!)
  const [fsSubs, setFsSubs] = useState<WriterSubmissionRecord[]>([]);
  const [fsApps, setFsApps] = useState<AuthorApplicationRecord[]>([]);
  const [subFilter, setSubFilter] = useState<'all' | WriterSubmissionStatus>('all');
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [previewSub, setPreviewSub] = useState<WriterSubmissionRecord | null>(null);

  // New Submission / Blog / Exchange forms
  const [subTitle, setSubTitle] = useState('');
  const [subKind, setSubKind] = useState('গল্প');
  const [subCategory, setSubCategory] = useState('গল্প');
  const [subTarget, setSubTarget] = useState<WriterSubmissionTarget>('library');
  const [subExcerpt, setSubExcerpt] = useState('');
  const [subCoverUrl, setSubCoverUrl] = useState('');
  const [subBody, setSubBody] = useState('');

  // Author Application form fields
  const [appSampleTitle, setAppSampleTitle] = useState('');
  const [appGenres, setAppGenres] = useState('');
  const [appBio, setAppBio] = useState('');
  const [appContact, setAppContact] = useState('');

  // Writer / Founder Profile Draft
  const [wrName, setWrName] = useState('');
  const [wrDesigBn, setWrDesigBn] = useState('লেখক, কবি ও উদ্যোক্তা');
  const [wrDesigEn, setWrDesigEn] = useState('Author, MAMAR BOI');
  const [wrGenres, setWrGenres] = useState('গল্প, কবিতা, উপন্যাস, প্রবন্ধ');
  const [wrShortBio, setWrShortBio] = useState('');
  const [wrBio, setWrBio] = useState('');
  const [wrMessage, setWrMessage] = useState('');
  const [wrVision, setWrVision] = useState('');
  const [wrMission, setWrMission] = useState('');
  const [wrContact, setWrContact] = useState('');
  const [wrPhoto, setWrPhoto] = useState('');
  const [wrCover, setWrCover] = useState('');

  // Founder Ad / Post quick form
  const [adTitle, setAdTitle] = useState('');
  const [adBody, setAdBody] = useState('');
  const [adLink, setAdLink] = useState('');

  const showOk = (m: string) => {
    setError('');
    setNotice(m);
  };
  const showErr = (e: unknown, fallback: string) => {
    setNotice('');
    setError(e instanceof Error ? e.message : fallback);
  };

  // Load saved local profile & writer draft
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(LOCAL_PROF_KEY) || '{}') as Record<string, string>;
      setProfName(p.full_name || user?.displayName || '');
      setProfPhone(p.phone || '');
      setProfAddress(p.address || '');
      setProfAvatar(p.avatar_url || user?.photoURL || '');
    } catch {
      setProfName(user?.displayName || '');
      setProfAvatar(user?.photoURL || '');
    }
    try {
      const w = JSON.parse(localStorage.getItem(LOCAL_WRITER_KEY) || '{}') as Record<string, string>;
      setWrName(w.name || settings.authorName || user?.displayName || '');
      setWrDesigBn(w.designation || 'লেখক, কবি ও উদ্যোক্তা');
      setWrDesigEn(w.designation_en || 'Author, MAMAR BOI');
      setWrGenres(w.genres || 'গল্প, কবিতা, উপন্যাস, প্রবন্ধ');
      setWrShortBio(w.short_bio || '');
      setWrBio(w.bio || settings.authorBio || '');
      setWrMessage(w.message || '');
      setWrVision(w.vision || '');
      setWrMission(w.mission || '');
      setWrContact(w.contact_url || '');
      setWrPhoto(w.photo_url || settings.authorAvatarUrl || '');
      setWrCover(w.cover_url || '');
    } catch {
      setWrName(settings.authorName || user?.displayName || '');
    }
  }, [user, settings.authorName, settings.authorBio, settings.authorAvatarUrl]);

  // Restore Supabase session on mount
  const loadSbData = useCallback(async (session: SupabaseSession | null) => {
    if (!session?.user?.id) {
      setSbOrders([]);
      setSbDownloads([]);
      setSbSubs([]);
      setSbBlogs([]);
      setSbExchanges([]);
      setSbNotifs([]);
      setSbPayouts([]);
      setSbAuthorApps([]);
      setSbFounderPosts([]);
      setSbFounderAds([]);
      return;
    }

    const uid = encodeURIComponent(session.user.id);
    const { profile, roles } = await fetchSbRolesAndProfile(session.user.id);
    setSbProfile(profile);
    setSbRoles(roles);
    if (profile) {
      if (profile.full_name) setProfName(profile.full_name);
      if (profile.phone) setProfPhone(profile.phone);
      if (profile.address) setProfAddress(profile.address);
      if (profile.avatar_url) setProfAvatar(profile.avatar_url);
    }

    const [
      ords,
      dls,
      subs,
      blogs,
      xchgs,
      notifs,
      payouts,
      apps,
      fposts,
      fads,
      fprof,
    ] = await Promise.all([
      sbAuthedGet<SbOrderRow>(
        'orders',
        `?select=*,books(title,cover_url,cover_thumb,type),order_items(book_id,qty,price,books(title,cover_url,cover_thumb,type))&user_id=eq.${uid}&order=created_at.desc&limit=50`
      ).catch(() => []),
      sbAuthedGet<SbDownloadRow>(
        'downloads',
        `?select=id,created_at,books(title,cover_url)&user_id=eq.${uid}&order=created_at.desc&limit=50`
      ).catch(() => []),
      sbAuthedGet<SbSubmissionRow>(
        'submissions',
        `?select=*&user_id=eq.${uid}&order=created_at.desc&limit=50`
      ).catch(() => []),
      sbAuthedGet<SbBlogRow>(
        'blog_posts',
        `?select=*&user_id=eq.${uid}&order=created_at.desc&limit=40`
      ).catch(() => []),
      sbAuthedGet<SbExchangeRow>(
        'exchange_posts',
        `?select=*&user_id=eq.${uid}&order=created_at.desc&limit=40`
      ).catch(() => []),
      sbAuthedGet<SbNotifRow>(
        'notifications',
        `?select=*&user_id=eq.${uid}&order=created_at.desc&limit=30`
      ).catch(() => []),
      sbAuthedGet<SbPayoutRow>(
        'payouts',
        `?select=*&user_id=eq.${uid}&order=created_at.desc&limit=30`
      ).catch(() => []),
      sbAuthedGet<SbAuthorAppRow>(
        'author_applications',
        `?select=*&user_id=eq.${uid}&order=created_at.desc&limit=10`
      ).catch(() => []),
      roles.isFounder || roles.isAdmin
        ? sbAuthedGet<SbFounderPostRow>('founder_posts', '?select=*&order=created_at.desc&limit=30').catch(() => [])
        : Promise.resolve([]),
      roles.isFounder || roles.isAdmin
        ? sbAuthedGet<SbFounderAdRow>('founder_ads', '?select=*&order=created_at.desc&limit=20').catch(() => [])
        : Promise.resolve([]),
      roles.isFounder || roles.isAdmin
        ? sbAuthedGet<Record<string, string>>('founder_profile', '?select=*&limit=1').catch(() => [])
        : Promise.resolve([]),
    ]);

    setSbOrders(ords);
    setSbDownloads(dls);
    setSbSubs(subs);
    setSbBlogs(blogs);
    setSbExchanges(xchgs);
    setSbNotifs(notifs);
    setSbPayouts(payouts);
    setSbAuthorApps(apps);
    setSbFounderPosts(fposts);
    setSbFounderAds(fads);

    if (fprof[0]) {
      const fp = fprof[0];
      if (fp.name) setWrName(fp.name);
      if (fp.designation) setWrDesigBn(fp.designation);
      if (fp.designation_en) setWrDesigEn(fp.designation_en);
      if (fp.short_bio) setWrShortBio(fp.short_bio);
      if (fp.bio) setWrBio(fp.bio);
      if (fp.message) setWrMessage(fp.message);
      if (fp.vision) setWrVision(fp.vision);
      if (fp.mission) setWrMission(fp.mission);
      if (fp.contact_url) setWrContact(fp.contact_url);
      if (fp.photo_url) setWrPhoto(fp.photo_url);
      if (fp.cover_url) setWrCover(fp.cover_url);
    }
  }, []);

  const loadFsOrders = useCallback(async () => {
    if (!user?.uid) {
      setFsOrders([]);
      return;
    }
    try {
      const q = query(
        collection(db, 'orders'),
        where('userUid', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);
      setFsOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderItem, 'id'>) })));
    } catch {
      // ignore if index missing or rules deny; try unordered fallback
      try {
        const q2 = query(collection(db, 'orders'), where('userUid', '==', user.uid), limit(30));
        const snap2 = await getDocs(q2);
        const list = snap2.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderItem, 'id'>) }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setFsOrders(list);
      } catch {
        setFsOrders([]);
      }
    }
  }, [user?.uid]);

  const loadFsWriterStudio = useCallback(async () => {
    const [profileCloud, subsCloud, appsCloud] = await Promise.all([
      loadWriterProfileCloud(user?.uid),
      loadMyWriterSubmissions(user?.uid),
      loadMyAuthorApplications(user?.uid),
    ]);
    if (profileCloud) {
      if (profileCloud.name) setWrName(profileCloud.name);
      if (profileCloud.designationBn) setWrDesigBn(profileCloud.designationBn);
      if (profileCloud.designationEn) setWrDesigEn(profileCloud.designationEn);
      if (profileCloud.genres) setWrGenres(profileCloud.genres);
      if (profileCloud.shortBio) setWrShortBio(profileCloud.shortBio);
      if (profileCloud.bio) setWrBio(profileCloud.bio);
      if (profileCloud.vision) setWrVision(profileCloud.vision);
      if (profileCloud.mission) setWrMission(profileCloud.mission);
      if (profileCloud.message) setWrMessage(profileCloud.message);
      if (profileCloud.contactUrl) setWrContact(profileCloud.contactUrl);
      if (profileCloud.photoUrl) setWrPhoto(profileCloud.photoUrl);
      if (profileCloud.coverUrl) setWrCover(profileCloud.coverUrl);
    }
    setFsSubs(subsCloud);
    setFsApps(appsCloud);
  }, [user?.uid]);

  useEffect(() => {
    loadFsOrders();
    loadFsWriterStudio();
  }, [loadFsOrders, loadFsWriterStudio]);

  useEffect(() => {
    getValidSbSession().then((s) => {
      setSbSession(s);
      if (s) loadSbData(s);
    });
  }, [loadSbData]);

  const handleSbAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (sbAuthMode === 'login') {
        const s = await sbSignIn(sbEmail, sbPass);
        setSbSession(s);
        await loadSbData(s);
        setShowSbAuthBox(false);
        showOk('মামার বই অ্যাকাউন্টে সফলভাবে লগইন হয়েছে!');
      } else {
        const res = await sbSignUp(sbEmail, sbPass, sbNameInput);
        if (res.session) {
          setSbSession(res.session);
          await loadSbData(res.session);
          setShowSbAuthBox(false);
          showOk('নতুন মামার বই অ্যাকাউন্ট তৈরি ও লগইন সম্পন্ন হয়েছে!');
        } else {
          setSbAuthMode('login');
          showOk(
            'অ্যাকাউন্ট তৈরি হয়েছে! আপনার ইমেইলের Inbox অথবা Spam ফোল্ডারে পাঠানো কনফার্মেশন লিংকে ক্লিক করে তারপর এখানে লগইন করুন।'
          );
        }
      }
      setSbPass('');
    } catch (err) {
      showErr(err, 'লগইন করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleSbSignOut = async () => {
    await sbSignOut();
    setSbSession(null);
    setSbProfile(null);
    setSbRoles({ isAdmin: false, isFounder: false, isAuthor: false, isWriter: false, roles: [] });
    await loadSbData(null);
    showOk('ইমেইল অ্যাকাউন্ট থেকে লগআউট সম্পন্ন হয়েছে।');
  };

  const toggleWishlist = (id: string) => {
    setWishIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      try {
        localStorage.setItem(WISH_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        full_name: profName.trim(),
        phone: profPhone.trim(),
        address: profAddress.trim(),
        avatar_url: profAvatar.trim(),
      };
      localStorage.setItem(LOCAL_PROF_KEY, JSON.stringify(payload));
      if (sbSession?.user?.id) {
        await sbAuthedUpsert(
          'profiles',
          { id: sbSession.user.id, full_name: payload.full_name, phone: payload.phone, avatar_url: payload.avatar_url },
          'id'
        );
      }
      showOk('প্রোফাইল তথ্য সফলভাবে সেভ হয়েছে!');
    } catch (err) {
      showErr(err, 'প্রোফাইল সেভ করা যায়নি (স্থানীয়ভাবে সংরক্ষিত আছে)');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWriterProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { syncedToCloud } = await saveWriterProfileCloud(user, {
        name: wrName.trim(),
        designationBn: wrDesigBn.trim(),
        designationEn: wrDesigEn.trim(),
        genres: wrGenres.trim(),
        shortBio: wrShortBio.trim(),
        bio: wrBio.trim(),
        message: wrMessage.trim(),
        vision: wrVision.trim(),
        mission: wrMission.trim(),
        contactUrl: wrContact.trim(),
        photoUrl: wrPhoto.trim(),
        coverUrl: wrCover.trim(),
      });

      if (sbSession?.user?.id) {
        if (sbRoles.isFounder || sbRoles.isAdmin) {
          await sbAuthedUpsert(
            'founder_profile',
            {
              id: 1,
              name: wrName.trim(),
              designation: wrDesigBn.trim(),
              designation_en: wrDesigEn.trim(),
              short_bio: wrShortBio.trim(),
              bio: wrBio.trim(),
              message: wrMessage.trim(),
              vision: wrVision.trim(),
              mission: wrMission.trim(),
              contact_url: wrContact.trim(),
              photo_url: wrPhoto.trim(),
              cover_url: wrCover.trim(),
              published: true,
            },
            'id'
          ).catch(() => null);
        } else {
          await sbAuthedUpsert(
            'author_profiles',
            {
              user_id: sbSession.user.id,
              name: wrName.trim(),
              pen_name: wrDesigBn.trim(),
              bio: wrBio.trim() || wrShortBio.trim(),
            },
            'user_id'
          ).catch(() => null);
        }
      }
      showOk(
        syncedToCloud
          ? 'লেখক প্রোফাইল ক্লাউডে সফলভাবে সংরক্ষিত হয়েছে!'
          : 'লেখক প্রোফাইল এই ডিভাইসে সেভ হয়েছে — ক্লাউড সিঙ্কের জন্য Google লগইন করুন।'
      );
    } catch (err) {
      showErr(err, 'সেভ করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const resetSubmissionComposer = () => {
    setEditingSubId(null);
    setSubTitle('');
    setSubKind('গল্প');
    setSubCategory('গল্প');
    setSubTarget('library');
    setSubExcerpt('');
    setSubCoverUrl('');
    setSubBody('');
  };

  const handleSaveSubmission = async (status: 'draft' | 'pending') => {
    if (!subTitle.trim() || !subBody.trim()) {
      setError('শিরোনাম ও মূল লেখা আবশ্যক।');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const authorLabel =
        wrName.trim() || profName.trim() || user?.displayName || 'মামার বই লেখক';
      const { record, syncedToCloud } = await saveWriterSubmissionCloud({
        user,
        authorName: authorLabel,
        editId: editingSubId || undefined,
        title: subTitle,
        kind: subKind,
        category: subCategory || subKind,
        target: subTarget,
        excerpt: subExcerpt,
        body: subBody,
        coverUrl: subCoverUrl,
        status,
      });

      // Mirror to legacy Supabase account only if user also linked Supabase email
      if (status === 'pending' && !editingSubId && sbSession?.user?.id && subTarget !== 'library') {
        try {
          if (subTarget === 'blog') {
            await sbAuthedInsert('blog_posts', {
              user_id: sbSession.user.id,
              title: subTitle.trim(),
              category: subKind,
              excerpt: subExcerpt.trim() || subBody.trim().slice(0, 200),
              body: subBody.trim(),
              author_name: authorLabel,
              status: 'pending',
            });
          } else if (subTarget === 'exchange') {
            await sbAuthedInsert('exchange_posts', {
              user_id: sbSession.user.id,
              title: subTitle.trim(),
              category: subKind,
              body: subBody.trim(),
              author_name: authorLabel,
              status: 'pending',
            });
          } else {
            await sbAuthedInsert('submissions', {
              user_id: sbSession.user.id,
              title: subTitle.trim(),
              kind: subKind,
              target: subTarget,
              body: subBody.trim(),
              status: 'pending',
            });
          }
          await loadSbData(sbSession);
        } catch {
          // Non-fatal; Firestore submission already succeeded!
        }
      }

      setFsSubs((prev) => {
        const filtered = prev.filter((item) => item.id !== record.id && item.id !== editingSubId);
        return [record, ...filtered].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      });
      resetSubmissionComposer();
      setWriterTab('works');

      if (status === 'draft') {
        showOk(
          syncedToCloud
            ? 'খসড়া (ড্রাফট) সফলভাবে সংরক্ষিত হয়েছে!'
            : 'খসড়া এই ডিভাইসে সংরক্ষিত হয়েছে!'
        );
      } else {
        showOk(
          syncedToCloud
            ? 'আপনার লেখা সফলভাবে জমা হয়েছে! অ্যাডমিন যাচাই শেষে প্রকাশিত হবে।'
            : 'লেখা সংরক্ষিত হয়েছে — ক্লাউডে জমা দিতে Google লগইন করুন।'
        );
      }
    } catch (err) {
      showErr(err, 'লেখা জমা দেওয়া যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitWriting = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSaveSubmission('pending');
  };

  const handleEditSubmission = (sub: WriterSubmissionRecord) => {
    setEditingSubId(sub.id);
    setSubTitle(sub.title);
    setSubKind(sub.kind);
    setSubCategory(sub.category || sub.kind);
    setSubTarget(sub.target);
    setSubExcerpt(sub.excerpt || '');
    setSubCoverUrl(sub.coverUrl || '');
    setSubBody(sub.body);
    setWriterTab('submit');
  };

  const handleDeleteSubmission = async (sub: WriterSubmissionRecord) => {
    setBusy(true);
    try {
      const ok = await deleteWriterSubmissionCloud(user, sub);
      if (ok) {
        setFsSubs((prev) => prev.filter((item) => item.id !== sub.id));
        showOk('লেখাটি মুছে ফেলা হয়েছে।');
      }
    } catch (err) {
      showErr(err, 'মুছে ফেলা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handlePromoteDraftToPending = async (sub: WriterSubmissionRecord) => {
    setBusy(true);
    try {
      const { record } = await saveWriterSubmissionCloud({
        user,
        authorName: sub.authorName,
        editId: sub.id,
        title: sub.title,
        kind: sub.kind,
        category: sub.category,
        target: sub.target,
        excerpt: sub.excerpt,
        body: sub.body,
        coverUrl: sub.coverUrl,
        status: 'pending',
      });
      setFsSubs((prev) =>
        prev.map((x) => (x.id === sub.id ? record : x))
      );
      showOk('লেখাটি প্রকাশের জন্য জমা দেওয়া হয়েছে!');
    } catch (err) {
      showErr(err, 'জমা দেওয়া যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkNotifRead = async (id: string) => {
    try {
      await sbAuthedUpdate('notifications', `?id=eq.${encodeURIComponent(id)}`, { is_read: true });
      setSbNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // ignore
    }
  };

  const handleApplyWriter = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const candidateName = profName.trim() || wrName.trim() || user?.displayName || '';
    const candidateBio = appBio.trim() || wrBio.trim() || wrShortBio.trim() || 'মামার বই-এ লেখক হিসেবে যুক্ত হতে চাই।';
    if (!candidateName) {
      setError('আবেদনের জন্য আপনার নাম প্রয়োজন।');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { record, syncedToCloud } = await submitAuthorApplicationCloud({
        user,
        name: candidateName,
        genres: appGenres.trim() || wrGenres.trim(),
        bio: candidateBio,
        sampleTitle: appSampleTitle.trim(),
        contactUrl: appContact.trim() || wrContact.trim(),
      });
      setFsApps((prev) => [record, ...prev]);

      if (sbSession?.user?.id) {
        await sbAuthedInsert('author_applications', {
          user_id: sbSession.user.id,
          name: candidateName,
          bio: candidateBio,
          status: 'pending',
        }).catch(() => null);
        await loadSbData(sbSession);
      }

      setAppSampleTitle('');
      setAppBio('');
      showOk(
        syncedToCloud
          ? 'লেখকের আবেদন সফলভাবে ক্লাউডে জমা হয়েছে!'
          : 'আবেদনটি সংরক্ষিত হয়েছে — ক্লাউডে পাঠাতে Google লগইন করুন।'
      );
    } catch (err) {
      showErr(err, 'আবেদন পাঠানো যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleAddFounderAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adTitle.trim() || !sbSession) return;
    setBusy(true);
    try {
      await sbAuthedInsert('founder_ads', {
        title: adTitle.trim(),
        body: adBody.trim(),
        link: adLink.trim(),
        active: true,
      });
      setAdTitle('');
      setAdBody('');
      setAdLink('');
      await loadSbData(sbSession);
      showOk('নতুন ঘোষণা/বিজ্ঞাপন যুক্ত হয়েছে!');
    } catch (err) {
      showErr(err, 'ঘোষণা যুক্ত করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const totalOrdersCount = fsOrders.length + sbOrders.length;
  const pendingOrdersCount =
    fsOrders.filter((o) => o.status === 'pending').length +
    sbOrders.filter((o) => o.status === 'pending').length;
  const unreadNotifCount = sbNotifs.filter((n) => !n.is_read).length;
  const wishlistBooks = books.filter((b) => wishIds.includes(b.id));
  const myPublishedBooks = books.filter(
    (b) =>
      wrName.trim().length > 1 &&
      b.author.toLowerCase().includes(wrName.trim().toLowerCase())
  );

  const canAccessWriter =
    isGoogleAdmin || sbRoles.isAdmin || sbRoles.isFounder || sbRoles.isAuthor || sbRoles.isWriter;

  const avatarSrc = profAvatar || sbProfile?.avatar_url || user?.photoURL || '/mamar-boi-logo.jpg';
  const displayName =
    profName || sbProfile?.full_name || user?.displayName || sbSession?.user.email?.split('@')[0] || 'আমার অ্যাকাউন্ট';

  const sbIsAdminEmail =
    Boolean(sbSession?.user?.email && sbSession.user.email.toLowerCase() === ADMIN_EMAIL);

  if (!user && !sbSession) {
    return (
      <div className="max-w-4xl mx-auto py-4 sm:py-8 space-y-4">
        <div className="flex items-center justify-between gap-3 max-w-[460px] mx-auto">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--dp-muted)] hover:text-[var(--dp-heading)] cursor-pointer transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>হোম পেজে ফিরুন</span>
          </button>
          <span className="text-[11px] font-bold tracking-[0.12em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
            {mode === 'writer' ? 'লেখক স্টুডিও লগইন' : 'মামার বই অ্যাকাউন্ট'}
          </span>
        </div>

        <LoginPanel
          variant="account"
          onGoogleSignIn={onGoogleSignIn}
          enableEmailAuth
          emailMode={sbAuthMode}
          onEmailModeChange={setSbAuthMode}
          emailValue={sbEmail}
          onEmailChange={setSbEmail}
          passwordValue={sbPass}
          onPasswordChange={setSbPass}
          nameValue={sbNameInput}
          onNameChange={setSbNameInput}
          onEmailSubmit={handleSbAuthSubmit}
          busy={busy}
          googleBusy={googleBusy}
          errorMsg={error || authError}
          noticeMsg={notice}
          suggestPopupHelp={Boolean(authError && authPopupHelp)}
          suggestDomainHelp={Boolean(authError && authDomainHelp)}
          onClearError={() => {
            setError('');
            onClearAuthError?.();
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Identity Card */}
      <section className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <img
          src={avatarSrc}
          alt={displayName}
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] shadow-md shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
            {mode === 'writer' ? 'WRITER & FOUNDER STUDIO' : 'MY MAMAR BOI ACCOUNT'}
          </div>
          <h1 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] flex items-center gap-1.5 truncate">
            <span className="truncate">
              {mode === 'writer' ? 'লেখক ও প্রতিষ্ঠাতা ড্যাশবোর্ড' : displayName}
            </span>
            {(mode === 'writer' || canAccessWriter) && <VerifiedTick size={18} />}
          </h1>
          <p className="text-xs text-[var(--dp-muted)] truncate">
            {user?.email ? `Google: ${user.email}` : 'Google লগইন করা নেই'}
            {sbSession?.user?.email ? ` • MAMAR BOI: ${sbSession.user.email}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {mode === 'account' ? (
            <button
              type="button"
              onClick={() => onNavigate('writer')}
              className="btn-3d-gold inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-bold cursor-pointer"
            >
              <Feather className="w-3.5 h-3.5" />
              <span>লেখক ড্যাশবোর্ড</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className="tile-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)] text-xs font-bold cursor-pointer"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>আমার প্রোফাইল</span>
            </button>
          )}

          {(isGoogleAdmin || sbRoles.isAdmin || sbIsAdminEmail) && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="btn-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
              <span>অ্যাডমিন প্যানেল</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSbAuthBox((v) => !v)}
            className="tile-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs font-semibold cursor-pointer hover:border-[var(--dp-accent)]"
          >
            <LogIn className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
            <span>{sbSession ? 'ইমেইল অ্যাকাউন্ট' : 'ইমেইল অ্যাকাউন্ট যুক্ত করুন'}</span>
          </button>

          {user && (
            <button
              type="button"
              onClick={onGoogleSignOut}
              className="tile-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-semibold hover:bg-[var(--dp-surface-alt)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>লগআউট</span>
            </button>
          )}
        </div>
      </section>

      {/* One-Click Admin Google Upgrade Banner when signed in via Supabase admin email */}
      {sbIsAdminEmail && !isGoogleAdmin && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-[var(--dp-heading)] flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]" />
              <span>অ্যাডমিন প্যানেল খুলতে এক ক্লিকে Google লগইন করুন</span>
            </div>
            <p className="text-xs text-[var(--dp-ink)]/80 leading-relaxed">
              আপনি ইমেইল ({sbSession?.user.email}) দিয়ে লগইন আছেন। লাইভ ডাটাবেস সেভ ও সম্পূর্ণ অ্যাডমিন প্যানেলের জন্য একই জিমেইল ({ADMIN_EMAIL}) দিয়ে Google লগইন করুন।
            </p>
          </div>
          <button
            type="button"
            disabled={googleBusy}
            onClick={() => onGoogleSignIn()}
            className="btn-3d shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Shield className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
            <span>{googleBusy ? 'চালু হচ্ছে...' : 'Google দিয়ে অ্যাডমিন খুলুন'}</span>
          </button>
        </div>
      )}

      {/* Connected / Link Supabase Email Account Box */}
      {showSbAuthBox && (
        <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
          {sbSession ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs space-y-1">
                <div className="font-bold text-[var(--dp-heading)]">
                  সংযুক্ত MAMAR BOI ইমেইল অ্যাকাউন্ট: {sbSession.user.email}
                </div>
                <div className="text-[var(--dp-muted)]">
                  রোল: {sbRoles.roles.length > 0 ? sbRoles.roles.join(', ') : 'সাধারণ পাঠক'}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => loadSbData(sbSession)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--dp-border)] text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>রিফ্রেশ</span>
                </button>
                <button
                  type="button"
                  onClick={handleSbSignOut}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>ইমেইল লগআউট</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSbAuthSubmit} className="space-y-3 max-w-md">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSbAuthMode('login')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    sbAuthMode === 'login'
                      ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                      : 'bg-[var(--dp-surface-alt)] text-[var(--dp-ink)]'
                  }`}
                >
                  আগের অ্যাকাউন্ট লগইন
                </button>
                <button
                  type="button"
                  onClick={() => setSbAuthMode('signup')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    sbAuthMode === 'signup'
                      ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                      : 'bg-[var(--dp-surface-alt)] text-[var(--dp-ink)]'
                  }`}
                >
                  নতুন অ্যাকাউন্ট খুলুন
                </button>
              </div>
              {sbAuthMode === 'signup' && (
                <input
                  required
                  type="text"
                  placeholder="আপনার পূর্ণ নাম"
                  value={sbNameInput}
                  onChange={(e) => setSbNameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
              )}
              <input
                required
                type="email"
                placeholder="ইমেইল ঠিকানা"
                value={sbEmail}
                onChange={(e) => setSbEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                required
                type="password"
                placeholder="পাসওয়ার্ড"
                value={sbPass}
                onChange={(e) => setSbPass(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-3d-gold px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {busy
                  ? 'অপেক্ষা করুন...'
                  : sbAuthMode === 'login'
                  ? 'লগইন করুন'
                  : 'অ্যাকাউন্ট তৈরি করুন'}
              </button>
            </form>
          )}
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* ================================================================= */}
      {/* MODE 1: ORDINARY USER PROFILE (ALL ORIGINAL FEATURES RESTORED)    */}
      {/* ================================================================= */}
      {mode === 'account' && (
        <div className="space-y-6">
          {accTab !== 'grid' && (
            <button
              type="button"
              onClick={() => setAccTab('grid')}
              className="tile-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-bold cursor-pointer hover:border-[var(--dp-accent)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>ড্যাশবোর্ডে ফিরুন</span>
            </button>
          )}

          {accTab === 'grid' && (
            <>
              {/* Quick 3D KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {[
                  { label: 'মোট অর্ডার', val: totalOrdersCount, icon: Package, tone: 'emerald' as Icon3DTone },
                  { label: 'অপেক্ষমাণ অর্ডার', val: pendingOrdersCount, icon: RefreshCw, tone: 'amber' as Icon3DTone },
                  {
                    label: 'ডাউনলোড / ই-বুক',
                    val:
                      sbDownloads.length +
                      extractUnlockedEbookItems(fsOrders, books, rawBooks, pdfs).length,
                    icon: Download,
                    tone: 'teal' as Icon3DTone,
                  },
                  { label: 'পছন্দের তালিকা', val: wishIds.length, icon: Heart, tone: 'rose' as Icon3DTone },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="tile-3d group rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-4 flex items-center gap-3"
                  >
                    <Icon3D icon={s.icon} tone={s.tone} size="sm" />
                    <div className="min-w-0">
                      <div className="font-serif-bn text-xl sm:text-2xl font-bold text-[var(--dp-heading)] tabular-nums leading-none">
                        {s.val}
                      </div>
                      <div className="text-[11px] text-[var(--dp-muted)] mt-1 truncate">{s.label}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Original accGrid Tile Menu */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {[
                  {
                    id: 'orders',
                    label: 'আমার অর্ডার ও ট্র্যাকিং',
                    sub: 'অর্ডার ও ডেলিভারি স্ট্যাটাস',
                    icon: Package,
                    tone: 'emerald' as Icon3DTone,
                    badge: pendingOrdersCount > 0 ? String(pendingOrdersCount) : '',
                    action: () => setAccTab('orders'),
                  },
                  {
                    id: 'dls',
                    label: 'আমার ডাউনলোড',
                    sub: 'কেনা ও ফ্রি ই-বুক',
                    icon: Download,
                    tone: 'teal' as Icon3DTone,
                    badge: (() => {
                      const totalDl =
                        sbDownloads.length +
                        extractUnlockedEbookItems(fsOrders, books, rawBooks, pdfs).length;
                      return totalDl > 0 ? String(totalDl) : '';
                    })(),
                    action: () => setAccTab('downloads'),
                  },
                  {
                    id: 'wish',
                    label: 'পছন্দের বই (Wishlist)',
                    sub: 'সংরক্ষিত তালিকা',
                    icon: Heart,
                    tone: 'rose' as Icon3DTone,
                    badge: wishIds.length > 0 ? String(wishIds.length) : '',
                    action: () => setAccTab('wish'),
                  },
                  {
                    id: 'shelf',
                    label: 'আমার তাক ও ডায়েরি',
                    sub: 'বুকমার্ক ও পড়ার নোট',
                    icon: NotebookPen,
                    tone: 'amber' as Icon3DTone,
                    badge: '',
                    action: onOpenDiary,
                  },
                  {
                    id: 'blog',
                    label: 'আমার ব্লগ',
                    sub: 'কমিউনিটি পোস্ট ও স্ট্যাটাস',
                    icon: FileText,
                    tone: 'indigo' as Icon3DTone,
                    badge: sbBlogs.length > 0 ? String(sbBlogs.length) : '',
                    action: () => setAccTab('blog'),
                  },
                  {
                    id: 'subs',
                    label: 'আমার লেখা',
                    sub: 'ম্যাগাজিন ও জমা দেওয়া লেখা',
                    icon: PenTool,
                    tone: 'gold' as Icon3DTone,
                    badge: sbSubs.length > 0 ? String(sbSubs.length) : '',
                    action: () => setAccTab('subs'),
                  },
                  {
                    id: 'xchg',
                    label: 'বই বিনিময়',
                    sub: 'বিনিময় পোস্টসমূহ',
                    icon: Repeat2,
                    tone: 'sky' as Icon3DTone,
                    badge: sbExchanges.length > 0 ? String(sbExchanges.length) : '',
                    action: () => setAccTab('exchange'),
                  },
                  {
                    id: 'notif',
                    label: 'নোটিফিকেশন',
                    sub: 'ঘোষণা ও আপডেট',
                    icon: Bell,
                    tone: 'amber' as Icon3DTone,
                    badge: unreadNotifCount > 0 ? String(unreadNotifCount) : '',
                    action: () => setAccTab('notif'),
                  },
                  {
                    id: 'prof',
                    label: 'প্রোফাইল সম্পাদনা',
                    sub: 'নাম, ফোন, ঠিকানা ও ছবি',
                    icon: UserIcon,
                    tone: 'navy' as Icon3DTone,
                    badge: '',
                    action: () => setAccTab('prof'),
                  },
                  {
                    id: 'writer',
                    label: canAccessWriter ? 'লেখক স্টুডিও / প্রতিষ্ঠাতা' : 'লেখকের আবেদন',
                    sub: canAccessWriter ? 'প্রোফাইল, লেখা ও সম্মানী' : 'মামার বই-এ লিখুন',
                    icon: Feather,
                    tone: 'olive' as Icon3DTone,
                    badge: '',
                    action: () => onNavigate('writer'),
                  },
                  {
                    id: 'quotes',
                    label: 'ছবি দিয়ে উক্তি তৈরি',
                    sub: '২৬টি ডিজাইন',
                    icon: Sparkles,
                    tone: 'plum' as Icon3DTone,
                    badge: '',
                    action: () => onNavigate('quotes'),
                  },
                  {
                    id: 'themes',
                    label: '১২টি কালার থিম',
                    sub: 'উপরের প্যালেট আইকন দেখুন',
                    icon: Palette,
                    tone: 'crimson' as Icon3DTone,
                    badge: '',
                    action: () => onNavigate('home'),
                  },
                ].map((tile) => (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={tile.action}
                      className="group relative tile-3d text-left p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] cursor-pointer flex flex-col gap-3"
                    >
                      <Icon3D icon={tile.icon} tone={tile.tone} size="md" />
                      <div>
                        <div className="font-bold text-sm text-[var(--dp-heading)] leading-snug">
                          {tile.label}
                        </div>
                        <div className="text-[11px] text-[var(--dp-muted)] mt-0.5">
                          {tile.sub}
                        </div>
                      </div>
                      {tile.badge && (
                        <span className="absolute top-3 right-3 min-w-[22px] h-5 px-1.5 rounded-full bg-[var(--dp-accent)] text-white text-[10px] font-bold flex items-center justify-center shadow tabular-nums">
                          {tile.badge}
                        </span>
                      )}
                    </button>
                ))}
              </div>
            </>
          )}

          {/* TAB: ORDERS & SHIPPING TRACKER */}
          {accTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Icon3D icon={Package} tone="emerald" size="sm" />
                <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                  আমার অর্ডার ও ডেলিভারি ট্র্যাকিং
                </h2>
              </div>

              {fsOrders.length === 0 && sbOrders.length === 0 ? (
                <div className="surface-3d p-10 rounded-2xl border border-dashed border-[var(--dp-border)] bg-[var(--dp-surface)] text-center text-sm text-[var(--dp-muted)]">
                  এখনো কোনো অর্ডার পাওয়া যায়নি। আগের অর্ডার দেখতে চাইলে উপরের «আগের অ্যাকাউন্ট যুক্ত করুন» বাটনে ক্লিক করে ইমেইল দিয়ে লগইন করুন।
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Firestore Orders */}
                  {fsOrders.map((ord) => {
                    const shipIdx =
                      ord.status === 'delivered'
                        ? 3
                        : ord.status === 'shipped'
                        ? 2
                        : ord.status === 'confirmed'
                        ? 1
                        : 0;
                    return (
                      <div
                        key={`fs-${ord.id}`}
                        className="surface-3d p-5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-sm text-[var(--dp-heading)]">
                            অর্ডার #{ord.id.slice(0, 6).toUpperCase()} · নতুন সিস্টেম
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-[var(--dp-surface-alt)] text-[var(--dp-heading)] text-[11px] font-bold">
                            {FS_STATUS_LABEL[ord.status] || ord.status}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--dp-muted)]">
                          {ord.items.map((i) => `${i.title} ×${i.qty}`).join(', ')}
                        </div>
                        <div className="text-xs font-semibold text-[var(--dp-ink)] tabular-nums">
                          মোট: ৳ {ord.total}
                          {ord.items.every((it) => it.format === 'ebook')
                            ? ' • ডিজিটাল ই-বুক'
                            : ` • ${ord.zone === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'}`}
                          {ord.note ? ` • ${ord.note}` : ''}
                        </div>
                        {ord.items.some((it) => it.format === 'ebook') && (
                          ord.status === 'confirmed' || ord.status === 'delivered' ? (
                            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold">ই-বুক আনলক হয়েছে!</span>
                              <button
                                type="button"
                                onClick={() => setAccTab('downloads')}
                                className="font-bold underline cursor-pointer"
                              >
                                «আমার ডাউনলোড»-এ দেখুন →
                              </button>
                            </div>
                          ) : ord.status === 'pending' ? (
                            <div className="text-[11px] text-[var(--dp-muted)] bg-[var(--dp-surface-alt)]/60 p-2 rounded-lg">
                              অ্যাডমিন কনফার্ম করলেই «আমার ডাউনলোড» সেকশনে ডাউনলোড ও পড়ার বাটন স্বয়ংক্রিয়ভাবে চালু হবে।
                            </div>
                          ) : null
                        )}
                        {ord.status !== 'cancelled' && (
                          <div className="grid grid-cols-4 gap-1.5 pt-1">
                            {SHIP_STEPS.map((st, idx) => (
                              <div key={st.key} className="space-y-1 text-center">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    idx <= shipIdx
                                      ? 'bg-[var(--dp-accent)]'
                                      : 'bg-[var(--dp-border)]'
                                  }`}
                                />
                                <div className="text-[10px] text-[var(--dp-muted)]">{st.label}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Supabase Historical Orders */}
                  {sbOrders.map((ord) => {
                    const shipIdx = Math.max(
                      0,
                      SHIP_STEPS.findIndex((s) => s.key === (ord.ship_status || 'new'))
                    );
                    const items =
                      ord.order_items && ord.order_items.length > 0
                        ? ord.order_items
                        : ord.books
                        ? [{ qty: 1, books: ord.books }]
                        : [];
                    return (
                      <div
                        key={`sb-${ord.id}`}
                        className="surface-3d p-5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-sm text-[var(--dp-heading)]">
                            অর্ডার #{String(ord.id).slice(0, 6).toUpperCase()} · MAMAR BOI
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-[var(--dp-surface-alt)] text-[var(--dp-heading)] text-[11px] font-bold">
                            {SB_STATUS_LABEL[ord.status || 'pending'] || ord.status}
                          </span>
                        </div>
                        <div className="space-y-1">
                          {items.map((it, idx) => (
                            <div key={idx} className="flex items-center gap-2.5 text-xs">
                              {it.books?.cover_thumb || it.books?.cover_url ? (
                                <img
                                  src={it.books.cover_thumb || it.books.cover_url}
                                  alt=""
                                  className="w-8 h-11 rounded object-cover"
                                />
                              ) : (
                                <div className="w-8 h-11 rounded bg-[var(--dp-surface-alt)]" />
                              )}
                              <span className="font-semibold text-[var(--dp-ink)]">
                                {it.books?.title || 'বই'} {it.qty && it.qty > 1 ? `× ${it.qty}` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="text-xs text-[var(--dp-muted)] tabular-nums">
                          মোট ৳ {ord.amount || 0}
                          {ord.discount ? ` • ছাড় ৳ ${ord.discount}` : ''}
                          {ord.delivery_fee ? ` • ডেলিভারি ৳ ${ord.delivery_fee}` : ''}
                          {ord.trx_id ? ` • TrxID: ${ord.trx_id}` : ''}
                        </div>
                        {ord.status === 'approved' && (
                          <div className="grid grid-cols-4 gap-1.5 pt-1">
                            {SHIP_STEPS.map((st, idx) => (
                              <div key={st.key} className="space-y-1 text-center">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    idx <= shipIdx
                                      ? 'bg-emerald-600'
                                      : 'bg-[var(--dp-border)]'
                                  }`}
                                />
                                <div className="text-[10px] text-[var(--dp-muted)]">{st.label}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: DOWNLOADS */}
          {accTab === 'downloads' && (() => {
            const unlockedFsEbooks = extractUnlockedEbookItems(fsOrders, books, rawBooks, pdfs);
            const totalCount = unlockedFsEbooks.length + sbDownloads.length;
            return (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <Icon3D icon={Download} tone="teal" size="sm" />
                  <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                    আমার ডাউনলোড ও ই-বুক ({totalCount})
                  </h2>
                </div>
                {totalCount === 0 ? (
                  <div className="surface-3d p-8 rounded-2xl border border-dashed border-[var(--dp-border)] bg-[var(--dp-surface)] text-center text-sm text-[var(--dp-muted)] space-y-3">
                    <p>এখনো কোনো কনফার্মড ই-বুক বা ডাউনলোড রেকর্ড পাওয়া যায়নি। ই-বুক অর্ডার কনফার্ম হলে এখানে স্বয়ংক্রিয়ভাবে দেখাবে।</p>
                    <button
                      type="button"
                      onClick={() => onNavigate('pdf')}
                      className="btn-3d px-4 py-2 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
                    >
                      পিডিএফ পাঠাগারে যান
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {unlockedFsEbooks.map((item) => (
                      <div
                        key={item.key}
                        className="tile-3d group p-4 rounded-2xl border border-emerald-500/40 bg-[var(--dp-surface)] space-y-3"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="book-3d-wrap shrink-0">
                            <div className="book-3d w-12 h-16 rounded-md overflow-hidden bg-[var(--dp-navy)]">
                              <img
                                src={resolveBookCover({
                                  id: item.bookId,
                                  title: item.title,
                                  coverUrl: item.coverUrl,
                                })}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                              ✓ কনফার্মড ই-বুক · আনলকড
                            </div>
                            <div className="font-bold text-sm text-[var(--dp-heading)] truncate mt-0.5">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[var(--dp-muted)] mt-0.5">
                              {item.author ? `${item.author} · ` : ''}
                              {item.createdAt ? new Date(item.createdAt).toLocaleDateString('bn-BD') : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-[var(--dp-border)]/70">
                          {item.downloadUrl ? (
                            <a
                              href={
                                item.downloadUrl.startsWith('/')
                                  ? item.downloadUrl
                                  : `/api/pdf-proxy?url=${encodeURIComponent(item.downloadUrl)}`
                              }
                              download={`${item.title}.pdf`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-3d-gold flex-1 py-2 px-3 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>ডাউনলোড করুন</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const txt = `${item.title}\nলেখক: ${item.author || 'মামার বই'}\n\n${item.book?.description || 'কনফার্মড ই-বুক কপি।'}`;
                                const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = `${item.title}.txt`;
                                a.click();
                                URL.revokeObjectURL(url);
                              }}
                              className="btn-3d-gold flex-1 py-2 px-3 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>ডাউনলোড করুন</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              if (item.pdf && onOpenPdf) {
                                onOpenPdf(item.pdf);
                              } else if (item.book) {
                                onOpenBook(item.book);
                              } else {
                                onNavigate('pdf');
                              }
                            }}
                            className="btn-3d flex-1 py-2 px-3 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                            <span>অনলাইনে পড়ুন</span>
                          </button>
                        </div>
                      </div>
                    ))}

                    {sbDownloads.map((dl, i) => (
                      <div
                        key={dl.id || i}
                        className="tile-3d group p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center gap-3.5"
                      >
                        <div className="book-3d-wrap shrink-0">
                          <div className="book-3d w-12 h-16 rounded-md overflow-hidden bg-[var(--dp-navy)]">
                            <img
                              src={resolveBookCover({
                                id: dl.id || String(i),
                                title: dl.books?.title || 'ই-বুক',
                                coverUrl: dl.books?.cover_url,
                              })}
                              alt={dl.books?.title || 'ই-বুক'}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[var(--dp-heading)] truncate">
                            {dl.books?.title || 'ই-বুক'}
                          </div>
                          <div className="text-[11px] text-[var(--dp-muted)] mt-0.5">
                            {dl.created_at ? new Date(dl.created_at).toLocaleDateString('bn-BD') : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB: WISHLIST */}
          {accTab === 'wish' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Icon3D icon={Heart} tone="rose" size="sm" />
                <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                  পছন্দের বই (Wishlist — {wishlistBooks.length})
                </h2>
              </div>
              {wishlistBooks.length === 0 ? (
                <div className="surface-3d p-8 rounded-2xl border border-dashed border-[var(--dp-border)] bg-[var(--dp-surface)] text-center text-sm text-[var(--dp-muted)] space-y-3">
                  <p>আপনার পছন্দের তালিকায় এখনো কোনো বই যোগ করেননি। নিচের তালিকা থেকে যেকোনো বই যুক্ত করুন:</p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {books.slice(0, 6).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => toggleWishlist(b.id)}
                        className="tile-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-semibold cursor-pointer hover:border-[var(--dp-accent)]"
                      >
                        <Plus className="w-3 h-3 text-[var(--dp-accent)]" />
                        <span>{b.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {wishlistBooks.map((b) => (
                    <div
                      key={b.id}
                      className="tile-3d group rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-3.5 space-y-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenBook(b)}
                        className="w-full text-left cursor-pointer space-y-2.5"
                      >
                        <div className="book-3d-wrap px-2 pt-1">
                          <div className="book-3d aspect-[2/3] w-full rounded-lg overflow-hidden bg-[var(--dp-navy)]">
                            <img
                              src={resolveBookCover(b)}
                              alt={b.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>
                        <div>
                          <div className="font-bold text-sm text-[var(--dp-heading)] line-clamp-1">{b.title}</div>
                          <div className="text-[11px] text-[var(--dp-muted)] mt-0.5">
                            <VerifiedAuthor name={b.author} tickSize={12} />
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(b.id)}
                        className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border border-[var(--dp-border)] hover:bg-red-500/10 text-[11px] font-semibold text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>সরিয়ে ফেলুন</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: MY BLOG / SUBMISSIONS / EXCHANGE */}
          {(accTab === 'blog' || accTab === 'subs' || accTab === 'exchange') && (
            <div className="space-y-5">
              <div className="flex items-center gap-2.5">
                <Icon3D
                  icon={accTab === 'blog' ? FileText : accTab === 'subs' ? PenTool : Repeat2}
                  tone={accTab === 'blog' ? 'indigo' : accTab === 'subs' ? 'gold' : 'sky'}
                  size="sm"
                />
                <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                  {accTab === 'blog'
                    ? 'আমার ব্লগ পোস্টসমূহ'
                    : accTab === 'subs'
                    ? 'আমার জমা দেওয়া লেখা'
                    : 'আমার বই বিনিময় পোস্ট'}
                </h2>
              </div>

              <form
                onSubmit={(e) => {
                  setSubTarget(accTab === 'blog' ? 'blog' : accTab === 'exchange' ? 'exchange' : 'self');
                  handleSubmitWriting(e);
                }}
                className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3"
              >
                <div className="font-bold text-sm">
                  {accTab === 'blog'
                    ? 'নতুন ব্লগ লিখুন'
                    : accTab === 'exchange'
                    ? 'নতুন বিনিময় পোস্ট দিন'
                    : 'নতুন লেখা পাঠান'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    required
                    type="text"
                    placeholder="শিরোনাম *"
                    value={subTitle}
                    onChange={(e) => setSubTitle(e.target.value)}
                    className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="বিভাগ (গল্প/কবিতা/বই)"
                    value={subKind}
                    onChange={(e) => setSubKind(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
                <textarea
                  required
                  rows={4}
                  placeholder="বিস্তারিত লিখুন..."
                  value={subBody}
                  onChange={(e) => setSubBody(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  onClick={() =>
                    setSubTarget(
                      accTab === 'blog' ? 'blog' : accTab === 'exchange' ? 'exchange' : 'self'
                    )
                  }
                  className="btn-3d inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                  <span>জমা দিন</span>
                </button>
              </form>

              <div className="space-y-2.5">
                {(accTab === 'blog' ? sbBlogs : accTab === 'subs' ? sbSubs : sbExchanges).map(
                  (item) => (
                    <div
                      key={item.id}
                      className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-sm text-[var(--dp-heading)]">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[var(--dp-muted)]">
                          {'kind' in item
                            ? item.kind
                            : 'category' in item
                            ? item.category
                            : ''}{' '}
                          •{' '}
                          {item.created_at
                            ? new Date(item.created_at).toLocaleDateString('bn-BD')
                            : ''}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[var(--dp-surface-alt)] text-[11px] font-bold">
                        {item.status === 'selected'
                          ? 'নির্বাচিত'
                          : item.status === 'approved'
                          ? 'প্রকাশিত'
                          : item.status === 'rejected'
                          ? 'বাতিল'
                          : 'যাচাই চলছে'}
                      </span>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {/* TAB: NOTIFICATIONS */}
          {accTab === 'notif' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <Icon3D icon={Bell} tone="amber" size="sm" />
                <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                  নোটিফিকেশন ({unreadNotifCount} অপঠিত)
                </h2>
              </div>
              {sbNotifs.length === 0 ? (
                <div className="surface-3d p-8 rounded-2xl border border-dashed border-[var(--dp-border)] bg-[var(--dp-surface)] text-center text-sm text-[var(--dp-muted)]">
                  কোনো নতুন নোটিফিকেশন নেই।
                </div>
              ) : (
                sbNotifs.map((n) => (
                  <div
                    key={n.id}
                    className={`tile-3d p-4 rounded-2xl border ${
                      n.is_read
                        ? 'border-[var(--dp-border)] bg-[var(--dp-surface)]'
                        : 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)]/50'
                    } flex items-start justify-between gap-3`}
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-sm text-[var(--dp-heading)]">{n.title}</div>
                      <p className="text-xs text-[var(--dp-muted)]">{n.body}</p>
                    </div>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={() => handleMarkNotifRead(n.id)}
                        className="text-[11px] font-bold text-[var(--dp-accent-dark)] cursor-pointer shrink-0"
                      >
                        পঠিত
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB: PROFILE EDIT */}
          {accTab === 'prof' && (
            <form
              onSubmit={handleSaveProfile}
              className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 max-w-xl"
            >
              <div className="flex items-center gap-2.5">
                <Icon3D icon={UserIcon} tone="navy" size="sm" />
                <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                  প্রোফাইল সম্পাদনা
                </h2>
              </div>
              <div className="flex items-center gap-4">
                <img
                  src={avatarSrc}
                  alt={displayName}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-[var(--dp-accent)] shadow-md"
                />
                <input
                  type="url"
                  placeholder="প্রোফাইল ছবির লিংক (https://...)"
                  value={profAvatar}
                  onChange={(e) => setProfAvatar(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="আপনার পূর্ণ নাম"
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <input
                type="tel"
                placeholder="মোবাইল নম্বর"
                value={profPhone}
                onChange={(e) => setProfPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <textarea
                rows={2}
                placeholder="ডেলিভারি ঠিকানা"
                value={profAddress}
                onChange={(e) => setProfAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-3d inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
              >
                <Save className="w-4 h-4 text-[var(--dp-accent)]" />
                <span>সেভ করুন</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* MODE 2: WRITER & FOUNDER DASHBOARD (fdashH + writerView RESTORED) */}
      {/* ================================================================= */}
      {mode === 'writer' && (
        <div className="space-y-6">
          {/* Studio KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {[
              { label: 'প্রকাশিত বই', val: myPublishedBooks.length, icon: BookOpen, tone: 'gold' as Icon3DTone },
              { label: 'মোট লেখা ও ড্রাফট', val: fsSubs.length + sbSubs.length, icon: FileText, tone: 'indigo' as Icon3DTone },
              { label: 'অনুমোদিত লেখা', val: fsSubs.filter((s) => s.status === 'approved').length + sbSubs.filter((s) => s.status === 'approved').length, icon: CheckCircle2, tone: 'emerald' as Icon3DTone },
              { label: 'যাচাই চলছে', val: fsSubs.filter((s) => s.status === 'pending').length + sbSubs.filter((s) => s.status === 'pending').length, icon: RefreshCw, tone: 'amber' as Icon3DTone },
            ].map((stat) => (
              <div
                key={stat.label}
                className="tile-3d rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-4 flex items-center gap-3"
              >
                <Icon3D icon={stat.icon} tone={stat.tone} size="sm" />
                <div className="min-w-0">
                  <div className="font-serif-bn text-xl sm:text-2xl font-bold text-[var(--dp-heading)] tabular-nums leading-none">
                    {stat.val}
                  </div>
                  <div className="text-[11px] text-[var(--dp-muted)] mt-1 truncate">
                    {stat.label}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* 3D Writer Dashboard Tabs */}
          <div className="flex flex-wrap gap-2.5">
            {(
              [
                ['profile', 'লেখক প্রোফাইল ও পরিচিতি', UserIcon, 'navy'],
                ['works', 'আমার লেখা ও প্রকাশিত বই', BookOpen, 'gold'],
                ['submit', editingSubId ? 'লেখা সম্পাদনা করুন' : 'নতুন লেখা / ড্রাফট লিখুন', PenTool, 'indigo'],
                ['payouts', 'আবেদন ও পেআউট', Wallet, 'emerald'],
                ['ads', 'ঘোষণা ও বিজ্ঞাপন', Megaphone, 'rose'],
              ] as const
            ).map(([k, label, Icon, tone]) => (
              <button
                key={k}
                type="button"
                onClick={() => setWriterTab(k)}
                className={`tile-3d group inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold cursor-pointer border ${
                  writerTab === k
                    ? 'bg-[var(--dp-navy)] text-[#fbf7ee] border-[var(--dp-accent)]'
                    : 'bg-[var(--dp-surface)] border-[var(--dp-border)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)]'
                }`}
              >
                <Icon3D icon={Icon} tone={tone} size="sm" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {writerTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <form
                onSubmit={handleSaveWriterProfile}
                className="lg:col-span-8 surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Icon3D icon={Feather} tone="gold" size="sm" />
                    <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                      লেখক / প্রতিষ্ঠাতা প্রোফাইল সম্পাদনা
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {user
                      ? 'Google ক্লাউড সিঙ্ক সক্রিয়'
                      : 'স্থানীয় ড্রাফট সক্রিয় (ক্লাউড সিঙ্কে Google লগইন করুন)'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="লেখকের নাম *"
                    value={wrName}
                    onChange={(e) => setWrName(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="পদবি (বাংলা)"
                    value={wrDesigBn}
                    onChange={(e) => setWrDesigBn(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="পদবি (ইংরেজি)"
                    value={wrDesigEn}
                    onChange={(e) => setWrDesigEn(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="সাহিত্য ধারা (যেমন: গল্প, কবিতা, উপন্যাস)"
                    value={wrGenres}
                    onChange={(e) => setWrGenres(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="url"
                    placeholder="প্রোফাইল ছবির লিংক (https://...)"
                    value={wrPhoto}
                    onChange={(e) => setWrPhoto(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="url"
                    placeholder="কভার ছবির লিংক (https://...)"
                    value={wrCover}
                    onChange={(e) => setWrCover(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>

                <textarea
                  rows={2}
                  placeholder="সংক্ষিপ্ত পরিচিতি"
                  value={wrShortBio}
                  onChange={(e) => setWrShortBio(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
                <textarea
                  rows={4}
                  placeholder="বিস্তারিত পরিচিতি ও সাহিত্যিক পটভূমি"
                  value={wrBio}
                  onChange={(e) => setWrBio(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <textarea
                    rows={2}
                    placeholder="ভিশন (ঐচ্ছিক)"
                    value={wrVision}
                    onChange={(e) => setWrVision(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <textarea
                    rows={2}
                    placeholder="মিশন (ঐচ্ছিক)"
                    value={wrMission}
                    onChange={(e) => setWrMission(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="পাঠকদের উদ্দেশ্যে বার্তা"
                  value={wrMessage}
                  onChange={(e) => setWrMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
                <input
                  type="url"
                  placeholder="যোগাযোগ / সামাজিক প্রোফাইল লিংক (https://...)"
                  value={wrContact}
                  onChange={(e) => setWrContact(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-3d inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4 text-[var(--dp-accent)]" />
                  <span>{busy ? 'সংরক্ষণ হচ্ছে...' : 'লেখক প্রোফাইল সেভ করুন'}</span>
                </button>
              </form>

              {/* Live Author Profile Preview Card */}
              <div className="lg:col-span-4 surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] overflow-hidden lg:sticky lg:top-24">
                <div className="h-24 bg-gradient-to-br from-[#101a36] to-[#1e3162] relative">
                  {wrCover && /^https?:\/\//i.test(wrCover) && (
                    <img src={wrCover} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover opacity-65" />
                  )}
                </div>
                <div className="px-5 pb-5 -mt-10 relative space-y-3">
                  <img
                    src={wrPhoto || avatarSrc}
                    alt={wrName || 'লেখক'}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-2xl object-cover border-4 border-[var(--dp-surface)] shadow-lg bg-[var(--dp-surface-alt)]"
                  />
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                      {wrDesigEn || 'Author, MAMAR BOI'}
                    </div>
                    <h3 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)] flex items-center gap-1.5">
                      <span>{wrName || displayName}</span>
                      <VerifiedTick size={16} />
                    </h3>
                    <div className="text-xs text-[var(--dp-muted)]">{wrDesigBn}</div>
                  </div>
                  {wrGenres && (
                    <div className="text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                      ধারা: {wrGenres}
                    </div>
                  )}
                  <p className="text-xs text-[var(--dp-ink)]/85 leading-relaxed line-clamp-4">
                    {wrShortBio || wrBio || 'আপনার পরিচিতি এখানে সরাসরি লাইভ প্রিভিউ হিসেবে দেখা যাবে।'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      resetSubmissionComposer();
                      setWriterTab('submit');
                    }}
                    className="w-full btn-3d-gold py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>নতুন লেখা শুরু করুন</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {writerTab === 'works' && (
            <div className="space-y-6">
              {/* My Cloud & Local Submissions / Drafts */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Icon3D icon={PenTool} tone="indigo" size="sm" />
                    <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                      আমার লেখা ও খসড়া ({fsSubs.length})
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', 'সব'],
                        ['draft', 'খসড়া'],
                        ['pending', 'যাচাই চলছে'],
                        ['approved', 'অনুমোদিত'],
                        ['rejected', 'সংশোধন'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSubFilter(k)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border transition ${
                          subFilter === k
                            ? 'bg-[var(--dp-navy)] text-[#fbf7ee] border-[var(--dp-navy)]'
                            : 'bg-[var(--dp-surface)] border-[var(--dp-border)] text-[var(--dp-muted)] hover:text-[var(--dp-heading)]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        resetSubmissionComposer();
                        setWriterTab('submit');
                      }}
                      className="btn-3d-gold px-3 py-1.5 rounded-lg text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>নতুন লেখা</span>
                    </button>
                  </div>
                </div>

                {filterSubmissionsByStatus(fsSubs, subFilter).length === 0 ? (
                  <div className="surface-3d p-8 rounded-2xl border border-dashed border-[var(--dp-border)] bg-[var(--dp-surface)] text-center space-y-3">
                    <p className="text-sm text-[var(--dp-muted)]">
                      এই তালিকায় এখনো কোনো লেখা বা খসড়া নেই।
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        resetSubmissionComposer();
                        setWriterTab('submit');
                      }}
                      className="btn-3d-gold px-4 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>প্রথম লেখা লিখুন</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filterSubmissionsByStatus(fsSubs, subFilter).map((sub) => (
                      <div
                        key={sub.id}
                        className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                              {WRITER_SUBMISSION_TARGET_LABEL[sub.target]} · {sub.kind}
                            </span>
                            <span
                              className={`font-bold ${
                                sub.status === 'approved'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : sub.status === 'rejected'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : sub.status === 'draft'
                                  ? 'text-[var(--dp-muted)]'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {WRITER_SUBMISSION_STATUS_LABEL[sub.status]}
                              {sub.isLocalOnly ? ' (লোকাল)' : ''}
                            </span>
                          </div>
                          <h3 className="font-serif-bn font-bold text-base text-[var(--dp-heading)] line-clamp-1">
                            {sub.title}
                          </h3>
                          <p className="text-xs text-[var(--dp-muted)] line-clamp-2 leading-relaxed">
                            {sub.excerpt || sub.body.slice(0, 140)}
                          </p>
                          {sub.adminNote && (
                            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 rounded-lg px-2.5 py-1.5">
                              সম্পাদক নোট: {sub.adminNote}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--dp-border)]/70">
                          <button
                            type="button"
                            onClick={() => setPreviewSub(sub)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--dp-border)] text-[11px] font-semibold hover:border-[var(--dp-accent)] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>প্রিভিউ</span>
                          </button>
                          {(sub.status === 'draft' || sub.status === 'rejected') && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleEditSubmission(sub)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/12 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>এডিট</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handlePromoteDraftToPending(sub)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--dp-navy)] text-[#fbf7ee] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                              >
                                <Send className="w-3 h-3" />
                                <span>জমা দিন</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteSubmission(sub)}
                            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-600 text-[11px] font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>মুছুন</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Published Books */}
              <div className="space-y-3 pt-4 border-t border-[var(--dp-border)]">
                <div className="flex items-center gap-2.5">
                  <Icon3D icon={BookOpen} tone="gold" size="sm" />
                  <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                    প্রকাশিত বই ({myPublishedBooks.length})
                  </h2>
                </div>
                {myPublishedBooks.length === 0 ? (
                  <div className="surface-3d p-6 rounded-2xl border border-dashed border-[var(--dp-border)] bg-[var(--dp-surface)] text-center text-xs text-[var(--dp-muted)]">
                    আপনার লেখক নামে কোনো বই এখনো মেলেনি। প্রোফাইল ট্যাবে সঠিক লেখক নাম সেট করুন।
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {myPublishedBooks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onOpenBook(b)}
                        className="tile-3d group text-left rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-3.5 space-y-2.5 cursor-pointer hover:border-[var(--dp-accent)]"
                      >
                        <div className="book-3d-wrap px-2 pt-1">
                          <div className="book-3d aspect-[2/3] w-full rounded-lg overflow-hidden bg-[var(--dp-navy)]">
                            <img
                              src={resolveBookCover(b)}
                              alt={b.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>
                        <div className="font-bold text-sm text-[var(--dp-heading)] line-clamp-1">{b.title}</div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[var(--dp-muted)]">
                          <VerifiedAuthor name={b.author} tickSize={12} />
                          <span className="font-bold text-[var(--dp-accent-dark)] tabular-nums shrink-0">
                            {b.price > 0 ? `৳ ${b.price}` : 'ফ্রি'}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {writers.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                    তালিকাভুক্ত লেখকগণ ({writers.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {writers.slice(0, 12).map((w, idx) => (
                      <div
                        key={w.id || idx}
                        className="tile-3d p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center gap-3"
                      >
                        <img
                          src={w.photo_url || '/mamar-boi-logo.jpg'}
                          alt={w.name}
                          className="w-11 h-11 rounded-xl object-cover border border-[var(--dp-accent)]/40 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[var(--dp-heading)]">
                            <VerifiedAuthor name={w.name} tickSize={13} />
                          </div>
                          {(w.intro || w.bio) && (
                            <p className="text-[11px] text-[var(--dp-muted)] line-clamp-1 mt-0.5">{w.intro || w.bio}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {sbFounderPosts.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="font-bold text-sm text-[var(--dp-heading)]">প্রতিষ্ঠাতার পোস্টসমূহ</h3>
                  {sbFounderPosts.map((fp) => (
                    <div
                      key={fp.id}
                      className="surface-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)]"
                    >
                      <div className="font-bold text-sm text-[var(--dp-heading)]">{fp.title}</div>
                      <p className="text-xs text-[var(--dp-muted)] line-clamp-2 mt-1">{fp.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {writerTab === 'submit' && (
            <form
              onSubmit={handleSubmitWriting}
              className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 max-w-3xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Icon3D icon={PenTool} tone="indigo" size="sm" />
                  <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                    {editingSubId ? 'খসড়া / লেখা সম্পাদনা করুন' : 'নতুন লেখা / গল্প / কবিতা / ব্লগ লিখুন'}
                  </h2>
                </div>
                {editingSubId && (
                  <button
                    type="button"
                    onClick={resetSubmissionComposer}
                    className="text-xs font-semibold text-[var(--dp-muted)] hover:text-[var(--dp-heading)] cursor-pointer"
                  >
                    নতুন করে লিখুন
                  </button>
                )}
              </div>

              {!user && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>আপনি গেস্ট মোডে খসড়া সংরক্ষণ করতে পারেন — সরাসরি প্রকাশের জন্য Google লগইন করুন।</span>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    className="px-3 py-1 rounded-lg bg-[var(--dp-navy)] text-[#fbf7ee] font-bold cursor-pointer"
                  >
                    Google লগইন
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['library', 'লাইব্রেরি (গল্প/কবিতা)'],
                    ['magazine', 'ম্যাগাজিনে লেখা'],
                    ['self', 'নিজের লেখা'],
                    ['blog', 'ব্লগ কমিউনিটি'],
                    ['exchange', 'বই বিনিময়'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSubTarget(k)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      subTarget === k
                        ? 'btn-3d-gold text-white'
                        : 'tile-3d bg-[var(--dp-surface-alt)] text-[var(--dp-ink)] border border-[var(--dp-border)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  type="text"
                  placeholder="শিরোনাম *"
                  value={subTitle}
                  onChange={(e) => setSubTitle(e.target.value)}
                  className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
                <select
                  value={subKind}
                  onChange={(e) => {
                    setSubKind(e.target.value);
                    setSubCategory(e.target.value);
                  }}
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                >
                  <option value="গল্প">গল্প</option>
                  <option value="কবিতা">কবিতা</option>
                  <option value="উপন্যাস">উপন্যাস</option>
                  <option value="প্রবন্ধ">প্রবন্ধ</option>
                  <option value="অণুগল্প">অণুগল্প</option>
                  <option value="ধারাবাহিক">ধারাবাহিক</option>
                  <option value="স্মৃতিকথা">স্মৃতিকথা</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="সংক্ষিপ্ত সারসংক্ষেপ / ভূমিকা (ঐচ্ছিক)"
                  value={subExcerpt}
                  onChange={(e) => setSubExcerpt(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
                <input
                  type="url"
                  placeholder="কভার ছবির লিংক (ঐচ্ছিক https://...)"
                  value={subCoverUrl}
                  onChange={(e) => setSubCoverUrl(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
              </div>

              <textarea
                required
                rows={9}
                placeholder="আপনার সম্পূর্ণ লেখা এখানে লিখুন..."
                value={subBody}
                onChange={(e) => setSubBody(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm font-serif-bn leading-relaxed"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-[var(--dp-muted)] tabular-nums">
                  {subBody.trim() ? `${subBody.trim().split(/\s+/).length} শব্দ` : '০ শব্দ'}
                </span>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSaveSubmission('draft')}
                    className="tile-3d inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4 text-[var(--dp-accent)]" />
                    <span>খসড়া সেভ করুন</span>
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-3d inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4 text-[var(--dp-accent)]" />
                    <span>{busy ? 'পাঠানো হচ্ছে...' : 'প্রকাশের জন্য জমা দিন'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {writerTab === 'payouts' && (
            <div className="space-y-5">
              <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 max-w-2xl">
                <div className="flex items-center gap-3">
                  <Icon3D icon={Wallet} tone="emerald" size="sm" />
                  <div>
                    <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                      লেখকের আবেদন ও সম্মানী / পেআউট
                    </h2>
                    <p className="text-xs text-[var(--dp-muted)] mt-0.5">
                      {canAccessWriter
                        ? 'আপনি অনুমোদিত লেখক / অ্যাডমিন হিসেবে নিবন্ধিত।'
                        : 'মামার বই-এ ভেরিফাইড লেখক হিসেবে আবেদন করুন — কোনো আলাদা ইমেইল লগইন প্রয়োজন নেই।'}
                    </p>
                  </div>
                </div>

                {!canAccessWriter && (
                  <form onSubmit={handleApplyWriter} className="space-y-3 pt-2 border-t border-[var(--dp-border)]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="আপনার সাহিত্য ধারা (যেমন: গল্প, কবিতা)"
                        value={appGenres}
                        onChange={(e) => setAppGenres(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                      />
                      <input
                        type="text"
                        placeholder="উল্লেখযোগ্য একটি লেখার শিরোনাম"
                        value={appSampleTitle}
                        onChange={(e) => setAppSampleTitle(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                      />
                    </div>
                    <input
                      type="url"
                      placeholder="ফেসবুক / প্রোফাইল লিংক (ঐচ্ছিক https://...)"
                      value={appContact}
                      onChange={(e) => setAppContact(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    />
                    <textarea
                      required
                      rows={3}
                      placeholder="আপনার সংক্ষিপ্ত লেখক পরিচিতি ও লেখালিখির অভিজ্ঞতা লিখুন *"
                      value={appBio}
                      onChange={(e) => setAppBio(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="btn-3d-gold px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {busy ? 'জমা হচ্ছে...' : 'লেখকের আবেদন জমা দিন'}
                    </button>
                  </form>
                )}
              </div>

              {(fsApps.length > 0 || sbAuthorApps.length > 0) && (
                <div className="space-y-2 max-w-2xl">
                  <h3 className="font-bold text-sm">আপনার আবেদনসমূহ</h3>
                  {fsApps.map((a) => (
                    <div
                      key={a.id}
                      className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex justify-between items-center gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[var(--dp-heading)]">{a.name}</div>
                        <div className="text-[11px] text-[var(--dp-muted)] line-clamp-1">{a.bio}</div>
                      </div>
                      <span className="font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] shrink-0">
                        {AUTHOR_APP_STATUS_LABEL[a.status]}
                      </span>
                    </div>
                  ))}
                  {sbAuthorApps.map((a) => (
                    <div
                      key={a.id}
                      className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex justify-between items-center text-xs"
                    >
                      <span className="font-bold">{a.name}</span>
                      <span className="font-bold text-[var(--dp-muted)]">
                        {a.status === 'approved' ? 'অনুমোদিত' : a.status === 'rejected' ? 'বাতিল' : 'যাচাই চলছে'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {sbPayouts.length === 0 ? (
                <div className="surface-3d p-8 rounded-2xl border border-dashed border-[var(--dp-border)] bg-[var(--dp-surface)] text-center text-sm text-[var(--dp-muted)]">
                  এখনো কোনো পেআউট বা সম্মানী রেকর্ড পাওয়া যায়নি।
                </div>
              ) : (
                <div className="space-y-2">
                  {sbPayouts.map((py) => (
                    <div
                      key={py.id}
                      className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-sm tabular-nums">৳ {py.amount || 0}</div>
                        <div className="text-[11px] text-[var(--dp-muted)]">
                          {py.method || ''} {py.note ? `• ${py.note}` : ''}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[var(--dp-surface-alt)] text-[11px] font-bold">
                        {py.status || 'pending'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {writerTab === 'ads' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Icon3D icon={Megaphone} tone="rose" size="sm" />
                <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                  ঘোষণা ও বিজ্ঞাপন
                </h2>
              </div>
              {(sbRoles.isFounder || sbRoles.isAdmin) && sbSession ? (
                <form
                  onSubmit={handleAddFounderAd}
                  className="surface-3d rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3 max-w-xl"
                >
                  <input
                    required
                    type="text"
                    placeholder="ঘোষণার শিরোনাম"
                    value={adTitle}
                    onChange={(e) => setAdTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <textarea
                    rows={3}
                    placeholder="বিস্তারিত বার্তা"
                    value={adBody}
                    onChange={(e) => setAdBody(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="url"
                    placeholder="লিংক (ঐচ্ছিক https://...)"
                    value={adLink}
                    onChange={(e) => setAdLink(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-3d px-5 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
                  >
                    ঘোষণা যোগ করুন
                  </button>
                </form>
              ) : (
                <div className="surface-3d p-6 rounded-2xl border border-dashed border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs text-[var(--dp-muted)]">
                  নতুন ঘোষণা ও বিজ্ঞাপন যোগ করতে প্রতিষ্ঠাতা/অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।
                </div>
              )}

              {sbFounderAds.map((ad) => (
                <div
                  key={ad.id}
                  className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm text-[var(--dp-heading)]">{ad.title}</div>
                    <p className="text-xs text-[var(--dp-muted)] mt-1">{ad.body}</p>
                  </div>
                  {sbSession && (sbRoles.isFounder || sbRoles.isAdmin) && (
                    <button
                      type="button"
                      onClick={async () => {
                        await sbAuthedDelete('founder_ads', `?id=eq.${encodeURIComponent(ad.id)}`);
                        await loadSbData(sbSession);
                      }}
                      className="p-1.5 text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Writer Draft / Submission Reader Preview Modal */}
          {previewSub && (
            <div
              className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setPreviewSub(null)}
            >
              <div
                className="max-w-2xl w-full max-h-[88vh] overflow-y-auto rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3 border-b border-[var(--dp-border)] pb-3">
                  <div>
                    <div className="text-[11px] font-bold text-[var(--dp-accent-dark)]">
                      {WRITER_SUBMISSION_TARGET_LABEL[previewSub.target]} · {previewSub.kind}
                    </div>
                    <h3 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] mt-1">
                      {previewSub.title}
                    </h3>
                    <div className="text-xs text-[var(--dp-muted)] mt-0.5">
                      লেখক: {previewSub.authorName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewSub(null)}
                    className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {previewSub.coverUrl && /^https?:\/\//i.test(previewSub.coverUrl) && (
                  <img
                    src={previewSub.coverUrl}
                    alt={previewSub.title}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-60 object-cover rounded-2xl border border-[var(--dp-border)]"
                  />
                )}
                <div className="font-serif-bn text-base leading-loose whitespace-pre-line text-[var(--dp-ink)]">
                  {previewSub.body}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
