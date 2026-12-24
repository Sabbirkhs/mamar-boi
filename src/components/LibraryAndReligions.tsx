import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Bookmark,
  Download,
  Share2,
  X,
  MessageSquare,
  Type,
  FileText,
  ExternalLink,
  Image as ImageIcon,
  CheckCircle2,
  Send,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Layers,
  Headphones,
  Award,
  Landmark,
  Flame,
  Newspaper,
  Globe,
  MessageSquareQuote,
  Film,
  Sparkles,
  BookMarked,
  Library,
  Compass,
} from 'lucide-react';
import { getPopularBooks } from '../lib/popularBooks';
import { resolveBookCover } from '../lib/autoCover';
import { isBookIslamic, isEbookCatalogBook } from '../lib/ecommerce';
import {
  ActiveSection,
  Book,
  LITERARY_CATEGORIES,
  Poster,
  RELIGION_CATEGORIES,
  SiteSettings,
  Story,
} from '../types/dhushor';
import { User } from '../lib/firebase';
import { exportLiteraryCardPng } from '../lib/canvasExport';
import {
  getBookmarks,
  getFavorites,
  parseGoogleDocLinks,
  saveReadingProgress,
  toggleBookmarkId,
  toggleFavoriteId,
} from '../lib/defaults';
import { EngagementBar } from './EngagementBar';
import {
  SupabaseAudioTrack,
  SupabaseAuthor,
  SupabaseBestPost,
  SupabaseBookRaw,
  SupabaseCommunityPost,
  SupabaseContrib,
  SupabaseFounderLink,
  SupabaseFounderPost,
  SupabaseFounderProfile,
  SupabaseJointBook,
  SupabasePromo,
  SupabaseSiteSettings,
  SupabaseWriter,
} from '../lib/supabase';
import { ClassicLibraryPanels, ClassicPanelId } from './ClassicLibraryPanels';
import {
  Users,
  Repeat,
  Sprout,
  Crown,
  ClipboardList,
  PenLine,
  MoonStar,
  Flame as FlameIcon,
  MessageSquareText,
} from 'lucide-react';
import { Icon3D, Icon3DTone, VerifiedAuthor } from './Icon3D';

interface LibraryAndReligionsProps {
  mode: 'library' | 'religions';
  initialPanel?: ClassicPanelId;
  stories: Story[];
  books?: Book[];
  rawBooks?: SupabaseBookRaw[];
  authors?: SupabaseAuthor[];
  writers?: SupabaseWriter[];
  contribs?: SupabaseContrib[];
  audioTracks?: SupabaseAudioTrack[];
  jointBooks?: SupabaseJointBook[];
  blogPosts?: SupabaseCommunityPost[];
  exchangePosts?: SupabaseCommunityPost[];
  bestPosts?: SupabaseBestPost[];
  founderProfile?: SupabaseFounderProfile | null;
  founderLinks?: SupabaseFounderLink[];
  founderPosts?: SupabaseFounderPost[];
  promos?: SupabasePromo[];
  posters?: Poster[];
  settings?: SiteSettings;
  sbSettings?: SupabaseSiteSettings;
  selectedStory: Story | null;
  onSelectStory: (story: Story | null) => void;
  onSelectBook?: (book: Book) => void;
  onNavigate?: (sec: ActiveSection) => void;
  onOpenDiary?: () => void;
  user: User | null;
  onRequestSignIn: () => void;
  onStoryUpdated: (updated: Story) => void;
}

