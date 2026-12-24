import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Check,
  Crown,
  ExternalLink,
  Globe,
  GraduationCap,
  Heart,
  Mail,
  MessageCircle,
  PlayCircle,
  Share2,
  Sparkles,
  Target,
  UserCheck,
  X,
} from 'lucide-react';
import { Book, SiteSettings } from '../types/dhushor';
import {
  SupabaseFounderLink,
  SupabaseFounderPost,
  SupabaseFounderProfile,
  SupabaseSiteSettings,
} from '../lib/supabase';
import { isSafeHttpUrl, sanitizeWhatsappNumber, withAssetVersion } from '../lib/defaults';
import { isSafeFounderLinkUrl } from '../lib/founderLinks';
import { resolveBookCover } from '../lib/autoCover';
import { findBooksByAuthor } from '../lib/authors';
import { User } from '../lib/firebase';
import { shareContentItem } from '../lib/engagement';
import { VerifiedTick } from './Icon3D';
import { EngagementBar } from './EngagementBar';

interface FounderProfileViewProps {
  founderProfile?: SupabaseFounderProfile | null;
  founderLinks?: SupabaseFounderLink[];
  founderPosts?: SupabaseFounderPost[];
  books: Book[];
  settings: SiteSettings;
  sbSettings?: SupabaseSiteSettings;
  user?: User | null;
  onRequestSignIn?: () => void;
  onSelectBook?: (book: Book) => void;
  onClose?: () => void;
  isModal?: boolean;
}

