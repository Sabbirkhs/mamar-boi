import React, { useState } from 'react';
import {
  BadgeCheck,
  BookOpen,
  FileText,
  Mail,
  MessageCircle,
  UserCheck,
  X,
  PlayCircle,
  Globe,
  ArrowRight,
  Layers,
  Library,
  Star,
  ChevronLeft,
  ChevronRight,
  Compass,
  Landmark,
  ExternalLink,
  CheckCircle2,
  Eye,
  PenTool,
} from 'lucide-react';
const HERO_SANCTUARY_URL = '/hero-library-sanctuary.jpg';
import {
  ActiveSection,
  Book,
  PdfItem,
  SiteSettings,
  Story,
} from '../types/dhushor';
import { isSafeHttpUrl, sanitizeWhatsappNumber, withAssetVersion } from '../lib/defaults';
import { isSafeFounderLinkUrl } from '../lib/founderLinks';
import {
  SupabaseAuthor,
  SupabaseBookRaw,
  SupabaseFounderLink,
  SupabaseFounderPost,
  SupabaseFounderProfile,
  SupabaseSiteSettings,
  SupabaseTestimonial,
} from '../lib/supabase';
import { getPopularBooks, getShowcaseBooks } from '../lib/popularBooks';
import { resolveBookCover } from '../lib/autoCover';
import { isBookIslamic, mapRawBooksToPdfItems } from '../lib/ecommerce';
import { User } from '../lib/firebase';
import { Icon3D, Icon3DTone, VerifiedAuthor, VerifiedTick } from './Icon3D';
import { ClassicPanelId } from './ClassicLibraryPanels';
import { FounderProfileView } from './FounderProfileView';
import {
  findBooksByAuthor,
  findPdfsByAuthor,
  findStoriesByAuthor,
  parseAuthorLinks,
} from '../lib/authors';
import { getHomeReaderReviews } from '../lib/reviews';

interface HeroAndProfileProps {
  settings: SiteSettings;
  sbSettings?: SupabaseSiteSettings;
  stories: Story[];
  books: Book[];
  rawBooks?: SupabaseBookRaw[];
  pdfs: PdfItem[];
  authors: SupabaseAuthor[];
  testimonials: SupabaseTestimonial[];
  founderProfile?: SupabaseFounderProfile | null;
  founderLinks?: SupabaseFounderLink[];
  founderPosts?: SupabaseFounderPost[];
  user?: User | null;
  onRequestSignIn?: () => void;
  onNavigate: (sec: ActiveSection) => void;
  onNavigatePdf?: (filter: 'all' | 'free' | 'premium') => void;
  onOpenLibraryPanel?: (panel: ClassicPanelId) => void;
  onOpenStory: (story: Story) => void;
  onOpenBook: (book: Book) => void;
  onOpenPdf: (pdf: PdfItem) => void;
}

