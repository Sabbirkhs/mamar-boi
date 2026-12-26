import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Heart,
  Layers,
  MessageCircle,
  MessageSquare,
  Minus,
  NotebookPen,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { Book, CommentItem, OrderItem, PdfItem, SiteSettings, Story } from '../types/dhushor';
import { db, User } from '../lib/firebase';
import {
  getReadingDiary,
  parseGoogleDocLinks,
  saveReadingDiary,
  saveReadingProgress,
} from '../lib/defaults';
import { SupabaseBookRaw, SupabaseSiteSettings, SupabaseTestimonial } from '../lib/supabase';
import { resolveBookCover } from '../lib/autoCover';
import { getBookFormatLabel } from '../lib/bookMetadata';
import { Icon3D, VerifiedAuthor } from './Icon3D';
import {
  buildSingleBookWhatsappUrl,
  classifyBookCta,
  computeDiscountPercent,
  findMatchingPdf,
  findRelatedBooks,
  findRelatedStories,
  getBookFormatOptions,
  hasConfirmedEbookAccess,
  resolveBookDownloadUrl,
} from '../lib/ecommerce';
import { getBookSpecificReviews } from '../lib/reviews';
import { recordContentShare, shareContentItem } from '../lib/engagement';
import { EngagementBar } from './EngagementBar';

const WISH_KEY = 'mb_wishlist_ids_v1';