export const LibraryAndReligions: React.FC<LibraryAndReligionsProps> = ({
  mode,
  initialPanel = null,
  stories,
  books = [],
  rawBooks = [],
  authors = [],
  writers = [],
  contribs = [],
  audioTracks = [],
  jointBooks = [],
  blogPosts = [],
  exchangePosts = [],
  bestPosts = [],
  founderProfile,
  founderLinks = [],
  founderPosts = [],
  promos = [],
  posters = [],
  settings,
  sbSettings,
  selectedStory,
  onSelectStory,
  onSelectBook,
  onNavigate,
  onOpenDiary,
  user,
  onRequestSignIn,
  onStoryUpdated,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('সব');
  const [activePanel, setActivePanel] = useState<ClassicPanelId>(initialPanel);

  useEffect(() => {
    if (mode === 'library' && initialPanel) {
      setActivePanel(initialPanel);
      const timer = window.setTimeout(() => {
        document.getElementById('mb-classic-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [mode, initialPanel]);

  const islamicBooks = React.useMemo(() => {
    if (mode !== 'religions') return [];
    return books.filter((bk) => {
      const rb = bk.id.startsWith('sb_')
        ? rawBooks.find((r) => `sb_${r.id}` === bk.id)
        : undefined;
      return isBookIslamic(bk, rb);
    });
  }, [mode, books, rawBooks]);
  const [favorites, setFavorites] = useState<string[]>(() => getFavorites());
  const [bookmarks, setBookmarks] = useState<string[]>(() => getBookmarks());
  const [slideIdx, setSlideIdx] = useState(0);
  const featScrollRef = useRef<HTMLDivElement | null>(null);

  // Reader appearance
  const [fontSize, setFontSize] = useState(18);
  const [serifFont, setSerifFont] = useState(true);
  const [readerTheme, setReaderTheme] = useState<'paper' | 'sepia' | 'night'>('paper');
  const [showGoogleDocEmbed, setShowGoogleDocEmbed] = useState(false);

  // Card Export modal state
  const [cardTarget, setCardTarget] = useState<{
    title?: string;
    body: string;
    author: string;
    category?: string;
  } | null>(null);
  const [cardTheme, setCardTheme] = useState<'parchment' | 'midnight' | 'emerald'>('parchment');
  const [exportingCard, setExportingCard] = useState(false);

  const getStoryTargetType = (st: Story): 'poem' | 'story' =>
    st.category === 'কবিতা' || st.category === 'ছড়া' ? 'poem' : 'story';

  const items = stories.filter((s) =>
    mode === 'religions' ? s.kind === 'religion' : s.kind !== 'religion'
  );
  const categories = mode === 'religions' ? RELIGION_CATEGORIES : LITERARY_CATEGORIES;

  const filtered =
    activeCategory === 'সব'
      ? items
      : items.filter((s) =>
          mode === 'religions'
            ? s.religionName === activeCategory || s.category === activeCategory
            : s.category === activeCategory
        );

  // Build promo/featured slider slides inside the Library section
  const sliderItems = React.useMemo(() => {
    const out: Array<{
      id: string;
      badge: string;
      title: string;
      subtitle: string;
      blurb: string;
      coverUrl?: string;
      book?: Book;
    }> = [];

    for (const p of promos) {
      const bk = books.find((b) => b.id === `sb_${p.book_id}` || b.id === p.book_id);
      if (bk) {
        out.push({
          id: p.id,
          badge: p.badge || 'বিশেষ বই',
          title: p.headline || bk.title,
          subtitle: bk.author,
          blurb: p.blurb || bk.description.slice(0, 140),
          coverUrl: bk.coverUrl,
          book: bk,
        });
      }
    }

    if (out.length === 0) {
      for (const bk of getPopularBooks(books, settings?.popularBookIds).slice(0, 6)) {
        out.push({
          id: bk.id,
          badge: bk.category || 'নির্বাচিত',
          title: bk.title,
          subtitle: bk.author,
          blurb: bk.description.slice(0, 140),
          coverUrl: bk.coverUrl,
          book: bk,
        });
      }
    }

    if (out.length === 0) {
      for (const bk of books.slice(0, 5)) {
        out.push({
          id: bk.id,
          badge: bk.category || 'নতুন',
          title: bk.title,
          subtitle: bk.author,
          blurb: bk.description.slice(0, 140),
          coverUrl: bk.coverUrl,
          book: bk,
        });
      }
    }

    return out;
  }, [promos, books]);

  const featuredScrollBooks = books.slice(0, 12);

  useEffect(() => {
    setActiveCategory('সব');
  }, [mode]);

  useEffect(() => {
    if (sliderItems.length <= 1) return;
    const t = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % sliderItems.length);
    }, 6000);
    return () => clearInterval(t);
  }, [sliderItems.length]);

  const scrollFeatRow = (dir: number) => {
    featScrollRef.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!selectedStory) return;
    saveReadingProgress({
      id: selectedStory.id,
      type: 'story',
      title: selectedStory.title,
      progressLabel: selectedStory.category,
      updatedAt: Date.now(),
    });
    setShowGoogleDocEmbed(false);
  }, [selectedStory?.id]);

  const handleDownloadCard = async (shareInstead = false) => {
    if (!cardTarget) return;
    setExportingCard(true);
    try {
      const blob = await exportLiteraryCardPng({
        title: cardTarget.title,
        body: cardTarget.body,
        author: cardTarget.author,
        category: cardTarget.category,
        theme: cardTheme,
      });
      const fileName = `${(cardTarget.title || 'mamarboi-card').slice(0, 28)}.png`;
      if (shareInstead && navigator.share) {
        const file = new File([blob], fileName, { type: 'image/png' });
        await navigator.share({ files: [file], title: cardTarget.title || 'মামার বই' });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      // ignore
    } finally {
      setExportingCard(false);
    }
  };

  const readerSurfaceClass =
    readerTheme === 'night'
      ? 'bg-[#0e1422] text-[#ece5d5]'
      : readerTheme === 'sepia'
      ? 'bg-[#f4ebd9] text-[#2a2218]'
      : 'bg-white text-[#1a1f2e]';

  const gdoc = parseGoogleDocLinks(selectedStory?.googleDocUrl);

  const activeSlide = sliderItems.length > 0 ? sliderItems[slideIdx % sliderItems.length] : null;

  const openPanel = (panel: ClassicPanelId) => {
    setActivePanel(panel);
    setTimeout(() => {
      document.getElementById('mb-classic-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const renderTileIcon = (customKey: string | undefined, fallback: React.ReactNode) => {
    const customUrl = customKey ? sbSettings?.icons?.[customKey] : undefined;
    if (customUrl) {
      return (
        <img
          src={customUrl}
          alt=""
          className="w-7 h-7 object-contain rounded-md"
          loading="lazy"
        />
      );
    }
    return fallback;
  };

  const libraryHubTiles: Array<{
    key: string;
    label: string;
    sub: string;
    tone: Icon3DTone;
    LucideIcon: React.ComponentType<{ className?: string }>;
    customKey?: string;
    onClick: () => void;
    highlight?: boolean;
  }> = [
    // --- নতুন ৩টি আইকন (User requested inside Library) ---
    {
      key: 'my-shelf',
      label: 'আমার তাক',
      sub: 'সংরক্ষিত ও ডায়েরি',
      tone: 'navy',
      LucideIcon: BookMarked,
      onClick: () => onOpenDiary?.(),
      highlight: true,
    },
    {
      key: 'audiobook',
      label: 'অডিও বই ও অডিও',
      sub: 'এবার একটু ও ইসলামিক অডিও',
      tone: 'teal',
      LucideIcon: Headphones,
      onClick: () => openPanel('listen'),
      highlight: true,
    },
    {
      key: 'best-online',
      label: 'বর্তমান অনলাইনের সেরা লেখা',
      sub: 'নির্বাচিত ও সেরা সংকলন',
      tone: 'amber',
      LucideIcon: FlameIcon,
      onClick: () => openPanel('best'),
      highlight: true,
    },
    {
      key: 'joint',
      label: 'যৌথ বই আহ্বান',
      sub: 'নতুন সংকলনে লেখা দিন',
      tone: 'crimson',
      LucideIcon: Sparkles,
      onClick: () => openPanel('joint'),
      highlight: true,
    },
    {
      key: 'kafela',
      label: 'ইলাল্লাহ কাফেলা',
      sub: 'দ্বীনি বই, শিট ও দোয়া',
      tone: 'olive',
      LucideIcon: Landmark,
      onClick: () => openPanel('kafela'),
    },

    // --- আগের ৭টি মূল লাইব্রেরি (L) ---
    {
      key: 'series',
      label: 'সিরিজ লাইব্রেরি',
      sub: 'ধারাবাহিক সিরিজ বই',
      tone: 'indigo',
      LucideIcon: Layers,
      customKey: 'series',
      onClick: () => openPanel('series'),
    },
    {
      key: 'sb_pdf',
      label: 'পিডিএফ লাইব্রেরি',
      sub: 'ই-বুক ও পিডিএফ রিডার',
      tone: 'teal',
      LucideIcon: FileText,
      onClick: () => openPanel('sb_pdf'),
    },
    {
      key: 'mag',
      label: 'ম্যাগাজিন লাইব্রেরি',
      sub: 'সংখ্যা ও সাময়িকী',
      tone: 'gold',
      LucideIcon: Newspaper,
      customKey: 'mag',
      onClick: () => openPanel('mag'),
    },
    {
      key: 'muslim',
      label: 'মুসলিম লাইব্রেরি',
      sub: 'ইসলামিক বই ও সংকলন',
      tone: 'emerald',
      LucideIcon: MoonStar,
      customKey: 'muslim',
      onClick: () => openPanel('muslim'),
    },
    {
      key: 'pop',
      label: 'জনপ্রিয় বই লাইব্রেরি',
      sub: 'পাঠকের পছন্দের শীর্ষে',
      tone: 'amber',
      LucideIcon: Flame,
      onClick: () => openPanel('pop'),
    },
    {
      key: 'hard',
      label: 'প্রিমিয়াম হার্ডকাভার',
      sub: 'ছাপা বই ও অর্ডার',
      tone: 'navy',
      LucideIcon: BookOpen,
      onClick: () => openPanel('hard'),
    },
    {
      key: 'world',
      label: 'বিশ্ব লাইব্রেরি',
      sub: 'সব বই একসাথে দেখুন',
      tone: 'sky',
      LucideIcon: Globe,
      onClick: () => openPanel('world'),
    },

    // --- আগের সব আইকন-ভিত্তিক বিভাগ (PG) ---
    {
      key: 'quotes-maker',
      label: 'নিজের ছবি দিয়ে উক্তি',
      sub: 'ক্যানভাস উক্তি স্টুডিও',
      tone: 'plum',
      LucideIcon: MessageSquareQuote,
      customKey: 'quotes',
      onClick: () => onNavigate?.('quotes'),
    },
    {
      key: 'authors',
      label: 'লেখকদের পরিচিতি',
      sub: 'সকল লেখকের প্রোফাইল',
      tone: 'sky',
      LucideIcon: Users,
      onClick: () => openPanel('authors'),
    },
    {
      key: 'contrib',
      label: 'লেখকদের অবদান',
      sub: 'বিশেষ অবদান ও সম্মাননা',
      tone: 'gold',
      LucideIcon: Award,
      customKey: 'contrib',
      onClick: () => openPanel('contrib'),
    },
    {
      key: 'ancient',
      label: 'প্রাচীন লেখকদের অবদান',
      sub: 'ক্লাসিক ও চিরায়ত সাহিত্য',
      tone: 'olive',
      LucideIcon: Landmark,
      onClick: () => openPanel('ancient'),
    },
    {
      key: 'exchange',
      label: 'বিনিময়',
      sub: 'পাঠকের বই বিনিময়',
      tone: 'teal',
      LucideIcon: Repeat,
      onClick: () => openPanel('exchange'),
    },
    {
      key: 'emerging',
      label: 'আমাদের নবীন লেখকরা',
      sub: 'নতুন প্রতিভার সংকলন',
      tone: 'emerald',
      LucideIcon: Sprout,
      onClick: () => openPanel('emerging'),
    },
    {
      key: 'community',
      label: 'ব্লগ কমিউনিটি',
      sub: 'পাঠকের ব্লগ ও মতামত',
      tone: 'indigo',
      LucideIcon: MessageSquareText,
      customKey: 'community',
      onClick: () => openPanel('community'),
    },
    {
      key: 'listen',
      label: 'এবার একটু অডিও শুনি',
      sub: 'গল্প, কবিতা ও পডকাস্ট',
      tone: 'sky',
      LucideIcon: Headphones,
      onClick: () => openPanel('listen'),
    },
    {
      key: 'islaudio',
      label: 'ইসলামিক অডিও শুনো',
      sub: 'ওয়াজ, তিলাওয়াত ও নোট',
      tone: 'emerald',
      LucideIcon: MoonStar,
      onClick: () => openPanel('islaudio'),
    },
    {
      key: 'founder',
      label: 'প্রতিষ্ঠাতা পরিচিতি',
      sub: 'মামার বইয়ের প্রতিষ্ঠাতা',
      tone: 'gold',
      LucideIcon: Crown,
      customKey: 'founder',
      onClick: () => openPanel('founder'),
    },
    {
      key: 'write',
      label: 'লেখকের আবেদন',
      sub: 'নতুন লেখক হিসেবে যুক্ত হন',
      tone: 'navy',
      LucideIcon: ClipboardList,
      customKey: 'write',
      onClick: () => openPanel('write'),
    },
    {
      key: 'mw',
      label: 'ম্যাগাজিনে লেখা পাঠাও',
      sub: 'আপনার রচনা প্রকাশ করুন',
      tone: 'rose',
      LucideIcon: PenLine,
      customKey: 'mw',
      onClick: () => openPanel('mw'),
    },

    // --- নতুন যুক্ত করা বিভাগসমূহ ---
    {
      key: 'religions-new',
      label: 'বিশ্বধর্ম কর্নার',
      sub: 'যাচাইকৃত ধর্মগ্রন্থ নোট',
      tone: 'olive',
      LucideIcon: Compass,
      onClick: () => onNavigate?.('religions'),
    },
    {
      key: 'pdf-reader-new',
      label: 'নতুন PDF রিডার',
      sub: 'ফ্রি ও প্রিমিয়াম কোড',
      tone: 'teal',
      LucideIcon: FileText,
      onClick: () => onNavigate?.('pdf'),
    },
    {
      key: 'blogs-new',
      label: 'এক্সটারনাল ব্লগ',
      sub: 'পপ-আপ ব্লগ রিডার',
      tone: 'indigo',
      LucideIcon: Globe,
      onClick: () => onNavigate?.('blogs'),
    },
    {
      key: 'reality',
      label: 'ডকুমেন্টারি থিয়েটার',
      sub: 'বাস্তবধর্মী প্রামাণ্যচিত্র',
      tone: 'crimson',
      LucideIcon: Film,
      onClick: () => onNavigate?.('reality'),
    },
  ];

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--dp-border)] pb-4">
        <div>
          <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] inline-flex items-center gap-1.5">
            {mode === 'religions' ? <Landmark className="w-3.5 h-3.5" /> : <Library className="w-3.5 h-3.5" />}
            {mode === 'religions' ? 'WORLD RELIGIONS' : 'MAMAR BOI LIBRARY'}
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold font-serif-bn text-[var(--dp-heading)] mt-0.5">
            {mode === 'religions' ? 'বিশ্বধর্ম কর্নার ও যাচাইকৃত নোট' : 'মামার বই লাইব্রেরি'}
          </h2>
          <p className="text-sm text-[var(--dp-muted)] mt-1">
            {mode === 'religions'
              ? 'পৃথিবীর প্রধান ধর্মসমূহের নির্ভরযোগ্য তথ্যসূত্র, ইসলামিক বই ও তুলনামূলক নোট'
              : 'স্লাইডার, বিশেষ বই, নতুন আইকন ও ১১টি সাহিত্য বিভাগের একীভূত পাঠাগার'}
          </p>
        </div>
      </div>

      {/* Inside World Religions: Islamic Books Grid */}
      {mode === 'religions' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[var(--dp-border)] pb-2.5">
            <div>
              <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-emerald-700 dark:text-emerald-400">
                ISLAMIC BOOKS
              </span>
              <h3 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                ইসলামিক বই ও সংকলন ({islamicBooks.length}টি)
              </h3>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('bookshelf')}
                className="text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer"
              >
                সব বইঘরে দেখুন →
              </button>
            )}
          </div>
          {islamicBooks.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
              এই মুহূর্তে আলাদাভাবে ট্যাগ করা কোনো ইসলামিক বই পাওয়া যায়নি। নিচে যাচাইকৃত ধর্মীয় নোটগুলো পড়তে পারেন।
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {islamicBooks.map((bk) => {
                const rb = bk.id.startsWith('sb_')
                  ? rawBooks.find((r) => `sb_${r.id}` === bk.id)
                  : undefined;
                const isEbook = isEbookCatalogBook(bk, rb);
                return (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => onSelectBook?.(bk)}
                    className="tile-3d text-left rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-emerald-500 p-3 flex flex-col gap-2.5 cursor-pointer"
                  >
                    <div className="aspect-[2/3] w-full rounded-xl overflow-hidden bg-[var(--dp-navy)] border border-black/10 relative">
                      <img
                        src={resolveBookCover(bk)}
                        alt={bk.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-emerald-700/90 text-white text-[10px] font-bold">
                        {bk.price <= 0 ? 'ফ্রি' : isEbook ? 'ই-বুক' : 'হার্ডকভার'}
                      </span>
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-serif-bn font-bold text-xs sm:text-sm text-[var(--dp-heading)] line-clamp-2">
                        {bk.title}
                      </div>
                      <div className="text-[11px] text-[var(--dp-muted)] truncate">
                        {bk.author}
                      </div>
                      <div className="text-xs font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] tabular-nums pt-0.5">
                        {bk.price > 0 ? `৳ ${bk.price}` : 'বিনামূল্যে'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Inside Library: Promo Slide System + Featured Book Horizontal Slider + All Hub Icons (incl. 3 new icons) */}
      {mode === 'library' && (
        <div className="space-y-9">
          {/* Promo / Featured Slide Carousel */}
          {activeSlide && (
            <section
              aria-label="বিশেষ বই স্লাইডার"
              className="relative rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)]/75 p-5 sm:p-8 shadow-[0_14px_34px_-18px_rgba(16,26,54,0.16)] overflow-hidden"
            >
              <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
                <button
                  type="button"
                  onClick={() => activeSlide.book && onSelectBook?.(activeSlide.book)}
                  className="book-3d-wrap shrink-0 cursor-pointer"
                >
                  <div className="book-3d w-28 sm:w-36 aspect-[2/3] rounded-r-lg overflow-hidden bg-[var(--dp-navy)] border border-[var(--dp-border)]">
                    <img
                      src={resolveBookCover({
                        id: activeSlide.id,
                        title: activeSlide.title,
                        author: activeSlide.subtitle,
                        coverUrl: activeSlide.coverUrl,
                      })}
                      alt={activeSlide.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </button>

                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{activeSlide.badge}</span>
                  </div>
                  <h3 className="font-serif-bn text-2xl sm:text-3xl font-bold text-[var(--dp-heading)] leading-snug">
                    {activeSlide.title}
                  </h3>
                  <div className="text-xs font-semibold text-[var(--dp-muted)]">
                    {activeSlide.subtitle}
                  </div>
                  {activeSlide.blurb && (
                    <p className="text-sm text-[var(--dp-ink)]/85 line-clamp-3 max-w-2xl leading-relaxed">
                      {activeSlide.blurb}
                    </p>
                  )}
                  <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                    {activeSlide.book && (
                      <button
                        type="button"
                        onClick={() => onSelectBook?.(activeSlide.book!)}
                        className="px-5 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-semibold cursor-pointer"
                      >
                        বইটি দেখুন →
                      </button>
                    )}
                    {sliderItems.length > 1 && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setSlideIdx((i) => (i - 1 + sliderItems.length) % sliderItems.length)
                          }
                          className="w-8 h-8 rounded-full border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-center hover:border-[var(--dp-accent)] cursor-pointer"
                          aria-label="আগের স্লাইড"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-semibold text-[var(--dp-muted)] tabular-nums px-1">
                          {(slideIdx % sliderItems.length) + 1} / {sliderItems.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSlideIdx((i) => (i + 1) % sliderItems.length)}
                          className="w-8 h-8 rounded-full border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-center hover:border-[var(--dp-accent)] cursor-pointer"
                          aria-label="পরের স্লাইড"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Library Hub Icons Grid (including the 3 new icons: আমার তাক, অডিও বই ও অডিও, বর্তমান অনলাইনের সেরা লেখা) */}
          <section className="space-y-4">
            <div className="flex items-end justify-between">
              <h3 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                লাইব্রেরি বিভাগ ও আইকনসমূহ
              </h3>
              <span className="text-xs text-[var(--dp-muted)] tabular-nums">
                {libraryHubTiles.length}টি বিভাগ
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {libraryHubTiles.map((tile) => {
                const customUrl = tile.customKey ? sbSettings?.icons?.[tile.customKey] : undefined;
                return (
                  <button
                    key={tile.key}
                    type="button"
                    onClick={tile.onClick}
                    className={`tile-3d group text-left p-4 rounded-2xl border transition cursor-pointer flex items-center gap-3 ${
                      tile.highlight
                        ? 'border-[var(--dp-accent)]/55 bg-[var(--dp-surface)] hover:border-[var(--dp-accent)]'
                        : 'border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)]'
                    }`}
                  >
                    {customUrl ? (
                      <div className="w-11 h-11 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] flex items-center justify-center shrink-0 shadow-sm">
                        <img src={customUrl} alt="" className="w-7 h-7 object-contain rounded-md" loading="lazy" />
                      </div>
                    ) : (
                      <Icon3D icon={tile.LucideIcon} tone={tile.tone} size="md" />
                    )}
                    <div className="min-w-0">
                      <div className="font-serif-bn font-bold text-sm text-[var(--dp-heading)] line-clamp-1">
                        {tile.label}
                      </div>
                      <div className="text-[11px] text-[var(--dp-muted)] mt-0.5 line-clamp-1">
                        {tile.sub}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active Original Library Division Panel */}
          <div id="mb-classic-panel">
            {activePanel && settings && (
              <ClassicLibraryPanels
                activePanel={activePanel}
                onClose={() => setActivePanel(null)}
                allBooks={books}
                rawBooks={rawBooks}
                authors={authors}
                writers={writers}
                contribs={contribs}
                audioTracks={audioTracks}
                jointBooks={jointBooks}
                blogPosts={blogPosts}
                exchangePosts={exchangePosts}
                bestPosts={bestPosts}
                founderProfile={founderProfile}
                founderLinks={founderLinks}
                founderPosts={founderPosts}
                settings={settings}
                sbSettings={sbSettings}
                onSelectBook={onSelectBook}
                user={user}
                onRequestSignIn={onRequestSignIn}
              />
            )}
          </div>

          {/* Horizontal Featured Books Slider (Original fscroll) */}
          {featuredScrollBooks.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                    FEATURED SLIDER
                  </span>
                  <h3 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                    বিশেষ বইয়ের স্লাইডার
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollFeatRow(-1)}
                    className="w-8 h-8 rounded-full border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-center hover:border-[var(--dp-accent)] cursor-pointer"
                    aria-label="আগের বই"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollFeatRow(1)}
                    className="w-8 h-8 rounded-full border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-center justify-center hover:border-[var(--dp-accent)] cursor-pointer"
                    aria-label="পরের বই"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div
                ref={featScrollRef}
                className="flex gap-5 overflow-x-auto scrollbar-none pb-4 pt-2 snap-x snap-proximity"
              >
                {featuredScrollBooks.map((bk) => (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => onSelectBook?.(bk)}
                    className="book-3d-wrap shrink-0 w-32 sm:w-36 snap-start text-left cursor-pointer space-y-2.5"
                  >
                    <div className="book-3d w-full aspect-[2/3] rounded-r-lg overflow-hidden bg-[var(--dp-navy)] border border-[var(--dp-border)]">
                      <img
                        src={resolveBookCover(bk)}
                        alt={bk.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <div className="font-serif-bn font-bold text-xs text-[var(--dp-heading)] line-clamp-1">
                        {bk.title}
                      </div>
                      <div className="text-[11px] text-[var(--dp-muted)] truncate">
                        <VerifiedAuthor name={bk.author} tickSize={11} />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Posters Mini Slider inside Library */}
          {posters.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                  পোস্টার স্লাইডার
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate?.('quotes')}
                  className="text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer"
                >
                  সব পোস্টার ও উক্তি →
                </button>
              </div>
              <div className="flex gap-4 overflow-x-auto scrollbar-none pb-2">
                {posters.slice(0, 8).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onNavigate?.('quotes')}
                    className="shrink-0 w-56 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] overflow-hidden text-left card-3d-elevate cursor-pointer"
                  >
                    <div className="aspect-[16/10] bg-[var(--dp-surface-alt)] overflow-hidden">
                      <img src={p.imageUrl} alt={p.title} loading="lazy" className="w-full h-full object-cover" />
                    </div>
                    <div className="p-3 font-serif-bn font-bold text-xs text-[var(--dp-heading)] line-clamp-1">
                      {p.title}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Literary / World Religions Filter & Grid */}
      <div id="mb-literary-grid" className="space-y-5">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
          <button
            type="button"
            onClick={() => setActiveCategory('সব')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
              activeCategory === 'সব'
                ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                : 'border border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)]'
            }`}
          >
            সব ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                activeCategory === cat
                  ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                  : 'border border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

      {/* Stories Grid */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
          এই বিভাগে এখনো কোনো লেখা প্রকাশিত হয়নি।
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 perspective-stage">
          {filtered.map((story) => {
            const isFav = favorites.includes(story.id);
            const isBm = bookmarks.includes(story.id);
            return (
              <div
                key={story.id}
                className="card-3d-elevate rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[var(--dp-surface-alt)] text-[var(--dp-accent)]">
                      {mode === 'religions' && <CheckCircle2 className="w-3 h-3 text-emerald-500" />}
                      {story.religionName || story.category}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setFavorites(toggleFavoriteId(story.id))}
                        className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
                        title="প্রিয় তালিকায় রাখুন"
                      >
                        <Heart
                          className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-[var(--dp-muted)]'}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookmarks(toggleBookmarkId(story.id))}
                        className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
                        title="বুকমার্ক করুন"
                      >
                        <Bookmark
                          className={`w-4 h-4 ${isBm ? 'fill-amber-500 text-amber-500' : 'text-[var(--dp-muted)]'}`}
                        />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectStory(story)}
                    className="text-left w-full mt-2.5 cursor-pointer"
                  >
                    <h3 className="text-lg font-bold font-serif-bn hover:text-[var(--dp-accent)] transition line-clamp-2">
                      {story.title}
                    </h3>
                    {story.scriptureRef && (
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium mt-1">
                        সূত্র: {story.scriptureRef}
                      </div>
                    )}
                    <p className="text-xs text-[var(--dp-muted)] mt-2 line-clamp-3 leading-relaxed">
                      {story.excerpt || story.content.slice(0, 150)}
                    </p>
                  </button>
                </div>

                <div className="space-y-3 pt-3 mt-4 border-t border-[var(--dp-border)]">
                  <EngagementBar
                    targetType={getStoryTargetType(story)}
                    targetId={story.id}
                    title={story.title}
                    author={story.author}
                    summary={story.excerpt || story.content.slice(0, 140)}
                    kindLabel={story.religionName || story.category}
                    initialLikes={story.likes || 0}
                    firestoreCollection="stories"
                    user={user}
                    onRequestSignIn={onRequestSignIn}
                    variant="compact"
                    onOpenCommentsExternal={() => onSelectStory(story)}
                  />
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--dp-border)]/60">
                    <span className="text-[var(--dp-muted)]"><VerifiedAuthor name={story.author} tickSize={12} /></span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCardTarget({
                            title: story.title,
                            body: story.excerpt || story.content.slice(0, 260),
                            author: story.author,
                            category: story.religionName || story.category,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--dp-border)] hover:bg-[var(--dp-surface-alt)] cursor-pointer"
                        title="Card Export"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                        <span>কার্ড</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectStory(story)}
                        className="px-3 py-1 rounded-lg bg-[var(--dp-navy)] text-[#fbf7ee] font-semibold cursor-pointer"
                      >
                        পড়ুন
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* Story Reader Modal */}
      {selectedStory && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div
            className={`max-w-3xl w-full max-h-[94vh] rounded-3xl border border-[var(--dp-border)] shadow-2xl flex flex-col overflow-hidden ${readerSurfaceClass}`}
          >
            {/* Reader Top Controls */}
            <div className="px-4 py-3 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(14, s - 2))}
                  className="px-2 py-1 rounded border border-current/20 text-xs font-bold cursor-pointer"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(28, s + 2))}
                  className="px-2 py-1 rounded border border-current/20 text-xs font-bold cursor-pointer"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={() => setSerifFont((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-current/20 text-xs cursor-pointer"
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>{serifFont ? 'Serif' : 'Sans'}</span>
                </button>
                {(['paper', 'sepia', 'night'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReaderTheme(t)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                      readerTheme === t ? 'border-[#9a6b24] bg-[#9a6b24] text-white' : 'border-current/20'
                    }`}
                  >
                    {t === 'paper' ? 'সাদা' : t === 'sepia' ? 'সেপিয়া' : 'রাত'}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCardTarget({
                      title: selectedStory.title,
                      body: selectedStory.excerpt || selectedStory.content.slice(0, 280),
                      author: selectedStory.author,
                      category: selectedStory.religionName || selectedStory.category,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-current/20 text-xs font-semibold cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Card Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectStory(null)}
                  className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Reader Content */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-10 py-6 space-y-6">
              <div className="space-y-2 border-b border-current/15 pb-4">
                <span className="text-xs font-bold text-[#9a6b24]">
                  {selectedStory.religionName || selectedStory.category}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif-bn">
                  {selectedStory.title}
                </h2>
                <div className="text-xs opacity-75 inline-flex flex-wrap items-center gap-1">
                  <span>লেখক:</span>
                  <VerifiedAuthor name={selectedStory.author} tickSize={13} />
                  {selectedStory.scriptureRef ? <span>• তথ্যসূত্র: {selectedStory.scriptureRef}</span> : null}
                </div>

                {/* Google Doc Read-Only Preview & Export Controls */}
                {gdoc.previewUrl && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowGoogleDocEmbed((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-semibold cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{showGoogleDocEmbed ? 'মূল লেখা দেখুন' : 'Google Docs প্রিভিউ'}</span>
                    </button>
                    {gdoc.txtExportUrl && (
                      <a
                        href={gdoc.txtExportUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/25 text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>টেক্সট এক্সপোর্ট (.txt)</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>

              {showGoogleDocEmbed && gdoc.previewUrl ? (
                <iframe
                  src={gdoc.previewUrl}
                  title={selectedStory.title}
                  className="w-full h-[55vh] rounded-xl border border-current/20 bg-white"
                  sandbox="allow-scripts allow-same-origin allow-popups"
                />
              ) : (
                <div
                  style={{ fontSize: `${fontSize}px`, lineHeight: 1.85 }}
                  className={`whitespace-pre-line ${serifFont ? 'font-serif-bn' : 'font-sans-bn'}`}
                >
                  {selectedStory.content}
                </div>
              )}

              {/* Bookmark & Universal Engagement (Like, Comment, Share) */}
              <div className="space-y-3 pt-4 border-t border-current/15">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFavorites(toggleFavoriteId(selectedStory.id))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-current/20 text-xs font-semibold cursor-pointer"
                  >
                    <Bookmark className={`w-4 h-4 text-amber-500 ${favorites.includes(selectedStory.id) ? 'fill-amber-500' : ''}`} />
                    <span>{favorites.includes(selectedStory.id) ? 'প্রিয় তালিকায় আছে' : 'প্রিয় তালিকায় রাখুন'}</span>
                  </button>
                </div>

                <EngagementBar
                  targetType={getStoryTargetType(selectedStory)}
                  targetId={selectedStory.id}
                  title={selectedStory.title}
                  author={selectedStory.author}
                  summary={selectedStory.excerpt || selectedStory.content.slice(0, 140)}
                  kindLabel={selectedStory.religionName || selectedStory.category}
                  initialLikes={selectedStory.likes || 0}
                  firestoreCollection="stories"
                  user={user}
                  onRequestSignIn={onRequestSignIn}
                  onLikesChanged={(n) => onStoryUpdated({ ...selectedStory, likes: n })}
                  variant="full"
                  defaultCommentsOpen
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Card Export Modal */}
      {cardTarget && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg">সাহিত্য কার্ড এক্সপোর্ট (PNG)</h3>
              <button
                type="button"
                onClick={() => setCardTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              {(['parchment', 'midnight', 'emerald'] as const).map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => setCardTheme(th)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    cardTheme === th
                      ? 'border-[var(--dp-accent)] bg-[var(--dp-accent)] text-white'
                      : 'border-[var(--dp-border)]'
                  }`}
                >
                  {th === 'parchment' ? 'পার্চমেন্ট' : th === 'midnight' ? 'মিডনাইট' : 'এমেরাল্ড'}
                </button>
              ))}
            </div>

            <div
              className={`p-5 rounded-2xl border space-y-3 ${
                cardTheme === 'midnight'
                  ? 'bg-[#101a36] text-[#fbf7ee] border-[#2a3a66]'
                  : cardTheme === 'emerald'
                  ? 'bg-[#0f2922] text-[#f2f7f4] border-[#1e4a3d]'
                  : 'bg-[#fbf7ee] text-[#1a1f2e] border-[#d8c59e]'
              }`}
            >
              <div className="text-[11px] font-bold opacity-80">
                মামার বই • {cardTarget.category || 'সাহিত্য'}
              </div>
              {cardTarget.title && (
                <div className="font-bold text-base font-serif-bn">{cardTarget.title}</div>
              )}
              <p className="text-xs leading-relaxed line-clamp-5 font-serif-bn">
                “{cardTarget.body}”
              </p>
              <div className="text-xs font-bold pt-2 inline-flex items-center gap-1">
                <span>—</span>
                <VerifiedAuthor name={cardTarget.author} tickSize={12} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={exportingCard}
                onClick={() => handleDownloadCard(false)}
                className="py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>ডাউনলোড PNG</span>
              </button>
              <button
                type="button"
                disabled={exportingCard}
                onClick={() => handleDownloadCard(true)}
                className="py-2.5 rounded-xl bg-[var(--dp-accent)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>শেয়ার করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