export const HeroAndProfile: React.FC<HeroAndProfileProps> = ({
  settings,
  sbSettings,
  stories,
  books,
  rawBooks = [],
  pdfs,
  authors,
  testimonials,
  founderProfile,
  founderLinks = [],
  founderPosts = [],
  user = null,
  onRequestSignIn,
  onNavigate,
  onNavigatePdf,
  onOpenLibraryPanel,
  onOpenStory,
  onOpenBook,
  onOpenPdf,
}) => {
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedAuthor, setSelectedAuthor] = useState<SupabaseAuthor | null>(null);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'books' | 'top'>('all');
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const featuredStories = stories.filter((s) => s.featured).slice(0, 4);
  const heroStories = (settings.heroStoryIds || [])
    .map((id) => stories.find((s) => s.id === id))
    .filter((s): s is Story => Boolean(s));
  const totalSlides = 1 + heroStories.length;

  React.useEffect(() => {
    if (heroIdx >= totalSlides) setHeroIdx(0);
  }, [heroIdx, totalSlides]);

  React.useEffect(() => {
    if (totalSlides <= 1 || heroPaused) return;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % totalSlides);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [totalSlides, heroPaused]);

  const activeHeroStory = heroIdx > 0 ? heroStories[heroIdx - 1] : null;
  const featuredBooks = getPopularBooks(books, settings.popularBookIds);
  const showcaseBooks = getShowcaseBooks(
    books,
    settings.popularBookIds,
    settings.showcaseBookIds,
    3
  );
  const gridBooks = (featuredBooks.length > 0 ? featuredBooks : books).slice(0, 8);
  const featuredPdfs = (pdfs.filter((p) => p.featured).length > 0
    ? pdfs.filter((p) => p.featured)
    : pdfs
  ).slice(0, 3);

  const heroSrc = withAssetVersion(settings.heroBannerUrl, settings.assetVersion);
  const hasCustomHeroBanner =
    Boolean(settings.heroBannerUrl) &&
    !settings.heroBannerUrl!.includes('20261007_144535.png') &&
    isSafeHttpUrl(heroSrc);
  const activeHeroBg = hasCustomHeroBanner ? heroSrc : HERO_SANCTUARY_URL;
  const avatarSrc = withAssetVersion(settings.authorAvatarUrl, settings.assetVersion);

  React.useEffect(() => {
    setHeroImgFailed(false);
  }, [activeHeroBg]);

  const islamicCount = books.filter((bk) => {
    const rb = bk.id.startsWith('sb_')
      ? rawBooks.find((r) => `sb_${r.id}` === bk.id)
      : undefined;
    return isBookIslamic(bk, rb);
  }).length;
  const magCount =
    rawBooks.filter((r) => r.type === 'mag').length ||
    books.filter((b) => b.category.includes('ম্যাগাজিন')).length;
  const mergedPdfCount = mapRawBooksToPdfItems(rawBooks, pdfs).length;

  return (
    <>
      <div className="space-y-14 perspective-stage">
        {/* 3D Auto-Sliding Hero Banner (Main Editorial Slide + Admin-Selected Story Slides) */}
      <section
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        className="surface-3d relative overflow-hidden rounded-[2rem] border border-[var(--dp-border)] bg-[var(--dp-surface)]"
      >
        {activeHeroStory ? (
          <div
            key={`slide-story-${activeHeroStory.id}`}
            className="hero-slide-3d relative min-h-[360px] sm:min-h-[410px] flex items-center"
          >
            {!heroImgFailed && (
              <img
                src={isSafeHttpUrl(activeHeroStory.coverUrl || '') ? activeHeroStory.coverUrl : activeHeroBg}
                alt={activeHeroStory.title}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
              />
            )}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(125deg, color-mix(in srgb, var(--dp-navy) 92%, transparent) 0%, color-mix(in srgb, var(--dp-navy) 78%, transparent) 55%, color-mix(in srgb, var(--dp-accent) 45%, transparent) 100%)',
              }}
            />
            <div className="relative z-10 w-full px-6 py-12 sm:px-14 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center text-[#fbf7ee]">
              <div className="lg:col-span-7 space-y-5">
                <div className="text-xs font-bold tracking-[0.14em] uppercase text-[var(--dp-accent)]">
                  {activeHeroStory.kind === 'religion'
                    ? activeHeroStory.religionName || 'বিশ্বধর্ম কর্নার'
                    : activeHeroStory.category}{' '}
                  · হিরো নির্বাচিত গল্প
                </div>
                <h1 className="font-serif-bn text-3xl sm:text-5xl font-bold leading-[1.18] tracking-tight text-white">
                  {activeHeroStory.title}
                </h1>
                <div className="text-sm font-semibold text-amber-100">
                  <VerifiedAuthor name={activeHeroStory.author} tickSize={16} />
                </div>
                <p className="text-sm sm:text-base text-white/85 max-w-xl leading-relaxed line-clamp-3">
                  {activeHeroStory.excerpt || activeHeroStory.content.slice(0, 200)}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenStory(activeHeroStory)}
                    className="btn-3d-gold inline-flex items-center gap-2 px-6 py-3 rounded-xl text-white font-bold text-sm cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>সম্পূর্ণ গল্প পড়ুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('library')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/30 bg-white/10 backdrop-blur-xs text-white font-semibold text-sm hover:bg-white/20 transition cursor-pointer whitespace-nowrap"
                  >
                    <Library className="w-4 h-4" />
                    <span>লাইব্রেরি খুলুন</span>
                  </button>
                </div>
              </div>
              <div className="lg:col-span-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => onOpenStory(activeHeroStory)}
                  className="book-3d-wrap cursor-pointer"
                >
                  <div className="book-3d w-40 sm:w-48 aspect-[2/3] rounded-r-xl overflow-hidden bg-[var(--dp-navy)] border border-white/30">
                    {activeHeroStory.coverUrl ? (
                      <img
                        src={activeHeroStory.coverUrl}
                        alt={activeHeroStory.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full p-4 flex flex-col justify-between text-[#fbf7ee]">
                        <span className="text-[10px] tracking-widest text-[var(--dp-accent)] uppercase">
                          MAMAR BOI
                        </span>
                        <span className="font-serif-bn font-bold text-sm leading-snug line-clamp-4">
                          {activeHeroStory.title}
                        </span>
                        <span className="text-[11px] opacity-85 truncate">
                          <VerifiedAuthor name={activeHeroStory.author} tickSize={11} />
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            key="slide-main"
            className="hero-slide-3d relative min-h-[430px] sm:min-h-[490px] flex items-stretch bg-[#0f1729]"
          >
            {/* Full-bleed golden literary sanctuary backdrop */}
            {!heroImgFailed && (
              <img
                key={`hero-${settings.assetVersion}-${hasCustomHeroBanner ? 'custom' : 'sanctuary'}`}
                src={activeHeroBg}
                alt={settings.heroTitle}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-[72%_42%]"
              />
            )}

            {/* Architectural left-to-right gradient scrim for crisp Bengali legibility */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(100deg, color-mix(in srgb, var(--dp-navy) 94%, #070b14) 0%, color-mix(in srgb, var(--dp-navy) 80%, #070b14) 38%, color-mix(in srgb, var(--dp-navy) 32%, transparent) 66%, rgba(8, 12, 24, 0.14) 100%)',
              }}
            />
            {/* Soft bottom & top editorial vignette */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(7, 11, 20, 0.18) 0%, transparent 26%, transparent 68%, rgba(7, 11, 20, 0.62) 100%)',
              }}
            />

            <div className="relative z-10 w-full px-5 py-8 sm:px-12 sm:py-14 lg:px-14 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center text-[#fbf7ee]">
              {/* Left Editorial Column */}
              <div className="lg:col-span-6 space-y-5 sm:space-y-6">
                <div className="flex items-center gap-2.5 text-[11px] sm:text-xs font-bold tracking-[0.16em] uppercase text-[#f0c775]">
                  <span className="inline-block w-7 h-[2px] bg-[#f0c775] rounded-full shrink-0" />
                  <span>বই, পাঠক ও চিন্তার এক নতুন ঠিকানা</span>
                </div>

                <h1
                  style={{ textWrap: 'balance' }}
                  className="font-serif-bn text-4xl sm:text-5xl lg:text-[3.55rem] font-bold leading-[1.15] tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.35)]"
                >
                  {settings.heroTitle}
                </h1>

                <p className="text-sm sm:text-base lg:text-[1.05rem] text-[#f4eee1]/92 max-w-xl leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,0.3)]">
                  {settings.heroSubtitle}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('bookshelf')}
                    className="btn-3d-gold inline-flex items-center gap-2 px-5 sm:px-6 py-3 rounded-xl text-white font-bold text-sm cursor-pointer whitespace-nowrap shadow-[0_10px_24px_-8px_rgba(201,138,46,0.65)]"
                  >
                    <Layers className="w-4 h-4" />
                    <span>৩ডি বইঘর দেখুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('library')}
                    className="inline-flex items-center gap-2 px-4 sm:px-6 py-3 rounded-xl border border-white/30 bg-white/12 backdrop-blur-md text-white font-semibold text-sm hover:bg-white/22 hover:border-white/50 transition cursor-pointer whitespace-nowrap"
                  >
                    <Library className="w-4 h-4 text-[#f0c775]" />
                    <span>লাইব্রেরি খুলুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('writer')}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-[#f7dca1] hover:text-white hover:bg-white/10 transition text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <PenTool className="w-4 h-4" />
                    <span>লেখক স্টুডিও</span>
                  </button>
                </div>

                {/* Quiet unboxed hairline KPI strip — single row on mobile */}
                <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-1.5 pt-4 border-t border-white/20 text-[11px] sm:text-xs text-white/85 tabular-nums">
                  <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                    <strong className="font-serif-bn text-base sm:text-lg text-white font-bold">
                      {books.length}
                    </strong>
                    <span>বই ও ই-বুক</span>
                  </span>
                  <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-[#f0c775]/75" aria-hidden="true" />
                  <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                    <strong className="font-serif-bn text-base sm:text-lg text-white font-bold">
                      {stories.length}
                    </strong>
                    <span>রচনা ও নোট</span>
                  </span>
                  <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-[#f0c775]/75" aria-hidden="true" />
                  <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                    <strong className="font-serif-bn text-base sm:text-lg text-white font-bold">
                      {mergedPdfCount}
                    </strong>
                    <span>পিডিএফ</span>
                  </span>
                </div>
              </div>

              {/* Right 3D Hardcover Showcase resting over warm sanctuary light */}
              <div className="lg:col-span-6 flex flex-col items-center lg:items-end justify-end self-end">
                {showcaseBooks.length > 0 ? (
                  <div className="relative w-full max-w-[395px] rounded-2xl border border-white/18 bg-black/22 backdrop-blur-sm px-4 sm:px-5 pt-5 pb-4 shadow-[0_24px_55px_-22px_rgba(0,0,0,0.72)]">
                    <div className="flex items-center justify-between gap-2 mb-3.5 text-[11px] font-semibold tracking-[0.1em] uppercase text-[#f0c775]">
                      <span>নির্বাচিত সংস্করণ</span>
                      <span className="text-white/75 normal-case tracking-normal">
                        প্রচ্ছদে ক্লিক করুন
                      </span>
                    </div>
                    <div className="flex items-end justify-center gap-3 sm:gap-4">
                      {showcaseBooks.map((bk, idx) => {
                        const isCenter = showcaseBooks.length === 1 || idx === 1;
                        return (
                          <button
                            key={bk.id}
                            type="button"
                            onClick={() => onOpenBook(bk)}
                            className={`book-3d-wrap cursor-pointer text-left transition-transform duration-300 hover:-translate-y-2 ${
                              isCenter ? 'z-20 scale-105 -translate-y-1.5' : 'z-10 opacity-95'
                            }`}
                            title={bk.title}
                          >
                            <div
                              className={`book-3d rounded-r-lg overflow-hidden bg-[var(--dp-navy)] border border-white/35 shadow-[0_18px_30px_-10px_rgba(0,0,0,0.65)] ${
                                isCenter
                                  ? 'w-26 sm:w-28 aspect-[2/3]'
                                  : 'w-20 sm:w-[86px] aspect-[2/3]'
                              }`}
                            >
                              <img
                                src={resolveBookCover(bk)}
                                alt={bk.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="h-[1px] w-4/5 mx-auto mt-3.5 bg-gradient-to-r from-transparent via-[#f0c775]/60 to-transparent" />
                  </div>
                ) : (
                  <div className="w-full max-w-sm rounded-2xl border border-white/25 bg-black/35 backdrop-blur-md p-6 text-center space-y-2.5 text-white">
                    <BookOpen className="w-9 h-9 mx-auto text-[#f0c775]" />
                    <p className="font-serif-bn font-bold text-lg">
                      মামার বই ৩ডি সংগ্রহশালা
                    </p>
                    <p className="text-xs text-white/80">
                      নতুন বই, ই-বুক, পিডিএফ ও সাহিত্য রচনা এখানে প্রদর্শিত হবে।
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3D Carousel Controls when Admin added Hero Stories */}
        {totalSlides > 1 && (
          <>
            <button
              type="button"
              onClick={() => setHeroIdx((p) => (p - 1 + totalSlides) % totalSlides)}
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[var(--dp-surface)]/90 border border-[var(--dp-border)] text-[var(--dp-heading)] items-center justify-center shadow-lg hover:scale-105 transition cursor-pointer"
              aria-label="আগের স্লাইড"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setHeroIdx((p) => (p + 1) % totalSlides)}
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[var(--dp-surface)]/90 border border-[var(--dp-border)] text-[var(--dp-heading)] items-center justify-center shadow-lg hover:scale-105 transition cursor-pointer"
              aria-label="পরের স্লাইড"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/25 backdrop-blur-xs">
              {Array.from({ length: totalSlides }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setHeroIdx(idx)}
                  aria-label={`স্লাইড ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    heroIdx === idx ? 'w-6 bg-[var(--dp-accent)]' : 'w-2 bg-white/60 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Collections Bento (Original MAMAR BOI Sections) */}
      <section className="space-y-5">
        <div className="flex items-end justify-between border-b border-[var(--dp-border)] pb-3">
          <div>
            <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
              COLLECTIONS
            </span>
            <h2 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] mt-0.5">
              সংগ্রহসমূহ
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer whitespace-nowrap"
          >
            সম্পূর্ণ লাইব্রেরি →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: New Publications & Bookshelf */}
          <button
            type="button"
            onClick={() => onNavigate('bookshelf')}
            className="tile-3d text-left p-5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] group cursor-pointer flex flex-col justify-between gap-3 min-h-[152px]"
          >
            <div className="flex items-start justify-between gap-2">
              <Icon3D icon={Layers} tone="gold" size="md" />
              <ArrowRight className="w-4 h-4 text-[var(--dp-accent)] shrink-0 mt-1 group-hover:translate-x-1 transition" />
            </div>
            <div className="space-y-1">
              <div className="font-serif-bn font-bold text-base sm:text-lg text-[var(--dp-heading)] leading-snug">
                নতুন প্রকাশনা ও বইঘর
              </div>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[var(--dp-muted)] truncate">উন্মুক্ত কাঠের ৩ডি তাক</span>
                <span className="font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] tabular-nums shrink-0">
                  {books.length}টি বই
                </span>
              </div>
            </div>
          </button>

          {/* Card 2: Free / Premium / PDF with direct filter triggers */}
          <div className="tile-3d p-5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] group flex flex-col justify-between gap-3 min-h-[152px]">
            <button
              type="button"
              onClick={() => (onNavigatePdf ? onNavigatePdf('all') : onNavigate('pdf'))}
              className="text-left space-y-3 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <Icon3D icon={FileText} tone="teal" size="md" />
                <ArrowRight className="w-4 h-4 text-[var(--dp-accent)] shrink-0 mt-1 group-hover:translate-x-1 transition" />
              </div>
              <div className="space-y-1">
                <div className="font-serif-bn font-bold text-base sm:text-lg text-[var(--dp-heading)] leading-snug">
                  ফ্রি ও প্রিমিয়াম PDF
                </div>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-[var(--dp-muted)] truncate">অনলাইনে পড়ুন ও ডাউনলোড</span>
                  <span className="font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] tabular-nums shrink-0">
                    {mergedPdfCount}টি ফাইল
                  </span>
                </div>
              </div>
            </button>
            <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--dp-border)]/70">
              {([
                { id: 'free', label: 'ফ্রি' },
                { id: 'premium', label: 'প্রিমিয়াম' },
                { id: 'all', label: 'পিডিএফ' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => (onNavigatePdf ? onNavigatePdf(tab.id) : onNavigate('pdf'))}
                  className="flex-1 px-2 py-1 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] hover:text-[var(--dp-heading)] text-[11px] font-bold text-[var(--dp-ink)] cursor-pointer transition"
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Card 3: Islamic & World Religions */}
          <button
            type="button"
            onClick={() => onNavigate('religions')}
            className="tile-3d text-left p-5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] group cursor-pointer flex flex-col justify-between gap-3 min-h-[152px]"
          >
            <div className="flex items-start justify-between gap-2">
              <Icon3D icon={Landmark} tone="olive" size="md" />
              <ArrowRight className="w-4 h-4 text-[var(--dp-accent)] shrink-0 mt-1 group-hover:translate-x-1 transition" />
            </div>
            <div className="space-y-1">
              <div className="font-serif-bn font-bold text-base sm:text-lg text-[var(--dp-heading)] leading-snug">
                ইসলামিক ও বিশ্বধর্ম
              </div>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[var(--dp-muted)] truncate">ইসলামিক বই ও ধর্মীয় নোট</span>
                <span className="font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] tabular-nums shrink-0">
                  {islamicCount + stories.filter((s) => s.kind === 'religion').length}টি সংগ্রহ
                </span>
              </div>
            </div>
          </button>

          {/* Card 4: Magazine & Literature (auto-opens magazine panel inside Library) */}
          <button
            type="button"
            onClick={() => (onOpenLibraryPanel ? onOpenLibraryPanel('mag') : onNavigate('library'))}
            className="tile-3d text-left p-5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] group cursor-pointer flex flex-col justify-between gap-3 min-h-[152px]"
          >
            <div className="flex items-start justify-between gap-2">
              <Icon3D icon={Compass} tone="indigo" size="md" />
              <ArrowRight className="w-4 h-4 text-[var(--dp-accent)] shrink-0 mt-1 group-hover:translate-x-1 transition" />
            </div>
            <div className="space-y-1">
              <div className="font-serif-bn font-bold text-base sm:text-lg text-[var(--dp-heading)] leading-snug">
                ম্যাগাজিন ও সাহিত্য
              </div>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[var(--dp-muted)] truncate">সাহিত্য ম্যাগাজিন ও সংখ্যা</span>
                <span className="font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] tabular-nums shrink-0">
                  {magCount > 0 ? `${magCount}টি সংখ্যা` : 'সব দেখুন'}
                </span>
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Original MAMAR BOI Popular Books Horizontal Strip (fc0–fc3 cards + floating 3D cover) */}
      {featuredBooks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between border-b border-[var(--dp-border)] pb-3">
            <div>
              <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                POPULAR
              </span>
              <h2 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] mt-0.5">
                জনপ্রিয় বই
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer whitespace-nowrap"
            >
              লাইব্রেরিতে সব →
            </button>
          </div>
          <div className="flex gap-4 overflow-x-auto scrollbar-none pt-10 pb-4 snap-x snap-proximity">
            {featuredBooks.slice(0, 10).map((book, i) => {
              const cardColors = ['#59673f', '#c98a2e', '#9b7f5e', '#0f6d6a'];
              const bg = cardColors[i % 4];
              return (
                <article
                  key={`pop-${book.id}`}
                  style={{ backgroundColor: bg }}
                  className="relative shrink-0 w-[240px] rounded-3xl pt-24 pb-4 px-4 text-[#fbf7ee] snap-start shadow-lg hover:-translate-y-1 transition flex flex-col justify-between"
                >
                  <div className="absolute left-3.5 right-3.5 -top-8 flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenBook(book)}
                      className="book-3d-wrap cursor-pointer shrink-0"
                    >
                      <div className="book-3d w-[86px] aspect-[2/3] rounded-r-md overflow-hidden bg-[var(--dp-navy)] border border-white/25">
                        <img
                          src={resolveBookCover(book)}
                          alt={book.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </button>
                    <span className="mt-10 px-2.5 py-1.5 rounded-xl bg-black/28 backdrop-blur-xs text-right tabular-nums leading-tight">
                      <small className="block text-[9px] opacity-90">দাম</small>
                      <b className="text-sm font-bold">
                        {book.price > 0 ? `৳ ${book.price}` : 'ফ্রি'}
                      </b>
                      {book.originalPrice && book.originalPrice > book.price && (
                        <s className="block text-[10px] opacity-80">৳ {book.originalPrice}</s>
                      )}
                    </span>
                  </div>

                  <div className="space-y-1 mt-6">
                    <h3 className="font-serif-bn font-bold text-base text-white line-clamp-1">
                      {book.title}
                    </h3>
                    <p className="text-xs text-white/90">
                      <VerifiedAuthor name={book.author} tickSize={13} />
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenBook(book)}
                    className="mt-3.5 w-full py-2 rounded-xl bg-white/95 text-[#101a36] text-xs font-bold hover:bg-white cursor-pointer"
                  >
                    দেখুন
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured 3D Books Grid */}
      {gridBooks.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b border-[var(--dp-border)] pb-3">
            <div>
              <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                BOOKSHOP
              </span>
              <h2 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] mt-0.5">
                জনপ্রিয় ও নির্বাচিত বই
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer whitespace-nowrap"
            >
              সব বই →
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10 pt-2">
            {gridBooks.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => onOpenBook(book)}
                className="book-3d-wrap text-left flex flex-col items-start cursor-pointer group"
              >
                <div className="w-full flex justify-center pb-3">
                  <div className="book-3d w-32 sm:w-36 aspect-[2/3] rounded-r-lg overflow-hidden bg-[var(--dp-navy)] border border-[var(--dp-border)]">
                    <img
                      src={resolveBookCover(book)}
                      alt={book.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="w-full pt-2 border-t border-[var(--dp-border)]">
                  <h3 className="font-serif-bn font-bold text-sm sm:text-base text-[var(--dp-heading)] line-clamp-1 group-hover:text-[var(--dp-accent-dark)] transition">
                    {book.title}
                  </h3>
                  <p className="text-xs text-[var(--dp-muted)] mt-0.5">
                    <VerifiedAuthor name={book.author} tickSize={13} />
                  </p>
                  <div className="flex items-baseline gap-2 mt-1.5 tabular-nums">
                    <span className="text-sm font-bold text-[var(--dp-heading)]">
                      {book.price > 0 ? `৳ ${book.price}` : 'ফ্রি'}
                    </span>
                    {book.originalPrice && book.originalPrice > book.price && (
                      <span className="text-xs text-[var(--dp-muted)] line-through">
                        ৳ {book.originalPrice}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Author Spotlight (Warm Editorial Card) */}
      <section className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center gap-6 shadow-[0_12px_30px_-18px_rgba(16,26,54,0.16)]">
        <img
          key={`avatar-card-${settings.assetVersion}-${avatarSrc.slice(0, 48)}`}
          src={avatarSrc || '/mamar-boi-logo.jpg'}
          alt={settings.authorName}
          className="w-24 h-24 rounded-2xl object-cover border-2 border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] shrink-0 shadow-md"
        />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <h2 className="font-serif-bn font-bold text-xl sm:text-2xl text-[var(--dp-heading)] truncate">
              {settings.authorName}
            </h2>
            <VerifiedTick size={19} />
          </div>
          <p className="text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
            {settings.authorTitle}
          </p>
          <p className="text-sm text-[var(--dp-muted)] leading-relaxed line-clamp-3 max-w-2xl">
            {settings.authorBio}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <UserCheck className="w-4 h-4 text-[var(--dp-accent)]" />
            <span>সম্পূর্ণ পরিচিতি</span>
          </button>
          {founderLinks.filter((l) => isSafeFounderLinkUrl(l.url)).length > 0 ? (
            founderLinks
              .filter((l) => isSafeFounderLinkUrl(l.url))
              .slice(0, 3)
              .map((l) => {
                const isMail = l.url.toLowerCase().startsWith('mailto:');
                const isYt = /youtube\.com|youtu\.be/i.test(l.url) || /youtube|ইউটিউব/i.test(l.label);
                return (
                  <a
                    key={l.id}
                    href={l.url}
                    target={isMail ? undefined : '_blank'}
                    rel={isMail ? undefined : 'noopener noreferrer'}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--dp-border)] hover:border-[var(--dp-accent)] text-xs font-semibold text-[var(--dp-heading)] transition whitespace-nowrap"
                    title={l.label}
                  >
                    {isMail ? (
                      <Mail className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                    ) : isYt ? (
                      <PlayCircle className="w-3.5 h-3.5 text-rose-600" />
                    ) : (
                      <Globe className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                    )}
                    <span className="max-w-[96px] truncate">{l.label}</span>
                  </a>
                );
              })
          ) : (
            <>
              {isSafeHttpUrl(settings.facebookUrl) && (
                <a
                  href={settings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl border border-[var(--dp-border)] hover:border-[var(--dp-accent)] transition"
                  aria-label="Facebook"
                >
                  <Globe className="w-4 h-4 text-[var(--dp-heading)]" />
                </a>
              )}
              {isSafeHttpUrl(settings.youtubeUrl) && (
                <a
                  href={settings.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl border border-[var(--dp-border)] hover:border-[var(--dp-accent)] transition"
                  aria-label="YouTube"
                >
                  <PlayCircle className="w-4 h-4 text-[var(--dp-heading)]" />
                </a>
              )}
            </>
          )}
        </div>
      </section>

      {/* Featured Literary Stories & PDFs */}
      {(featuredStories.length > 0 || featuredPdfs.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {featuredStories.length > 0 && (
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-end justify-between border-b border-[var(--dp-border)] pb-3">
                <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                  নির্বাচিত রচনা
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer"
                >
                  সব রচনা →
                </button>
              </div>
              <div className="divide-y divide-[var(--dp-border)] border-b border-[var(--dp-border)]">
                {featuredStories.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onOpenStory(st)}
                    className="w-full text-left py-4 hover:bg-[var(--dp-surface-alt)]/40 px-2 rounded-lg transition cursor-pointer flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] flex flex-wrap items-center gap-1.5">
                        <span>{st.religionName || st.category}</span>
                        <span>·</span>
                        <VerifiedAuthor name={st.author || settings.authorName} tickSize={12} />
                      </div>
                      <h3 className="font-serif-bn font-bold text-base text-[var(--dp-heading)] line-clamp-1">
                        {st.title}
                      </h3>
                      <p className="text-xs text-[var(--dp-muted)] line-clamp-2 leading-relaxed">
                        {st.excerpt}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--dp-muted)] shrink-0 mt-2" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {featuredPdfs.length > 0 && (
            <div className={`${featuredStories.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'} space-y-4`}>
              <div className="flex items-end justify-between border-b border-[var(--dp-border)] pb-3">
                <h2 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                  পিডিএফ পাঠাগার
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('pdf')}
                  className="text-xs font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer"
                >
                  সব PDF →
                </button>
              </div>
              <div className="space-y-3">
                {featuredPdfs.map((pdf) => (
                  <button
                    key={pdf.id}
                    type="button"
                    onClick={() => onOpenPdf(pdf)}
                    className="w-full card-3d-elevate text-left p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] flex items-center gap-3.5 cursor-pointer"
                  >
                    <div className="w-11 h-14 rounded-lg bg-[var(--dp-navy)] text-[var(--dp-accent)] flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-serif-bn font-bold text-sm text-[var(--dp-heading)] line-clamp-1">
                        {pdf.title}
                      </div>
                      <div className="text-xs text-[var(--dp-muted)] mt-0.5 flex flex-wrap items-center gap-1">
                        <VerifiedAuthor name={pdf.author} tickSize={12} />
                        <span>· {pdf.accessType === 'premium' ? 'প্রিমিয়াম কোড' : 'ফ্রি রিডার'}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Interactive Authors Strip (Click any author for full bio & published books) */}
      {authors.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[var(--dp-border)] pb-3">
            <div>
              <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                AUTHORS
              </span>
              <h2 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] mt-0.5">
                আমাদের লেখকরা
              </h2>
            </div>
            <span className="text-xs text-[var(--dp-muted)]">
              যেকোনো লেখকের নামে ক্লিক করে পরিচিতি ও বই দেখুন
            </span>
          </div>
          <div className="flex gap-4 overflow-x-auto scrollbar-none py-2">
            {authors.map((a) => {
              const authorBookCount = findBooksByAuthor(a.name, books).length;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedAuthor(a)}
                  aria-label={`${a.name} — লেখকের পরিচিতি ও বই দেখুন`}
                  className="tile-3d shrink-0 w-36 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] p-3.5 text-center space-y-2.5 cursor-pointer group"
                >
                  <div className="w-20 h-20 mx-auto rounded-full overflow-hidden border-2 border-[var(--dp-border)] group-hover:border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] shadow-sm transition">
                    {a.photo_url ? (
                      <img
                        src={a.photo_url}
                        alt={a.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-serif-bn font-bold text-xl text-[var(--dp-heading)]">
                        {a.name.slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[var(--dp-heading)] group-hover:text-[var(--dp-accent-dark)] flex items-center justify-center gap-1 transition">
                      <span className="truncate">{a.name}</span>
                      <VerifiedTick size={13} />
                    </div>
                    <div className="text-[11px] text-[var(--dp-muted)] tabular-nums">
                      {authorBookCount > 0 ? `${authorBookCount}টি বই · দেখুন` : 'পরিচিতি দেখুন'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Rich Reader Reviews & Testimonials */}
      {(() => {
        const allReviews = getHomeReaderReviews(testimonials, books);
        if (allReviews.length === 0) return null;
        const avgRating = (
          allReviews.reduce((acc, r) => acc + r.rating, 0) / allReviews.length
        ).toFixed(1);
        const filteredReviews = allReviews.filter((r) => {
          if (reviewFilter === 'books') return Boolean(r.bookId || r.bookTitle);
          if (reviewFilter === 'top') return r.rating === 5;
          return true;
        });
        const visibleReviews = showAllReviews ? filteredReviews : filteredReviews.slice(0, 6);

        return (
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--dp-border)] pb-3">
              <div>
                <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                  READER REVIEWS
                </span>
                <h2 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] mt-0.5">
                  পাঠকের মতামত ও রিভিউ
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--dp-heading)] tabular-nums">
                  <span className="inline-flex text-[var(--dp-accent)]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </span>
                  <span>{avgRating} / ৫</span>
                  <span className="text-[var(--dp-muted)] font-normal">
                    ({allReviews.length}টি রিভিউ)
                  </span>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)]">
                  {(
                    [
                      ['all', 'সব রিভিউ'],
                      ['books', 'বইভিত্তিক'],
                      ['top', '৫ স্টার'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setReviewFilter(id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition ${
                        reviewFilter === id
                          ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                          : 'text-[var(--dp-muted)] hover:text-[var(--dp-heading)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleReviews.map((tm) => {
                const matchedBook = tm.bookId
                  ? books.find((b) => b.id === tm.bookId)
                  : tm.bookTitle
                  ? books.find((b) =>
                      b.title.trim().toLowerCase().includes(tm.bookTitle!.trim().toLowerCase())
                    )
                  : undefined;

                return (
                  <article
                    key={tm.id}
                    className="surface-3d rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 flex flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-0.5 text-[var(--dp-accent)]">
                          {Array.from({ length: tm.rating }).map((_, i) => (
                            <Star key={i} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                        {tm.verifiedReader && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>যাচাইকৃত পাঠক</span>
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-[var(--dp-ink)] leading-relaxed font-serif-bn">
                        “{tm.quote}”
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[var(--dp-border)] flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-[var(--dp-heading)] truncate">{tm.name}</div>
                        <div className="text-[11px] text-[var(--dp-muted)] truncate">
                          {tm.role}
                          {tm.bookTitle ? ` · ${tm.bookTitle}` : ''}
                        </div>
                      </div>
                      {matchedBook && (
                        <button
                          type="button"
                          onClick={() => onOpenBook(matchedBook)}
                          className="text-[11px] font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          বই দেখুন →
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {filteredReviews.length > 6 && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setShowAllReviews((v) => !v)}
                  className="tile-3d inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] text-xs font-bold text-[var(--dp-heading)] cursor-pointer tabular-nums"
                >
                  <Eye className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                  <span>
                    {showAllReviews
                      ? 'রিভিউ তালিকা সংক্ষিপ্ত করুন'
                      : `আরও রিভিউ দেখুন (${filteredReviews.length - 6}টি আরও)`}
                  </span>
                </button>
              </div>
            )}
          </section>
        );
      })()}
      </div>

      {/* Founder Author Profile Modal (International Facebook / LinkedIn-style Profile) */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
          onClick={() => setProfileOpen(false)}
        >
          <div
            className="max-w-4xl w-full max-h-[92vh] overflow-y-auto rounded-3xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <FounderProfileView
              isModal
              founderProfile={founderProfile}
              founderLinks={founderLinks}
              founderPosts={founderPosts}
              books={books}
              settings={settings}
              sbSettings={sbSettings}
              user={user}
              onRequestSignIn={onRequestSignIn}
              onSelectBook={(bk) => {
                setProfileOpen(false);
                onOpenBook(bk);
              }}
              onClose={() => setProfileOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Selected Author Profile & Published Works Modal */}
      {selectedAuthor && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedAuthor(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedAuthor.name} — লেখকের পরিচিতি ও বই`}
            className="surface-3d max-w-2xl w-full max-h-[88vh] overflow-y-auto rounded-3xl border border-[var(--dp-accent)]/50 bg-[var(--dp-surface)] p-6 sm:p-7 space-y-5 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="লেখক পরিচিতি বন্ধ করুন"
              onClick={() => setSelectedAuthor(null)}
              className="absolute top-4 right-4 p-2 rounded-xl hover:bg-[var(--dp-surface-alt)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-4 pr-10">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] shrink-0 shadow-lg">
                {selectedAuthor.photo_url ? (
                  <img
                    src={selectedAuthor.photo_url}
                    alt={selectedAuthor.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-serif-bn font-bold text-2xl text-[var(--dp-heading)]">
                    {selectedAuthor.name.slice(0, 1)}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                  {selectedAuthor.role || 'নিবন্ধিত লেখক · মামার বই'}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <h3 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)] truncate">
                    {selectedAuthor.name}
                  </h3>
                  <VerifiedTick size={18} />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--dp-heading)]">লেখক পরিচিতি</div>
              <p className="text-sm text-[var(--dp-ink)] leading-relaxed whitespace-pre-line font-serif-bn">
                {selectedAuthor.bio?.trim() ||
                  `${selectedAuthor.name} — মামার বইয়ের সম্মানিত লেখক। তাঁর প্রকাশিত বই ও রচনাসমূহ নিচে দেখুন।`}
              </p>
            </div>

            {(() => {
              const links = parseAuthorLinks(selectedAuthor.link, selectedAuthor.links);
              if (links.length === 0) return null;
              return (
                <div className="flex flex-wrap gap-2">
                  {links.map((lk) => (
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
              );
            })()}

            {(() => {
              const authorBooks = findBooksByAuthor(selectedAuthor.name, books);
              const authorStories = findStoriesByAuthor(selectedAuthor.name, stories);
              const authorPdfs = findPdfsByAuthor(selectedAuthor.name, pdfs);

              return (
                <div className="space-y-5 pt-3 border-t border-[var(--dp-border)]">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-serif-bn font-bold text-base text-[var(--dp-heading)] tabular-nums">
                        লেখকের বইসমূহ ({authorBooks.length}টি)
                      </h4>
                      {authorBooks.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAuthor(null);
                            onNavigate('shop');
                          }}
                          className="text-xs font-semibold text-[var(--dp-accent-dark)] hover:underline cursor-pointer"
                        >
                          দোকানের সব বই দেখুন →
                        </button>
                      )}
                    </div>

                    {authorBooks.length === 0 ? (
                      <div className="p-4 rounded-2xl border border-dashed border-[var(--dp-border)] text-xs text-[var(--dp-muted)]">
                        এই লেখকের সরাসরি প্রকাশিত বই তালিকায় যুক্ত করার কাজ চলছে। উপরে তাঁর পরিচিতি ও লাইব্রেরির অন্যান্য বই দেখুন।
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {authorBooks.map((bk) => (
                          <button
                            key={`auth-bk-${bk.id}`}
                            type="button"
                            onClick={() => {
                              setSelectedAuthor(null);
                              onOpenBook(bk);
                            }}
                            className="tile-3d text-left p-3 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] flex items-center gap-3 cursor-pointer group"
                          >
                            <div className="book-3d w-12 aspect-[2/3] rounded-r-md overflow-hidden bg-[var(--dp-navy)] border border-black/15 shrink-0">
                              <img
                                src={resolveBookCover(bk)}
                                alt={bk.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-[10px] font-semibold text-[var(--dp-accent-dark)]">
                                {bk.category}
                              </div>
                              <div className="font-serif-bn font-bold text-sm text-[var(--dp-heading)] line-clamp-1 group-hover:text-[var(--dp-accent-dark)]">
                                {bk.title}
                              </div>
                              <div className="flex items-center justify-between gap-2 text-xs tabular-nums pt-0.5">
                                <span className="font-bold text-[var(--dp-heading)]">
                                  {bk.price > 0 ? `৳ ${bk.price}` : 'বিনামূল্যে'}
                                </span>
                                <span className="text-[11px] font-semibold text-[var(--dp-accent-dark)]">
                                  দেখুন ও অর্ডার →
                                </span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {authorStories.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-[var(--dp-heading)] tabular-nums">
                        রচনা ও প্রবন্ধ ({authorStories.length}টি)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {authorStories.slice(0, 4).map((st) => (
                          <button
                            key={`auth-st-${st.id}`}
                            type="button"
                            onClick={() => {
                              setSelectedAuthor(null);
                              onOpenStory(st);
                            }}
                            className="text-left p-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] cursor-pointer"
                          >
                            <div className="text-[10px] font-semibold text-[var(--dp-accent-dark)]">
                              {st.category}
                            </div>
                            <div className="font-serif-bn font-bold text-xs text-[var(--dp-heading)] line-clamp-1">
                              {st.title}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {authorPdfs.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-[var(--dp-heading)] tabular-nums">
                        পিডিএফ ও ই-বুক ({authorPdfs.length}টি)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {authorPdfs.slice(0, 4).map((pd) => (
                          <button
                            key={`auth-pd-${pd.id}`}
                            type="button"
                            onClick={() => {
                              setSelectedAuthor(null);
                              onOpenPdf(pd);
                            }}
                            className="text-left p-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] flex items-center gap-2.5 cursor-pointer"
                          >
                            <FileText className="w-4 h-4 text-[var(--dp-accent)] shrink-0" />
                            <div className="min-w-0">
                              <div className="font-serif-bn font-bold text-xs text-[var(--dp-heading)] line-clamp-1">
                                {pd.title}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
};