function readWishlist(): string[] {
  try {
    const raw = localStorage.getItem(WISH_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

interface ProductDetailPageProps {
  book: Book;
  rawBook?: SupabaseBookRaw;
  allBooks: Book[];
  pdfs: PdfItem[];
  stories: Story[];
  testimonials: SupabaseTestimonial[];
  settings: SiteSettings;
  sbSettings?: SupabaseSiteSettings;
  user: User | null;
  onBack: () => void;
  onSelectBook: (book: Book) => void;
  onAddToCart: (
    book: Book,
    qty: number,
    openCartDrawer: boolean,
    format?: 'hardcover' | 'ebook',
    downloadUrl?: string
  ) => void;
  onOpenCart: () => void;
  onOpenPdf: (pdf: PdfItem) => void;
  onOpenStory: (story: Story) => void;
  onRequestSignIn: () => void;
}

type DetailTab = 'overview' | 'specs' | 'reader' | 'reviews';
type GalleryMode = '3d' | 'flat' | 'sample';
type ReaderSurface = 'paper' | 'sepia' | 'night';

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  book,
  rawBook,
  allBooks,
  pdfs,
  stories,
  testimonials,
  settings,
  sbSettings,
  user,
  onBack,
  onSelectBook,
  onAddToCart,
  onOpenCart,
  onOpenPdf,
  onOpenStory,
  onRequestSignIn,
}) => {
  const detailsRef = useRef<HTMLDivElement | null>(null);

  const [galleryMode, setGalleryMode] = useState<GalleryMode>('3d');
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [qty, setQty] = useState(1);
  const [zone, setZone] = useState<'dhaka' | 'outside'>('dhaka');
  const [addedBanner, setAddedBanner] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [wishIds, setWishIds] = useState<string[]>(() => readWishlist());

  // Reader studio state
  const [readerFontPx, setReaderFontPx] = useState(17);
  const [readerSurface, setReaderSurface] = useState<ReaderSurface>('sepia');
  const [showDocPreview, setShowDocPreview] = useState(false);
  const [diaryNote, setDiaryNote] = useState('');
  const [diarySaved, setDiarySaved] = useState(false);

  // Firestore Book Reviews & User E-book Ownership Check
  const [reviews, setReviews] = useState<CommentItem[]>([]);
  const [reviewText, setReviewText] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');
  const [userOrders, setUserOrders] = useState<OrderItem[]>([]);

  const matchingPdf = useMemo(() => findMatchingPdf(book, pdfs), [book, pdfs]);
  const relatedStories = useMemo(() => findRelatedStories(book, stories), [book, stories]);
  const relatedBooks = useMemo(() => findRelatedBooks(book, allBooks), [book, allBooks]);
  const formatOptions = useMemo(
    () => getBookFormatOptions(book, rawBook, Boolean(matchingPdf)),
    [book, rawBook, matchingPdf]
  );

  const [selectedFormat, setSelectedFormat] = useState<'hardcover' | 'ebook'>(
    formatOptions[0]?.id || 'hardcover'
  );

  useEffect(() => {
    setGalleryMode('3d');
    setActiveTab('overview');
    setQty(1);
    setAddedBanner(false);
    setShowDocPreview(false);
    setDiarySaved(false);
    setSelectedFormat(formatOptions[0]?.id || 'hardcover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [book.id, formatOptions]);

  useEffect(() => {
    let active = true;
    const loadReviews = async () => {
      try {
        const q = query(
          collection(db, 'comments'),
          where('targetType', '==', 'book'),
          where('targetId', '==', book.id),
          orderBy('createdAt', 'desc'),
          limit(30)
        );
        const snap = await getDocs(q);
        if (active) {
          setReviews(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentItem, 'id'>) })));
        }
      } catch {
        try {
          const q2 = query(
            collection(db, 'comments'),
            where('targetType', '==', 'book'),
            where('targetId', '==', book.id),
            limit(30)
          );
          const snap2 = await getDocs(q2);
          if (active) {
            const list = snap2.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CommentItem, 'id'>),
            }));
            list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            setReviews(list);
          }
        } catch {
          if (active) setReviews([]);
        }
      }
    };
    loadReviews();
    return () => {
      active = false;
    };
  }, [book.id]);

  useEffect(() => {
    let active = true;
    if (!user?.uid) {
      setUserOrders([]);
      return;
    }
    const q = query(collection(db, 'orders'), where('userUid', '==', user.uid), limit(30));
    getDocs(q)
      .then((snap) => {
        if (!active) return;
        setUserOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderItem, 'id'>) })));
      })
      .catch(() => {
        if (active) setUserOrders([]);
      });
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const gdoc = parseGoogleDocLinks(book.googleDocUrl);
  const coverUrl = resolveBookCover(book);
  const discountPct = computeDiscountPercent(book.price, book.originalPrice);

  const dhakaFee = sbSettings?.deliveryDhaka || settings.dhakaDeliveryFee || 70;
  const outsideFee = sbSettings?.deliveryOutside || settings.outsideDhakaDeliveryFee || 90;
  const activeDeliveryFee = zone === 'dhaka' ? dhakaFee : outsideFee;
  const whatsappNumber = sbSettings?.whatsapp || settings.whatsappNumber || '';

  const isWishlisted = wishIds.includes(book.id);

  const matchingTestimonials = useMemo(
    () => getBookSpecificReviews(book, testimonials),
    [book, testimonials]
  );
  const totalReviewsCount = reviews.length + matchingTestimonials.length;

  const toggleWishlist = () => {
    setWishIds((prev) => {
      const next = prev.includes(book.id)
        ? prev.filter((id) => id !== book.id)
        : [book.id, ...prev];
      try {
        localStorage.setItem(WISH_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleCopyShare = async () => {
    const res = await shareContentItem({
      title: book.title,
      author: book.author,
      summary: book.description,
      kindLabel: book.price > 0 ? `৳${book.price}` : 'বিনামূল্যে',
    });
    if (res !== 'failed') {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
      await recordContentShare({
        targetType: 'book',
        targetId: book.id,
        user,
        currentShares: 0,
      });
    }
  };

  const activeFormatObj =
    formatOptions.find((o) => o.id === selectedFormat) || formatOptions[0];
  const isOwnedEbook = useMemo(
    () => hasConfirmedEbookAccess(userOrders, book.id, allBooks, rawBook ? [rawBook] : []),
    [userOrders, book.id, allBooks, rawBook]
  );
  const ctaMode = classifyBookCta({
    book,
    rawBook,
    selectedFormat,
    formatPrice: activeFormatObj?.price ?? book.price,
    isOwnedEbook,
  });
  const directDownloadUrl = resolveBookDownloadUrl(book, matchingPdf);

  const handleDownloadBook = () => {
    if (directDownloadUrl) {
      const target = directDownloadUrl.startsWith('/')
        ? directDownloadUrl
        : `/api/pdf-proxy?url=${encodeURIComponent(directDownloadUrl)}`;
      const a = document.createElement('a');
      a.href = target;
      a.download = `${book.title}.pdf`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    if (matchingPdf) {
      onOpenPdf(matchingPdf);
      return;
    }
    const fallbackText = `${book.title}\nলেখক: ${book.author}\n\n${book.description || 'মামার বই ডিজিটাল প্রকাশনা।'}`;
    const blob = new Blob([fallbackText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${book.title}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAdd = (openCartDrawer: boolean, fmt: 'hardcover' | 'ebook' = selectedFormat) => {
    onAddToCart(
      book,
      fmt === 'ebook' ? 1 : qty,
      openCartDrawer,
      fmt,
      fmt === 'ebook' ? directDownloadUrl || undefined : undefined
    );
    if (!openCartDrawer) {
      setAddedBanner(true);
      window.setTimeout(() => setAddedBanner(false), 3800);
    }
  };

  const openSampleReaderTab = () => {
    setActiveTab('reader');
    saveReadingProgress({
      id: book.id,
      type: 'story',
      title: book.title,
      progressLabel: 'বই প্রিভিউ ও পাঠ স্টুডিও',
      updatedAt: Date.now(),
    });
    window.setTimeout(() => {
      detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSaveBookNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = diaryNote.trim();
    if (!trimmed) return;
    const current = getReadingDiary();
    const next = [
      {
        id: `book_${book.id}_${Date.now()}`,
        title: `${book.title} (${book.author})`,
        note: trimmed,
        refId: book.id,
        refType: 'book',
        updatedAt: Date.now(),
      },
      ...current,
    ].slice(0, 60);
    saveReadingDiary(next);
    setDiaryNote('');
    setDiarySaved(true);
    window.setTimeout(() => setDiarySaved(false), 2600);
  };

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequestSignIn();
      return;
    }
    if (!reviewText.trim()) return;
    setReviewBusy(true);
    setReviewNotice('');
    try {
      const displayName = user.displayName || user.email?.split('@')[0] || 'পাঠক';
      const firestorePayload = {
        targetType: 'book' as const,
        targetId: book.id,
        authorUid: user.uid,
        authorName: displayName,
        authorPhoto: user.photoURL || '',
        text: reviewText.trim(),
        createdAt: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, 'comments'), firestorePayload);
      const localItem: CommentItem = {
        id: ref.id,
        targetType: 'book',
        targetId: book.id,
        userUid: user.uid,
        userName: displayName,
        userPhoto: user.photoURL || '',
        text: reviewText.trim(),
        createdAt: Date.now(),
      };
      setReviews((prev) => [localItem, ...prev]);
      setReviewText('');
      setReviewNotice('আপনার রিভিউ সফলভাবে প্রকাশ হয়েছে!');
    } catch {
      setReviewNotice('এই মুহূর্তে রিভিউ সেভ করা যায়নি। পরে আবার চেষ্টা করুন।');
    } finally {
      setReviewBusy(false);
    }
  };

  const readerBoxClass =
    readerSurface === 'night'
      ? 'bg-[#111827] text-[#e5e7eb] border-[#293548]'
      : readerSurface === 'sepia'
      ? 'bg-[#f7efe1] text-[#2a1f14] border-[#decfae]'
      : 'bg-white text-[#1b2238] border-[#e2e8f0]';

  const sampleCopyText =
    book.description?.trim() ||
    relatedStories[0]?.excerpt ||
    relatedStories[0]?.content?.slice(0, 900) ||
    `«${book.title}» — লেখক ${book.author}-এর একটি মননশীল প্রকাশনা। সম্পূর্ণ বইটি হাতে পেতে উপরের অর্ডার বাটন থেকে সহজে অর্ডার করুন অথবা ইন-অ্যাপ পিডিএফ / পাঠ স্টুডিও ব্যবহার করুন।`;

  return (
    <div className="space-y-10 pb-20 lg:pb-6">
      {/* Top Breadcrumb & Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--dp-border)]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="tile-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-bold text-[var(--dp-heading)] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
            <span>ফিরে যান</span>
          </button>

          <nav
            aria-label="Breadcrumb"
            className="hidden sm:flex items-center gap-2 text-xs text-[var(--dp-muted)] truncate"
          >
            <button
              type="button"
              onClick={onBack}
              className="hover:text-[var(--dp-heading)] cursor-pointer"
            >
              দোকান ও বইঘর
            </button>
            <span aria-hidden="true">/</span>
            <span className="truncate">{book.category || 'বই'}</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[var(--dp-heading)] truncate max-w-[240px]">
              {book.title}
            </span>
          </nav>
        </div>

        <button
          type="button"
          onClick={onOpenCart}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-semibold text-[var(--dp-heading)] hover:border-[var(--dp-accent)] cursor-pointer shrink-0"
        >
          <ShoppingCart className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
          <span>চেকআউট দেখুন</span>
        </button>
      </div>

      {/* Primary International E-Commerce 2-Column Product Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* LEFT COLUMN: Sticky 3D Cover Gallery & Quick View Modes */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-gradient-to-b from-[var(--dp-surface-alt)]/75 via-[var(--dp-surface)] to-[var(--dp-surface-alt)]/55 p-6 sm:p-8 flex flex-col items-center justify-center min-h-[380px] sm:min-h-[440px]">
            {galleryMode === '3d' && (
              <div className="book-3d-wrap py-3">
                <div className="book-3d w-48 sm:w-60 aspect-[2/3] rounded-r-xl overflow-hidden bg-[var(--dp-navy)] border border-black/25">
                  <img
                    src={coverUrl}
                    alt={book.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}

            {galleryMode === 'flat' && (
              <div className="w-56 sm:w-64 aspect-[2/3] rounded-2xl overflow-hidden border border-[var(--dp-border)] shadow-2xl bg-[var(--dp-navy)]">
                <img
                  src={coverUrl}
                  alt={book.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {galleryMode === 'sample' && (
              <div className="w-full max-w-sm rounded-2xl border border-[#decfae] bg-[#fbf6ea] text-[#1f2433] p-6 shadow-xl space-y-3 text-left">
                <div className="text-[11px] font-semibold text-[#8f6a22] uppercase tracking-wider">
                  বইয়ের প্রথম ঝলক
                </div>
                <div className="font-serif-bn font-bold text-lg text-[#101a36]">
                  {book.title}
                </div>
                <p className="font-serif-bn text-sm leading-relaxed line-clamp-7 text-[#2d3448]">
                  {sampleCopyText}
                </p>
                <button
                  type="button"
                  onClick={openSampleReaderTab}
                  className="text-xs font-bold text-[#8f6a22] hover:underline cursor-pointer"
                >
                  সম্পূর্ণ প্রিভিউ পড়ুন →
                </button>
              </div>
            )}

            <div className="studio-pedestal h-6 w-3/4 mx-auto mt-4 rounded-full" />
          </div>

          {/* Gallery Angle Switcher Thumbnails */}
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                ['3d', '৩ডি প্রচ্ছদ'],
                ['flat', 'সম্মুখ প্রচ্ছদ'],
                ['sample', 'পাতা প্রিভিউ'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setGalleryMode(m)}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                  galleryMode === m
                    ? 'bg-[var(--dp-navy)] text-[#fbf7ee] border-[var(--dp-navy)] shadow-sm'
                    : 'bg-[var(--dp-surface)] border-[var(--dp-border)] text-[var(--dp-heading)] hover:border-[var(--dp-accent)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Contiguous Purchase & Reading Action Module */}
        <div className="lg:col-span-7 space-y-6">
          {/* Unboxed Metadata Line (Zero Pill Spam) */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
            <span>{book.category || 'সাহিত্য প্রকাশনা'}</span>
            <span aria-hidden="true">·</span>
            <span className={ctaMode !== 'hardcover' || book.stock ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}>
              {ctaMode === 'free'
                ? 'ফ্রি ডিজিটাল বই (তাৎক্ষণিক পাঠ ও ডাউনলোড)'
                : ctaMode === 'owned'
                ? 'আনলক করা আছে (ডাউনলোড প্রস্তুত)'
                : ctaMode === 'paid_ebook'
                ? 'ডিজিটাল ই-বুক (কনফার্ম হলেই ডাউনলোড)'
                : book.stock
                ? 'স্টকে আছে (ক্যাশ অন ডেলিভারি)'
                : 'বর্তমানে স্টক শেষ'}
            </span>
            {book.pages ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--dp-muted)] tabular-nums">{book.pages} পৃষ্ঠা</span>
              </>
            ) : null}
          </div>

          {/* Title, Author & Rating */}
          <div className="space-y-2.5">
            <h1
              className="font-serif-bn text-3xl sm:text-4xl font-bold leading-tight text-[var(--dp-heading)]"
              style={{ textWrap: 'balance' }}
            >
              {book.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--dp-muted)]">
              <div className="inline-flex items-center gap-1.5">
                <span>লেখক:</span>
                <span className="font-bold text-[var(--dp-heading)]">
                  <VerifiedAuthor name={book.author} tickSize={15} />
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('reviews');
                  detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--dp-heading)] hover:text-[var(--dp-accent-dark)] cursor-pointer"
              >
                <span className="inline-flex items-center text-[var(--dp-accent)]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </span>
                <span className="tabular-nums">
                  ({totalReviewsCount > 0 ? `${totalReviewsCount}টি মতামত` : 'প্রথম রিভিউ দিন'})
                </span>
              </button>
            </div>
            {book.enTitle && (
              <p className="text-sm text-[var(--dp-muted)] -mt-1">{book.enTitle}</p>
            )}
            {book.summary && (
              <p className="text-sm text-[var(--dp-ink)] leading-relaxed">{book.summary}</p>
            )}
            {((book.targetReaders && book.targetReaders.length > 0) ||
              (book.highlights && book.highlights.length > 0)) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {book.targetReaders?.map((reader) => (
                  <span
                    key={`rd-${reader}`}
                    className="px-2.5 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold"
                  >
                    পাঠক: {reader}
                  </span>
                ))}
                {book.highlights?.map((hl) => (
                  <span
                    key={`hl-${hl}`}
                    className="px-2.5 py-0.5 rounded-full bg-[var(--dp-accent)]/12 border border-[var(--dp-accent)]/30 text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] text-[11px] font-bold"
                  >
                    ✓ {hl}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Pricing Block */}
          <div className="p-5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] surface-3d space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
                <span className="font-serif-bn text-3xl sm:text-4xl font-bold text-[var(--dp-heading)]">
                  {book.price > 0 ? `৳ ${book.price}` : 'বিনামূল্যে'}
                </span>
                {book.originalPrice && book.originalPrice > book.price && (
                  <span className="text-base line-through text-[var(--dp-muted)]">
                    ৳ {book.originalPrice}
                  </span>
                )}
                {discountPct > 0 && (
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    সাশ্রয় {discountPct}%
                  </span>
                )}
              </div>

              <span className="text-xs font-semibold text-[var(--dp-muted)]">
                প্রকাশক: মামার বই
              </span>
            </div>

            {/* Format / Edition Selector */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--dp-heading)]">সংস্করণ নির্বাচন করুন</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {formatOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedFormat(opt.id)}
                    className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                      selectedFormat === opt.id
                        ? 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)]/70 shadow-xs'
                        : 'border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--dp-heading)]">
                      <span>{opt.label}</span>
                      <span className="tabular-nums text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                        {opt.price > 0 ? `৳ ${opt.price}` : 'ফ্রি'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--dp-muted)] mt-0.5">{opt.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity & Primary E-Commerce / E-book / Free CTAs */}
            {ctaMode === 'hardcover' ? (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  {/* Quantity Stepper */}
                  <div className="inline-flex items-center rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] h-11">
                    <button
                      type="button"
                      aria-label="পরিমাণ কমান"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="w-10 h-full flex items-center justify-center hover:bg-[var(--dp-surface-alt)] rounded-l-xl cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-10 text-center text-sm font-bold tabular-nums">{qty}</span>
                    <button
                      type="button"
                      aria-label="পরিমাণ বাড়ান"
                      onClick={() => setQty((q) => Math.min(25, q + 1))}
                      className="w-10 h-full flex items-center justify-center hover:bg-[var(--dp-surface-alt)] rounded-r-xl cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Primary Hardcover Order CTA (Cash on Delivery) */}
                  <button
                    type="button"
                    disabled={!book.stock}
                    onClick={() => handleAdd(true, 'hardcover')}
                    className="btn-3d-gold flex-1 min-w-[170px] h-11 px-5 rounded-xl text-white font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>{book.stock ? 'এখনই অর্ডার করুন' : 'স্টক শেষ'}</span>
                  </button>

                  {/* Secondary Add to Cart CTA */}
                  <button
                    type="button"
                    disabled={!book.stock}
                    onClick={() => handleAdd(false, 'hardcover')}
                    className="btn-3d h-11 px-5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                    <span>ঝুড়িতে যোগ</span>
                  </button>
                </div>

                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  ক্যাশ অন ডেলিভারি সুবিধা · বই হাতে পেয়ে মূল্য পরিশোধ করুন
                </p>

                {addedBanner && (
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      «{book.title}» ({qty} কপি) বইয়ের ঝুড়িতে যুক্ত হয়েছে!
                    </span>
                    <button
                      type="button"
                      onClick={onOpenCart}
                      className="font-bold underline cursor-pointer"
                    >
                      চেকআউট খুলুন →
                    </button>
                  </div>
                )}

                {whatsappNumber && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setZone('dhaka')}
                        className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                          zone === 'dhaka'
                            ? 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)]'
                            : 'border-[var(--dp-border)] text-[var(--dp-muted)]'
                        }`}
                      >
                        ঢাকা (৳{dhakaFee})
                      </button>
                      <button
                        type="button"
                        onClick={() => setZone('outside')}
                        className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                          zone === 'outside'
                            ? 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)]'
                            : 'border-[var(--dp-border)] text-[var(--dp-muted)]'
                        }`}
                      >
                        ঢাকার বাইরে (৳{outsideFee})
                      </button>
                    </div>

                    <a
                      href={buildSingleBookWhatsappUrl({
                        whatsapp: whatsappNumber,
                        bookTitle: book.title,
                        unitPrice: book.price,
                        qty,
                        deliveryFee: activeDeliveryFee,
                        zone,
                        format: 'hardcover',
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp-এ দ্রুত অর্ডার</span>
                    </a>
                  </div>
                )}
              </div>
            ) : ctaMode === 'paid_ebook' ? (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleAdd(true, 'ebook')}
                    className="btn-3d-gold flex-1 min-w-[180px] h-11 px-5 rounded-xl text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>ই-বুকটি কিনুন (৳ {book.price})</span>
                  </button>
                  <button
                    type="button"
                    onClick={openSampleReaderTab}
                    className="btn-3d h-11 px-5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-[var(--dp-accent)]" />
                    <span>অনলাইনে প্রিভিউ পড়ুন</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--dp-muted)]">
                  <span>অ্যাডমিন কনফার্ম করলেই আপনার প্রোফাইলের «আমার ডাউনলোড»-এ ডাউনলোড চালু হবে।</span>
                  {whatsappNumber && (
                    <a
                      href={buildSingleBookWhatsappUrl({
                        whatsapp: whatsappNumber,
                        bookTitle: book.title,
                        unitPrice: book.price,
                        qty: 1,
                        deliveryFee: 0,
                        zone,
                        format: 'ebook',
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp-এ কিনুন</span>
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                {ctaMode === 'owned' && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>আপনার অর্ডার কনফার্ম হয়েছে — এখনই ডাউনলোড বা অনলাইনে পড়ুন!</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadBook}
                    className="btn-3d-gold flex-1 min-w-[160px] h-11 px-5 rounded-xl text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>ডাউনলোড করুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => (matchingPdf ? onOpenPdf(matchingPdf) : openSampleReaderTab())}
                    className="btn-3d flex-1 min-w-[160px] h-11 px-5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-[var(--dp-accent)]" />
                    <span>অনলাইনে পড়ুন</span>
                  </button>
                </div>
              </div>
            )}

            {/* Utility Actions: Wishlist, Share, Reading Diary */}
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--dp-border)]">
              <button
                type="button"
                onClick={toggleWishlist}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                  isWishlisted
                    ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : 'border-[var(--dp-border)] hover:border-[var(--dp-accent)] text-[var(--dp-heading)]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
                <span>{isWishlisted ? 'পছন্দের তালিকায় আছে' : 'পছন্দের তালিকায় রাখুন'}</span>
              </button>

              <button
                type="button"
                onClick={openSampleReaderTab}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] hover:border-[var(--dp-accent)] text-xs font-semibold text-[var(--dp-heading)] cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                <span>একটু পড়ে দেখুন</span>
              </button>

              {matchingPdf && (
                <button
                  type="button"
                  onClick={() => onOpenPdf(matchingPdf)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] hover:border-[var(--dp-accent)] text-xs font-semibold text-[var(--dp-heading)] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-teal-600" />
                  <span>পিডিএফ রিডার</span>
                </button>
              )}

              {gdoc.previewUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDocPreview(true);
                    openSampleReaderTab();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] hover:border-[var(--dp-accent)] text-xs font-semibold text-[var(--dp-heading)] cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                  <span>Google Doc পড়ুন</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyShare}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] hover:border-[var(--dp-accent)] text-xs font-semibold text-[var(--dp-heading)] cursor-pointer ml-auto"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>লিংক কপি হয়েছে</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>শেয়ার</span>
                  </>
                )}
              </button>
            </div>

            {/* Universal Like / Comment / Share Bar */}
            <EngagementBar
              targetType="book"
              targetId={book.id}
              title={book.title}
              author={book.author}
              summary={book.description}
              kindLabel={book.category || 'বই'}
              firestoreCollection="books"
              user={user}
              onRequestSignIn={onRequestSignIn}
              variant="full"
            />
          </div>

          {/* Delivery, Payment & Trust Guarantees (International PDP style, zero pill clutter) */}
          <div className="divide-y divide-[var(--dp-border)] rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] px-5">
            {selectedFormat === 'hardcover' ? (
              <>
                <div className="py-3.5 flex items-start gap-3">
                  <Truck className="w-4 h-4 text-[var(--dp-accent)] shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed">
                    <span className="font-bold text-[var(--dp-heading)]">দ্রুত হোম ডেলিভারি:</span>{' '}
                    <span className="text-[var(--dp-muted)]">
                      ঢাকার ভেতরে ৳{dhakaFee} (১–২ কার্যদিবস) · সারাদেশে ৳{outsideFee} (২–৪ কার্যদিবস)
                    </span>
                  </div>
                </div>

                <div className="py-3.5 flex items-start gap-3">
                  <Wallet className="w-4 h-4 text-[var(--dp-accent)] shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed">
                    <span className="font-bold text-[var(--dp-heading)]">নিরাপদ পেমেন্ট ব্যবস্থা:</span>{' '}
                    <span className="text-[var(--dp-muted)]">
                      ক্যাশ অন ডেলিভারি, বিকাশ{sbSettings?.bkash ? ` (${sbSettings.bkash})` : ''}, নগদ
                      {sbSettings?.nagad ? ` (${sbSettings.nagad})` : ''} ও রকেট
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-3.5 flex items-start gap-3">
                <BookOpen className="w-4 h-4 text-[var(--dp-accent)] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <span className="font-bold text-[var(--dp-heading)]">তাৎক্ষণিক ডিজিটাল পাঠ:</span>{' '}
                  <span className="text-[var(--dp-muted)]">
                    অ্যাপের ভেতরে আরামদায়ক কাগজ/সেপিয়া/রাতের থিম, ফন্ট নিয়ন্ত্রণ ও ডায়েরি বুকমার্ক সুবিধা
                  </span>
                </div>
              </div>
            )}

            <div className="py-3.5 flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[var(--dp-accent)] shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <span className="font-bold text-[var(--dp-heading)]">অরিজিনাল প্রিন্ট ও রিডিং গ্যারান্টি:</span>{' '}
                <span className="text-[var(--dp-muted)]">
                  মামার বই থেকে যাচাইকৃত মানসম্মত প্রিন্ট, সরাসরি ডিজিটাল প্রিভিউ ও বুকমার্ক সুবিধা
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Section: Description, Specifications, Reading Studio, Customer Reviews */}
      <section ref={detailsRef} className="space-y-6 pt-4">
        <div
          role="tablist"
          aria-label="বইয়ের বিস্তারিত বিভাগ"
          className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[var(--dp-border)]"
        >
          {(
            [
              ['overview', 'বইয়ের পরিচিতি ও বিবরণ', Sparkles],
              ['specs', 'প্রকাশনা তথ্য ও স্পেসিফিকেশন', Layers],
              ['reader', 'পড়ার স্টুডিও ও নোট', BookOpen],
              ['reviews', `পাঠকের রিভিউ (${totalReviewsCount})`, MessageSquare],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              role="tab"
              aria-selected={activeTab === id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'border-[var(--dp-accent)] text-[var(--dp-heading)] bg-[var(--dp-surface)]'
                  : 'border-transparent text-[var(--dp-muted)] hover:text-[var(--dp-heading)]'
              }`}
            >
              <Icon className="w-4 h-4 text-[var(--dp-accent)]" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: OVERVIEW / DESCRIPTION */}
        {activeTab === 'overview' && (
          <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 sm:p-8 space-y-6">
            <div className="space-y-3 max-w-3xl">
              <h2 className="font-serif-bn text-xl sm:text-2xl font-bold text-[var(--dp-heading)]">
                বইটি সম্পর্কে
              </h2>
              <p className="font-serif-bn text-base leading-[1.85] text-[var(--dp-ink)] whitespace-pre-line">
                {book.description?.trim() ||
                  `«${book.title}» লেখক ${book.author}-এর একটি উল্লেখযোগ্য বই। বিষয়বস্তু, ভাষা ও প্রকাশনার মানে বইটি পাঠকদের ভাবনায় নতুন মাত্রা যোগ করবে।`}
              </p>
            </div>

            {relatedStories.length > 0 && (
              <div className="pt-5 border-t border-[var(--dp-border)] space-y-3">
                <h3 className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                  এই বই / লেখকের অনলাইন পাঠযোগ্য অংশসমূহ
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {relatedStories.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onOpenStory(st)}
                      className="tile-3d text-left p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] cursor-pointer space-y-1"
                    >
                      <div className="text-[11px] font-semibold text-[var(--dp-accent-dark)]">
                        {st.category}
                      </div>
                      <div className="font-serif-bn font-bold text-sm text-[var(--dp-heading)]">
                        {st.title}
                      </div>
                      <p className="text-xs text-[var(--dp-muted)] line-clamp-2">{st.excerpt}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SPECIFICATIONS TABLE */}
        {activeTab === 'specs' && (
          <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 sm:p-8">
            <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)] mb-4">
              প্রকাশনা ও বইয়ের তথ্য
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-x-8 text-sm">
              {[
                ['বইয়ের শিরোনাম', book.title],
                ...(book.enTitle ? [['ইংরেজি শিরোনাম', book.enTitle]] : []),
                ['লেখক', book.author || 'শাহ সাব্বির'],
                ...(book.editorOrTranslator
                  ? [['অনুবাদক / সম্পাদক', book.editorOrTranslator]]
                  : []),
                ['বিভাগ / ক্যাটাগরি', book.category || 'সাহিত্য'],
                ...(book.subcategory ? [['উপ-বিভাগ', book.subcategory]] : []),
                ...(book.series ? [['সিরিজ', book.series]] : []),
                [
                  'সংস্করণ / ফরম্যাট',
                  getBookFormatLabel(book.bookType) ||
                    (rawBook?.type === 'pdf'
                      ? 'ডিজিটাল ই-বুক / PDF'
                      : 'প্রিমিয়াম প্রিন্ট সংস্করণ'),
                ],
                ...(book.targetReaders && book.targetReaders.length > 0
                  ? [['কোন পাঠকদের জন্য', book.targetReaders.join(', ')]]
                  : []),
                ...(book.ageGroup ? [['বয়সসীমা', book.ageGroup]] : []),
                ...(book.binding ? [['বাঁধাই', book.binding]] : []),
                ['পৃষ্ঠা সংখ্যা', book.pages ? `${book.pages} পৃষ্ঠা` : 'স্ট্যান্ডার্ড সংস্করণ'],
                ...(book.edition ? [['সংস্করণ', book.edition]] : []),
                ...(book.publishYear ? [['প্রকাশসাল', book.publishYear]] : []),
                ...(book.isbn ? [['ISBN', book.isbn]] : []),
                ['ভাষা', book.language || 'বাংলা'],
                ['প্রকাশনা ও পরিবেশক', book.publisher || 'মামার বই (MAMAR BOI)'],
                ['স্টক অবস্থা', book.stock ? 'পাওয়া যাচ্ছে' : 'স্টক শেষ'],
                ['মূল্য', book.price > 0 ? `৳ ${book.price}` : 'বিনামূল্যে'],
                ['ডেলিভারি সময়', 'ঢাকায় ১–২ দিন, সারাদেশে ২–৪ দিন'],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="py-3 border-b border-[var(--dp-border)] flex items-center justify-between gap-4"
                >
                  <dt className="text-[var(--dp-muted)]">{k}</dt>
                  <dd className="font-semibold text-[var(--dp-heading)] text-right tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {/* TAB 3: READING STUDIO & BOOKMARK DIARY */}
        {activeTab === 'reader' && (
          <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Icon3D icon={BookOpen} tone="gold" size="sm" />
                <div>
                  <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                    ইন-অ্যাপ রিডার ও পড়ার সুবিধা
                  </h2>
                  <p className="text-xs text-[var(--dp-muted)]">
                    আরামদায়ক ফন্ট সাইজ, কাগজ/রাতের থিম এবং ব্যক্তিগত পড়ার নোট সংরক্ষণ করুন
                  </p>
                </div>
              </div>

              {/* Typography & Surface Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] p-0.5">
                  <button
                    type="button"
                    aria-label="ফন্ট ছোট করুন"
                    onClick={() => setReaderFontPx((s) => Math.max(14, s - 2))}
                    className="px-2.5 py-1.5 text-xs font-bold cursor-pointer hover:bg-[var(--dp-surface-alt)] rounded-lg"
                  >
                    A-
                  </button>
                  <span className="px-2 text-[11px] font-semibold tabular-nums">{readerFontPx}px</span>
                  <button
                    type="button"
                    aria-label="ফন্ট বড় করুন"
                    onClick={() => setReaderFontPx((s) => Math.min(26, s + 2))}
                    className="px-2.5 py-1.5 text-xs font-bold cursor-pointer hover:bg-[var(--dp-surface-alt)] rounded-lg"
                  >
                    A+
                  </button>
                </div>

                {(
                  [
                    ['paper', 'সাদা কাগজ'],
                    ['sepia', 'সেপিয়া'],
                    ['night', 'রাতের পাঠ'],
                  ] as const
                ).map(([sf, lbl]) => (
                  <button
                    key={sf}
                    type="button"
                    onClick={() => setReaderSurface(sf)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      readerSurface === sf
                        ? 'bg-[var(--dp-navy)] text-[#fbf7ee] border-[var(--dp-navy)]'
                        : 'bg-[var(--dp-bg)] border-[var(--dp-border)] text-[var(--dp-heading)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* External / PDF Reader Launch Buttons */}
            {(matchingPdf || gdoc.previewUrl) && (
              <div className="flex flex-wrap items-center gap-3">
                {matchingPdf && (
                  <button
                    type="button"
                    onClick={() => onOpenPdf(matchingPdf)}
                    className="btn-3d-gold inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    <span>সম্পূর্ণ PDF রিডার খুলুন</span>
                  </button>
                )}
                {gdoc.previewUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowDocPreview((v) => !v)}
                      className="btn-3d inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-[var(--dp-accent)]" />
                      <span>{showDocPreview ? 'Google Doc প্রিভিউ লুকান' : 'এখানেই Google Doc প্রিভিউ পড়ুন'}</span>
                    </button>
                    <a
                      href={gdoc.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] text-xs font-semibold hover:border-[var(--dp-accent)]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>নতুন ট্যাবে খুলুন</span>
                    </a>
                  </>
                )}
              </div>
            )}

            {showDocPreview && gdoc.previewUrl && (
              <div className="rounded-2xl overflow-hidden border border-[var(--dp-border)] h-[460px]">
                <iframe
                  title={`${book.title} প্রিভিউ`}
                  src={gdoc.previewUrl}
                  className="w-full h-full border-0"
                />
              </div>
            )}

            {/* Comfortable Editorial Reading Canvas */}
            <article
              className={`rounded-2xl border p-6 sm:p-8 space-y-4 transition-colors ${readerBoxClass}`}
            >
              <div className="text-xs font-semibold opacity-75">
                {book.title} — {book.author}
              </div>
              <div
                className="font-serif-bn leading-[1.9] whitespace-pre-line max-w-3xl"
                style={{ fontSize: `${readerFontPx}px` }}
              >
                {sampleCopyText}
              </div>
            </article>

            {/* Quick Reading Note / Bookmark into Local Diary */}
            <form
              onSubmit={handleSaveBookNote}
              className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] p-5 space-y-3"
            >
              <div className="flex items-center gap-2 font-bold text-sm text-[var(--dp-heading)]">
                <NotebookPen className="w-4 h-4 text-[var(--dp-accent)]" />
                <span>আমার পড়ার ডায়েরিতে নোট সংরক্ষণ করুন</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={diaryNote}
                  onChange={(e) => setDiaryNote(e.target.value)}
                  placeholder="বইটি থেকে পছন্দের কোনো লাইন বা পড়ার পৃষ্ঠা লিখে রাখুন..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm"
                />
                <button
                  type="submit"
                  className="btn-3d inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Bookmark className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                  <span>নোট সেভ করুন</span>
                </button>
              </div>
              {diarySaved && (
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  ডায়েরিতে সংরক্ষিত হয়েছে! উপরের মেনু থেকে «পড়ার ডায়েরি» খুললে যেকোনো সময় দেখতে পাবেন।
                </div>
              )}
            </form>
          </div>
        )}

        {/* TAB 4: READER REVIEWS & COMMENTS */}
        {activeTab === 'reviews' && (
          <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 sm:p-8 space-y-6">
            <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
              পাঠকের রিভিউ ও মতামত ({totalReviewsCount})
            </h2>

            <form onSubmit={handlePostReview} className="space-y-3 max-w-2xl">
              <textarea
                rows={3}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder={
                  user
                    ? `«${book.title}» বইটি সম্পর্কে আপনার মতামত লিখুন...`
                    : 'রিভিউ লিখতে Google দিয়ে লগইন করুন...'
                }
                className="w-full px-4 py-3 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={reviewBusy}
                  className="btn-3d-gold px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {user ? (reviewBusy ? 'প্রকাশ হচ্ছে...' : 'রিভিউ প্রকাশ করুন') : 'Google লগইন করে রিভিউ দিন'}
                </button>
                {reviewNotice && (
                  <span className="text-xs font-semibold text-[var(--dp-accent-dark)]">
                    {reviewNotice}
                  </span>
                )}
              </div>
            </form>

            {totalReviewsCount === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
                এই বইয়ের জন্য এখনো কোনো রিভিউ জমা হয়নি। প্রথম রিভিউটি আপনিই দিন!
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map((rv) => {
                  const rec = rv as unknown as {
                    authorName?: string;
                    userName?: string;
                    createdAt?: number | { toMillis?: () => number };
                  };
                  const reviewerName = rec.authorName || rec.userName || 'পাঠক';
                  const ts =
                    typeof rec.createdAt === 'number'
                      ? rec.createdAt
                      : rec.createdAt && typeof rec.createdAt.toMillis === 'function'
                      ? rec.createdAt.toMillis()
                      : Date.now();
                  return (
                    <article
                      key={rv.id}
                      className="p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--dp-heading)]">{reviewerName}</span>
                        <span className="text-[var(--dp-muted)]">
                          {new Date(ts).toLocaleDateString('bn-BD')}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--dp-ink)] leading-relaxed">{rv.text}</p>
                    </article>
                  );
                })}
                {matchingTestimonials.map((tm) => (
                  <article
                    key={tm.id}
                    className="p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-bold text-[var(--dp-heading)]">{tm.name}</span>
                        {tm.role && (
                          <span className="text-[11px] text-[var(--dp-muted)] ml-2">· {tm.role}</span>
                        )}
                      </div>
                      <span className="inline-flex text-[var(--dp-accent)] shrink-0">
                        {Array.from({ length: Math.min(5, Math.max(1, tm.rating || 5)) }).map(
                          (_, i) => (
                            <Star key={i} className="w-3 h-3 fill-current" />
                          )
                        )}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--dp-ink)] leading-relaxed font-serif-bn">
                      “{tm.quote}”
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Related Books Section */}
      {relatedBooks.length > 0 && (
        <section className="space-y-5 pt-4 border-t border-[var(--dp-border)]">
          <div className="flex items-end justify-between">
            <div>
              <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                RELATED BOOKS
              </span>
              <h2 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] mt-0.5">
                আরও দেখুন এই ধরনের বই
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
            {relatedBooks.map((rb) => (
              <button
                key={rb.id}
                type="button"
                onClick={() => onSelectBook(rb)}
                className="tile-3d group text-left rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-4 space-y-3 cursor-pointer hover:border-[var(--dp-accent)]"
              >
                <div className="book-3d-wrap flex justify-center pt-1">
                  <div className="book-3d w-28 sm:w-32 aspect-[2/3] rounded-r-lg overflow-hidden bg-[var(--dp-navy)] border border-black/20">
                    <img
                      src={resolveBookCover(rb)}
                      alt={rb.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="space-y-1 pt-1">
                  <div className="font-serif-bn font-bold text-sm text-[var(--dp-heading)] line-clamp-1">
                    {rb.title}
                  </div>
                  <div className="text-[11px] text-[var(--dp-muted)]">
                    <VerifiedAuthor name={rb.author} tickSize={12} />
                  </div>
                  <div className="text-sm font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] tabular-nums">
                    {rb.price > 0 ? `৳ ${rb.price}` : 'বিনামূল্যে'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Mobile Compact Sticky Purchase / Reading Bar (<= 64px height, respects 15% mobile cap) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--dp-border)] bg-[var(--dp-surface)]/95 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xl">
        <div className="min-w-0">
          <div className="text-[11px] text-[var(--dp-muted)] truncate">{book.title}</div>
          <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)] tabular-nums leading-tight">
            {ctaMode === 'hardcover'
              ? `৳ ${book.price * qty}${qty > 1 ? ` (${qty}টি)` : ''}`
              : ctaMode === 'paid_ebook'
              ? `ই-বুক · ৳ ${book.price}`
              : ctaMode === 'owned'
              ? 'আনলকড ই-বুক'
              : 'ফ্রি · ডাউনলোড ও পাঠ'}
          </div>
        </div>
        {ctaMode === 'hardcover' ? (
          <button
            type="button"
            disabled={!book.stock}
            onClick={() => handleAdd(true, 'hardcover')}
            className="btn-3d-gold px-5 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{book.stock ? 'এখনই অর্ডার করুন' : 'স্টক শেষ'}</span>
          </button>
        ) : ctaMode === 'paid_ebook' ? (
          <button
            type="button"
            onClick={() => handleAdd(true, 'ebook')}
            className="btn-3d-gold px-5 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>ই-বুকটি কিনুন</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadBook}
              className="btn-3d-gold px-3.5 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ডাউনলোড</span>
            </button>
            <button
              type="button"
              onClick={() => (matchingPdf ? onOpenPdf(matchingPdf) : openSampleReaderTab())}
              className="btn-3d px-3.5 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
              <span>পড়ুন</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