export const FounderProfileView: React.FC<FounderProfileViewProps> = ({
  founderProfile,
  founderLinks = [],
  founderPosts = [],
  books,
  settings,
  sbSettings,
  user = null,
  onRequestSignIn,
  onSelectBook,
  onClose,
  isModal = false,
}) => {
  const [copied, setCopied] = useState(false);
  const [activePost, setActivePost] = useState<SupabaseFounderPost | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'books' | 'posts'>('overview');

  const founderName = founderProfile?.name?.trim() || settings.authorName || 'শাহ সাব্বির';
  const designationBn =
    founderProfile?.designation?.trim() ||
    settings.authorTitle ||
    'প্রতিষ্ঠাতা ও প্রধান লেখক, মামার বই';
  const designationEn =
    founderProfile?.designation_en?.trim() || 'Founder & Chief Author · MAMAR BOI';
  const shortBio = founderProfile?.short_bio?.trim() || '';
  const fullBio = founderProfile?.bio?.trim() || settings.authorBio || '';
  const coverUrl =
    (founderProfile?.cover_url && isSafeHttpUrl(founderProfile.cover_url)
      ? founderProfile.cover_url
      : '') ||
    (settings.heroBannerUrl &&
    isSafeHttpUrl(settings.heroBannerUrl) &&
    !settings.heroBannerUrl.includes('20261007_144535.png')
      ? withAssetVersion(settings.heroBannerUrl, settings.assetVersion)
      : '/hero-library-sanctuary.jpg');

  const avatarUrl =
    (founderProfile?.photo_url && isSafeHttpUrl(founderProfile.photo_url)
      ? founderProfile.photo_url
      : '') ||
    withAssetVersion(settings.authorAvatarUrl, settings.assetVersion) ||
    '/mamar-boi-logo.jpg';

  const waNumber = sanitizeWhatsappNumber(
    sbSettings?.whatsapp || settings.whatsappNumber || ''
  );

  const founderBooks = findBooksByAuthor(founderName, books);
  const safeLinks = founderLinks.filter((l) => isSafeFounderLinkUrl(l.url));
  const extraCards = [
    {
      label: 'ভিশন ও লক্ষ্য',
      text: founderProfile?.vision,
      icon: Target,
    },
    {
      label: 'মিশন ও কার্যক্রম',
      text: founderProfile?.mission,
      icon: Briefcase,
    },
    {
      label: 'শিক্ষা ও পটভূমি',
      text: founderProfile?.education,
      icon: GraduationCap,
    },
    {
      label: 'সাহিত্যিক আগ্রহ ও অর্জন',
      text: founderProfile?.interests,
      icon: Award,
    },
  ].filter((c) => c.text && c.text.trim());

  const handleShareProfile = async () => {
    const res = await shareContentItem({
      title: `${founderName} — প্রতিষ্ঠাতা, মামার বই`,
      author: founderName,
      summary: shortBio || fullBio.slice(0, 140),
      kindLabel: 'প্রতিষ্ঠাতা পরিচিতি',
    });
    if (res !== 'failed') {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      className={`rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] overflow-hidden shadow-xl ${
        isModal ? 'w-full' : ''
      }`}
    >
      {/* 1. FACEBOOK / LINKEDIN-STYLE FULL-WIDTH CRISP COVER BANNER (zero blur / zero washed opacity) */}
      <div className="relative w-full h-48 sm:h-64 md:h-[296px] bg-[#101a36] overflow-hidden">
        <img
          src={coverUrl}
          alt={`${founderName} কভার ছবি`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top"
        />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 via-black/10 to-transparent pointer-events-none" />

        {onClose && (
          <button
            type="button"
            aria-label="প্রোফাইল বন্ধ করুন"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer transition border border-white/25"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 2. IDENTITY BAR WITH OVERLAPPING AVATAR (Facebook / LinkedIn Layout) */}
      <div className="px-5 sm:px-8 pb-5 border-b border-[var(--dp-border)] bg-[var(--dp-surface)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-14 sm:-mt-16 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            {/* Overlapping Avatar */}
            <div className="relative shrink-0 w-28 h-28 sm:w-36 sm:h-36 rounded-2xl sm:rounded-3xl overflow-hidden border-4 border-[var(--dp-surface)] bg-[#101a36] shadow-2xl ring-2 ring-[var(--dp-accent)]/60">
              <img
                src={avatarUrl}
                alt={founderName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>

            <div className="pb-1 sm:pt-16 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-serif-bn text-2xl sm:text-3xl font-bold text-[var(--dp-heading)] leading-tight">
                  {founderName}
                </h3>
                <VerifiedTick size={21} />
              </div>
              <p className="text-sm font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                {designationBn}
              </p>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--dp-muted)]">
                <Crown className="w-3.5 h-3.5 text-[#c79538]" />
                <span>{designationEn}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--dp-muted)] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>যাচাইকৃত প্রতিষ্ঠাতা</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{founderBooks.length}টি প্রকাশিত বই</span>
                {founderPosts.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{founderPosts.length}টি লেখা</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pb-1">
            {waNumber && (
              <a
                href={`https://wa.me/${waNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            )}
            {isSafeHttpUrl(founderProfile?.contact_url || '') && (
              <a
                href={founderProfile!.contact_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-3d-gold inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold"
              >
                <span>যোগাযোগ করুন</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button
              type="button"
              onClick={handleShareProfile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] text-xs font-bold text-[var(--dp-heading)] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>শেয়ার</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Short Bio + Social Links Bar */}
        {(shortBio ||
          safeLinks.length > 0 ||
          isSafeHttpUrl(settings.facebookUrl) ||
          isSafeHttpUrl(settings.youtubeUrl) ||
          settings.email) && (
          <div className="mt-4 space-y-3">
            {shortBio && (
              <p className="text-sm text-[var(--dp-ink)] leading-relaxed max-w-3xl">
                {shortBio}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {safeLinks.map((l) => {
                const isMail = l.url.toLowerCase().startsWith('mailto:');
                const isYt = /youtube\.com|youtu\.be/i.test(l.url) || /youtube|ইউটিউব/i.test(l.label);
                return (
                  <a
                    key={l.id}
                    href={l.url}
                    target={isMail ? undefined : '_blank'}
                    rel={isMail ? undefined : 'noopener noreferrer'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] text-xs font-semibold text-[var(--dp-heading)]"
                  >
                    {isMail ? (
                      <Mail className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                    ) : isYt ? (
                      <PlayCircle className="w-3.5 h-3.5 text-rose-600" />
                    ) : (
                      <Globe className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                    )}
                    <span>{l.label}</span>
                    {!isMail && <ExternalLink className="w-3 h-3 opacity-60" />}
                  </a>
                );
              })}
              {safeLinks.length === 0 && isSafeHttpUrl(settings.facebookUrl) && (
                <a
                  href={settings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] text-xs font-semibold text-[var(--dp-heading)]"
                >
                  <Globe className="w-3.5 h-3.5 text-sky-600" />
                  <span>ফেসবুক পেজ</span>
                </a>
              )}
              {safeLinks.length === 0 && isSafeHttpUrl(settings.youtubeUrl) && (
                <a
                  href={settings.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] text-xs font-semibold text-[var(--dp-heading)]"
                >
                  <PlayCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>ইউটিউব চ্যানেল</span>
                </a>
              )}
              {settings.email && (
                <a
                  href={`mailto:${settings.email}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] text-xs font-semibold text-[var(--dp-heading)]"
                >
                  <Mail className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                  <span>{settings.email}</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* Navigation Tabs (Facebook / LinkedIn style) */}
        <div className="flex items-center gap-1 border-t border-[var(--dp-border)] mt-5 pt-2 -mb-5 overflow-x-auto">
          {[
            { id: 'overview', label: 'পরিচিতি ও বিস্তারিত' },
            { id: 'books', label: `প্রকাশিত বই (${founderBooks.length})` },
            ...(founderPosts.length > 0
              ? [{ id: 'posts', label: `লেখা ও পোস্ট (${founderPosts.length})` }]
              : []),
          ].map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setActiveTab(tb.id as 'overview' | 'books' | 'posts')}
              className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap cursor-pointer transition ${
                activeTab === tb.id
                  ? 'border-[var(--dp-accent)] text-[var(--dp-heading)]'
                  : 'border-transparent text-[var(--dp-muted)] hover:text-[var(--dp-heading)]'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. PROFILE BODY CONTENT */}
      <div className="p-5 sm:p-8 bg-[var(--dp-bg)]/60 space-y-6">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Main Column */}
            <div className="lg:col-span-7 space-y-5">
              {founderProfile?.message && (
                <section className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-2.5 shadow-sm">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                    <Sparkles className="w-4 h-4" />
                    <span>পাঠকদের প্রতি স্বাগতম বার্তা</span>
                  </div>
                  <p className="text-sm text-[var(--dp-ink)] leading-[1.85] whitespace-pre-line font-serif-bn">
                    {founderProfile.message}
                  </p>
                </section>
              )}

              {fullBio && (
                <section className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-2.5 shadow-sm">
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--dp-heading)]">
                    <UserCheck className="w-4 h-4 text-[var(--dp-accent)]" />
                    <span>সম্পর্কে (About)</span>
                  </div>
                  <p className="text-sm text-[var(--dp-ink)] leading-[1.85] whitespace-pre-line">
                    {fullBio}
                  </p>
                </section>
              )}

              {/* Highlighted Books Preview */}
              {founderBooks.length > 0 && (
                <section className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-[var(--dp-heading)]">
                      <BookOpen className="w-4 h-4 text-[var(--dp-accent)]" />
                      <span>প্রকাশিত বইসমূহ ({founderBooks.length})</span>
                    </div>
                    {founderBooks.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('books')}
                        className="text-xs font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer"
                      >
                        সব দেখুন →
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {founderBooks.slice(0, 4).map((fb) => (
                      <button
                        key={fb.id}
                        type="button"
                        onClick={() => {
                          onClose?.();
                          onSelectBook?.(fb);
                        }}
                        className="tile-3d text-left p-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] flex items-center gap-3 cursor-pointer"
                      >
                        <img
                          src={resolveBookCover(fb)}
                          alt={fb.title}
                          className="w-12 h-16 rounded-md object-cover shrink-0 shadow"
                        />
                        <div className="min-w-0">
                          <div className="font-serif-bn font-bold text-xs text-[var(--dp-heading)] line-clamp-2">
                            {fb.title}
                          </div>
                          <div className="text-[11px] font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] mt-1 tabular-nums">
                            {fb.price > 0 ? `৳ ${fb.price}` : 'বিনামূল্যে'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Right Rail (LinkedIn Highlights Cards) */}
            <div className="lg:col-span-5 space-y-4">
              {extraCards.length > 0 ? (
                extraCards.map((blk) => {
                  const Icon = blk.icon;
                  return (
                    <section
                      key={blk.label}
                      className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-2 shadow-sm"
                    >
                      <div className="flex items-center gap-2 text-xs font-bold text-[var(--dp-heading)]">
                        <Icon className="w-4 h-4 text-[var(--dp-accent)] shrink-0" />
                        <span>{blk.label}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--dp-ink)] leading-relaxed whitespace-pre-line">
                        {blk.text}
                      </p>
                    </section>
                  );
                })
              ) : (
                <section className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3 shadow-sm">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--dp-heading)]">
                    <Heart className="w-4 h-4 text-rose-500" />
                    <span>মামার বই পরিচিতি</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--dp-ink)] leading-relaxed">
                    মামার বই হলো বাংলা সাহিত্য, ইসলামিক জ্ঞান, ই-বুক, পিডিএফ পাঠাগার ও নবীন লেখকদের জন্য নির্মিত একটি আধুনিক ডিজিটাল প্রকাশনা ও পঠন প্ল্যাটফর্ম।
                  </p>
                </section>
              )}

              {founderPosts.length > 0 && (
                <section className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--dp-heading)]">সাম্প্রতিক লেখা</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('posts')}
                      className="text-[11px] font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer"
                    >
                      সব লেখা →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {founderPosts.slice(0, 3).map((fp) => (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => setActivePost(fp)}
                        className="w-full text-left p-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] cursor-pointer transition"
                      >
                        <div className="font-serif-bn font-bold text-xs text-[var(--dp-heading)] line-clamp-1">
                          {fp.title}
                        </div>
                        {fp.body && (
                          <div className="text-[11px] text-[var(--dp-muted)] line-clamp-1 mt-0.5">
                            {fp.body}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        )}

        {activeTab === 'books' && (
          <div className="space-y-4">
            <h4 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
              {founderName}-এর প্রকাশিত বইসমূহ ({founderBooks.length}টি)
            </h4>
            {founderBooks.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
                এখনো কোনো বই যুক্ত করা হয়নি।
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {founderBooks.map((fb) => (
                  <button
                    key={fb.id}
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onSelectBook?.(fb);
                    }}
                    className="tile-3d text-left rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-3 space-y-2.5 cursor-pointer hover:border-[var(--dp-accent)]"
                  >
                    <div className="aspect-[2/3] rounded-lg overflow-hidden bg-[var(--dp-navy)] border border-black/10">
                      <img
                        src={resolveBookCover(fb)}
                        alt={fb.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <div className="font-serif-bn font-bold text-xs text-[var(--dp-heading)] line-clamp-1">
                        {fb.title}
                      </div>
                      <div className="text-[11px] font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] tabular-nums">
                        {fb.price > 0 ? `৳ ${fb.price}` : 'বিনামূল্যে'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'posts' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {founderPosts.map((fp) => (
              <article
                key={fp.id}
                className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 flex flex-col justify-between gap-3 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setActivePost(fp)}
                  className="text-left space-y-2 cursor-pointer"
                >
                  {fp.image_url && isSafeHttpUrl(fp.image_url) && (
                    <img
                      src={fp.image_url}
                      alt={fp.title}
                      className="w-full h-40 object-cover rounded-xl"
                    />
                  )}
                  {fp.category && (
                    <div className="text-[10px] font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                      {fp.category}
                    </div>
                  )}
                  <h5 className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                    {fp.title}
                  </h5>
                  {fp.body && (
                    <p className="text-xs text-[var(--dp-muted)] line-clamp-3 leading-relaxed">
                      {fp.body}
                    </p>
                  )}
                </button>
                <div className="pt-2 border-t border-[var(--dp-border)]/70">
                  <EngagementBar
                    targetType="story"
                    targetId={`founder_${fp.id}`}
                    title={fp.title}
                    author={founderName}
                    summary={fp.body?.slice(0, 140)}
                    kindLabel={fp.category || 'রচনা'}
                    user={user}
                    onRequestSignIn={onRequestSignIn}
                    variant="compact"
                    onOpenCommentsExternal={() => setActivePost(fp)}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Founder Post Reader Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActivePost(null)}
        >
          <div
            className="max-w-2xl w-full max-h-[88vh] overflow-y-auto rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActivePost(null)}
              className="absolute top-4 right-4 p-2 rounded-xl hover:bg-[var(--dp-surface-alt)] cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="space-y-1 pr-10">
              <div className="text-xs font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                {founderName} · {activePost.category || 'রচনা'}
              </div>
              <h4 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)]">
                {activePost.title}
              </h4>
            </div>
            {activePost.image_url && isSafeHttpUrl(activePost.image_url) && (
              <img
                src={activePost.image_url}
                alt={activePost.title}
                className="w-full max-h-72 object-cover rounded-2xl"
              />
            )}
            <p className="text-sm text-[var(--dp-ink)] leading-[1.9] whitespace-pre-line font-serif-bn">
              {activePost.body}
            </p>
            <div className="pt-3 border-t border-[var(--dp-border)]">
              <EngagementBar
                targetType="story"
                targetId={`founder_${activePost.id}`}
                title={activePost.title}
                author={founderName}
                summary={activePost.body?.slice(0, 140)}
                kindLabel={activePost.category || 'রচনা'}
                user={user}
                onRequestSignIn={onRequestSignIn}
                variant="full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
