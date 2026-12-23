import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Crown,
  ExternalLink,
  Eye,
  Feather,
  Flame,
  Globe,
  Landmark,
  Layers,
  MessageCircle,
  Send,
  Sparkles,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { Book, SiteSettings } from '../types/dhushor';
import {
  getSupabaseAudioThumbUrl,
  getSupabaseAudioUrl,
  mapSupabaseBook,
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
  SupabaseSiteSettings,
  SupabaseWriter,
} from '../lib/supabase';
import { isSafeHttpUrl, sanitizeWhatsappNumber } from '../lib/defaults';
import { isBookPopular } from '../lib/popularBooks';
import { resolveBookCover } from '../lib/autoCover';
import { User } from '../lib/firebase';
import { EngagementTargetType } from '../lib/engagement';
import { Icon3D, VerifiedAuthor, VerifiedTick } from './Icon3D';
import { EngagementBar } from './EngagementBar';

export type ClassicPanelId =
  | null
  | 'series'
  | 'sb_pdf'
  | 'mag'
  | 'muslim'
  | 'pop'
  | 'hard'
  | 'world'
  | 'authors'
  | 'contrib'
  | 'ancient'
  | 'emerging'
  | 'exchange'
  | 'community'
  | 'best'
  | 'joint'
  | 'kafela'
  | 'listen'
  | 'islaudio'
  | 'founder'
  | 'write'
  | 'mw';

interface ClassicLibraryPanelsProps {
  activePanel: ClassicPanelId;
  onClose: () => void;
  allBooks?: Book[];
  rawBooks: SupabaseBookRaw[];
  authors: SupabaseAuthor[];
  writers: SupabaseWriter[];
  contribs: SupabaseContrib[];
  audioTracks: SupabaseAudioTrack[];
  jointBooks?: SupabaseJointBook[];
  blogPosts: SupabaseCommunityPost[];
  exchangePosts: SupabaseCommunityPost[];
  bestPosts?: SupabaseBestPost[];
  founderProfile?: SupabaseFounderProfile | null;
  founderLinks?: SupabaseFounderLink[];
  founderPosts?: SupabaseFounderPost[];
  settings: SiteSettings;
  sbSettings?: SupabaseSiteSettings;
  onSelectBook?: (book: Book) => void;
  user?: User | null;
  onRequestSignIn?: () => void;
}

const PANEL_TITLES: Record<Exclude<ClassicPanelId, null>, string> = {
  series: 'সিরিজ লাইব্রেরি',
  sb_pdf: 'পিডিএফ ও ই-বুক লাইব্রেরি',
  mag: 'ম্যাগাজিন লাইব্রেরি',
  muslim: 'মুসলিম লাইব্রেরি',
  pop: 'জনপ্রিয় বই লাইব্রেরি',
  hard: 'প্রিমিয়াম হার্ডকাভার লাইব্রেরি',
  world: 'বিশ্ব লাইব্রেরি',
  authors: 'লেখকদের পরিচিতি',
  contrib: 'লেখকদের অবদান',
  ancient: 'প্রাচীন লেখকদের অবদান',
  emerging: 'আমাদের নবীন লেখকরা',
  exchange: 'বিনিময়',
  community: 'ব্লগ কমিউনিটি',
  best: 'বর্তমান অনলাইনের সেরা লেখা',
  joint: 'যৌথ বই আহ্বান',
  kafela: 'ইলাল্লাহ কাফেলা',
  listen: 'এবার একটু অডিও শুনি',
  islaudio: 'ইসলামিক অডিও শুনো',
  founder: 'প্রতিষ্ঠাতা পরিচিতি',
  write: 'লেখকের আবেদন',
  mw: 'ম্যাগাজিনে লেখা পাঠাও',
};

interface PublicAuthorProfile {
  name: string;
  photoUrl?: string;
  role?: string;
  badge?: string;
  bio?: string;
  notable?: string;
  links: Array<{ label: string; url: string }>;
}

function parseLinks(link?: string, linksRaw?: string): Array<{ label: string; url: string }> {
  const out: Array<{ label: string; url: string }> = [];
  if (link && isSafeHttpUrl(link)) out.push({ label: 'প্রোফাইল লিংক', url: link });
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
          if (isSafeHttpUrl(String(v || ''))) out.push({ label: k, url: String(v) });
        }
      }
    } catch {
      linksRaw
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter((s) => isSafeHttpUrl(s))
        .forEach((u, i) => out.push({ label: `লিংক ${i + 1}`, url: u }));
    }
  }
  const seen = new Set<string>();
  return out.filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

export const ClassicLibraryPanels: React.FC<ClassicLibraryPanelsProps> = ({
  activePanel,
  onClose,
  allBooks = [],
  rawBooks,
  authors,
  writers,
  contribs,
  audioTracks,
  jointBooks = [],
  blogPosts,
  exchangePosts,
  bestPosts = [],
  founderProfile,
  founderLinks = [],
  founderPosts = [],
  settings,
  sbSettings,
  onSelectBook,
  user = null,
  onRequestSignIn,
}) => {
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formSent, setFormSent] = useState(false);

  const [authorModal, setAuthorModal] = useState<PublicAuthorProfile | null>(null);
  const [jointModal, setJointModal] = useState<SupabaseJointBook | null>(null);
  const [postModal, setPostModal] = useState<{
    targetType: EngagementTargetType;
    targetId: string;
    title: string;
    subtitle?: string;
    body: string;
    image?: string;
  } | null>(null);
  const [founderBookIdx, setFounderBookIdx] = useState(0);

  if (!activePanel) return null;

  const filterBooks = (panel: ClassicPanelId): Book[] => {
    let matched: SupabaseBookRaw[] = [];
    switch (panel) {
      case 'series':
        matched = rawBooks.filter((b) => Boolean(b.series));
        break;
      case 'sb_pdf':
        matched = rawBooks.filter((b) => b.type === 'pdf' || b.type === 'ebook');
        break;
      case 'mag':
        matched = rawBooks.filter((b) => b.type === 'mag');
        break;
      case 'muslim':
        matched = rawBooks.filter((b) => Boolean(b.muslim));
        break;
      case 'pop':
        matched = rawBooks.filter((b) =>
          isBookPopular(mapSupabaseBook(b), settings.popularBookIds)
        );
        break;
      case 'hard':
        matched = rawBooks.filter((b) => b.type === 'hard');
        break;
      case 'ancient':
        matched = rawBooks.filter(
          (b) =>
            Boolean(b.era && b.era !== 'modern') ||
            (b.category && (b.category.includes('প্রাচীন') || b.category.includes('ক্লাসিক')))
        );
        break;
      case 'world':
        matched = rawBooks;
        break;
      default:
        matched = [];
    }
    return matched.map(mapSupabaseBook);
  };

  const isBookPanel = [
    'series',
    'sb_pdf',
    'mag',
    'muslim',
    'pop',
    'hard',
    'world',
    'ancient',
  ].includes(activePanel);

  const filteredBooks = isBookPanel ? filterBooks(activePanel) : [];

  const filteredAudio =
    activePanel === 'islaudio'
      ? audioTracks.filter((a) => a.section === 'islaudio' || a.section === 'islamic')
      : activePanel === 'listen'
      ? audioTracks.filter((a) => a.section !== 'islaudio' && a.section !== 'islamic')
      : [];

  const waNumber = sanitizeWhatsappNumber(sbSettings?.whatsapp || settings.whatsappNumber || '');

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = activePanel === 'write' ? 'লেখকের আবেদন' : 'ম্যাগাজিনে লেখা পাঠানো';
    const text = [
      `আসসালামু আলাইকুম, ${subject} (মামার বই):`,
      `নাম: ${formName}`,
      formPhone ? `ফোন: ${formPhone}` : '',
      formTitle ? `শিরোনাম/বিষয়: ${formTitle}` : '',
      `বিবরণ: ${formBody}`,
    ]
      .filter(Boolean)
      .join('\n');
    setFormSent(true);
    if (waNumber) {
      window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  };

  // Founder synthesized profile + books (classic founderView parity)
  const founderName = founderProfile?.name || settings.authorName || 'শাহ সাব্বির';
  const founderDesig = founderProfile?.designation || settings.authorTitle || 'লেখক, কবি ও প্রতিষ্ঠাতা';
  const founderDesigEn = founderProfile?.designation_en || 'Founder, MAMAR BOI';
  const founderPhoto = founderProfile?.photo_url || settings.authorAvatarUrl || '/mamar-boi-logo.jpg';
  const founderCover = founderProfile?.cover_url || settings.heroBannerUrl;
  const founderBio = founderProfile?.bio || settings.authorBio;
  const founderBooks = (allBooks.length > 0 ? allBooks : rawBooks.map(mapSupabaseBook)).filter((b) =>
    b.author.toLowerCase().includes(founderName.trim().toLowerCase()) ||
    b.author.includes('শাহ সাব্বির')
  );
  const activeFounderBook = founderBooks[founderBookIdx % Math.max(1, founderBooks.length)];

  return (
    <section className="surface-3d rounded-3xl border border-[var(--dp-accent)]/45 bg-[var(--dp-surface)] p-5 sm:p-7 shadow-lg space-y-6">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3.5">
        <div>
          <span className="text-[11px] font-bold tracking-wider uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
            মামার বই লাইব্রেরি বিভাগ
          </span>
          <h3 className="font-serif-bn text-xl sm:text-2xl font-bold text-[var(--dp-heading)]">
            {PANEL_TITLES[activePanel]}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormSent(false);
            onClose();
          }}
          className="btn-3d inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] text-xs font-bold cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
          <span>বন্ধ করুন</span>
        </button>
      </div>

      {/* Book Libraries */}
      {isBookPanel &&
        (filteredBooks.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--dp-muted)] border border-dashed border-[var(--dp-border)] rounded-2xl">
            এই বিভাগে এখনো কোনো বই যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {filteredBooks.map((bk) => (
              <button
                key={bk.id}
                type="button"
                onClick={() => onSelectBook?.(bk)}
                className="book-3d-wrap text-left cursor-pointer space-y-2.5 group"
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
                  <div className="font-serif-bn font-bold text-sm text-[var(--dp-heading)] line-clamp-1 group-hover:text-[var(--dp-accent-dark)]">
                    {bk.title}
                  </div>
                  <div className="text-xs text-[var(--dp-muted)]">
                    <VerifiedAuthor name={bk.author} tickSize={12} />
                  </div>
                  <div className="text-xs font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] tabular-nums">
                    {bk.price > 0 ? `৳ ${bk.price}` : 'ফ্রি'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ))}

      {/* Authors Panel (লেখকদের পরিচিতি — Clickable 3D Cards & Profile Modal) */}
      {activePanel === 'authors' &&
        (authors.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--dp-muted)]">
            লেখকদের তালিকা এখনো লোড হয়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {authors.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() =>
                  setAuthorModal({
                    name: a.name,
                    photoUrl: a.photo_url,
                    role: a.role || 'নিবন্ধিত লেখক · মামার বই',
                    badge: a.verified ? 'ভেরিফাইড লেখক' : 'লেখক',
                    bio: a.bio || 'মামার বইয়ের সম্মানিত লেখক।',
                    links: parseLinks(a.link, a.links),
                  })
                }
                className="tile-3d text-left p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] flex items-start gap-3.5 cursor-pointer"
              >
                <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[var(--dp-accent)]/50 bg-[var(--dp-surface-alt)] shrink-0 shadow">
                  {a.photo_url ? (
                    <img src={a.photo_url} alt={a.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-serif-bn font-bold text-xl text-[var(--dp-heading)]">
                      {a.name.slice(0, 1)}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)] flex items-center gap-1.5">
                    <span className="truncate">{a.name}</span>
                    <VerifiedTick size={15} />
                  </div>
                  {a.role && (
                    <div className="text-[11px] font-semibold text-[var(--dp-accent-dark)] truncate">
                      {a.role}
                    </div>
                  )}
                  {a.bio && (
                    <p className="text-xs text-[var(--dp-muted)] line-clamp-2 leading-relaxed">
                      {a.bio}
                    </p>
                  )}
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] pt-0.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>পূর্ণ পরিচিতি ও বই দেখুন</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ))}

      {/* Emerging Writers Panel (Clickable 3D Cards + Profile Modal) */}
      {activePanel === 'emerging' &&
        (writers.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--dp-muted)]">
            আমাদের নবীন লেখকদের প্রোফাইল এখানে দেখা যাবে।
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {writers.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() =>
                  setAuthorModal({
                    name: w.name,
                    photoUrl: w.photo_url,
                    role: w.genres ? `নবীন লেখক · ${w.genres}` : 'নবীন লেখক · মামার বই',
                    badge: 'আমাদের নবীন লেখক',
                    bio: w.bio || w.intro || 'উদীয়মান নবীন সাহিত্যিক।',
                    notable: w.works_count ? `প্রকাশিত রচনা: ${w.works_count}টি` : undefined,
                    links: [],
                  })
                }
                className="tile-3d text-left p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] flex items-start gap-3.5 cursor-pointer"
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
                  <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)] flex items-center gap-1.5">
                    <span className="truncate">{w.name}</span>
                    <VerifiedTick size={15} />
                  </div>
                  {w.genres && (
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {w.genres}
                    </div>
                  )}
                  {(w.intro || w.bio) && (
                    <p className="text-xs text-[var(--dp-muted)] line-clamp-2 leading-relaxed">
                      {w.intro || w.bio}
                    </p>
                  )}
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--dp-accent-dark)] pt-0.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>পূর্ণ প্রোফাইল দেখুন</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ))}

      {/* Author Contributions Panel (Clickable 3D Author Showcase) */}
      {activePanel === 'contrib' &&
        (contribs.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--dp-muted)]">
            এখনো কোনো লেখকের অবদান যুক্ত হয়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {contribs.map((c) => {
              const coverSrc = resolveBookCover({
                id: c.id,
                title: c.book_title || 'অবদান',
                author: c.author_name || 'লেখক',
                coverUrl: c.book_cover,
              });
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setAuthorModal({
                      name: c.author_name || 'লেখক',
                      photoUrl: c.author_photo || c.book_cover,
                      role: c.role || 'বিশেষ অবদান · মামার বই',
                      badge: c.badge || 'অবদানকারী লেখক',
                      bio: c.bio || '',
                      notable: c.notable || (c.book_title ? `গ্রন্থ: ${c.book_title}` : undefined),
                      links: isSafeHttpUrl(c.book_link || '')
                        ? [{ label: 'বইটি দেখুন', url: c.book_link! }]
                        : [],
                    })
                  }
                  className="tile-3d text-left p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] flex items-start gap-4 cursor-pointer"
                >
                  <img
                    src={coverSrc}
                    alt={c.book_title || c.author_name || ''}
                    className="w-16 h-24 rounded-xl object-cover border border-black/15 shadow shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {c.badge && (
                      <span className="inline-block px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                        {c.badge}
                      </span>
                    )}
                    <h4 className="font-serif-bn font-bold text-base text-[var(--dp-heading)] line-clamp-1">
                      {c.book_title || c.author_name}
                    </h4>
                    {c.author_name && (
                      <div className="text-xs font-medium text-[var(--dp-muted)] flex items-center gap-1.5">
                        {c.author_photo && (
                          <img
                            src={c.author_photo}
                            alt=""
                            className="w-5 h-5 rounded-full object-cover border border-[var(--dp-accent)]"
                          />
                        )}
                        <VerifiedAuthor name={c.author_name} tickSize={12} />
                      </div>
                    )}
                    {(c.bio || c.notable) && (
                      <p className="text-xs text-[var(--dp-muted)] line-clamp-2">
                        {c.bio || c.notable}
                      </p>
                    )}
                    <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--dp-accent-dark)]">
                      <Eye className="w-3.5 h-3.5" />
                      <span>লেখকের পরিচিতি দেখুন</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ))}

      {/* Joint Books Call (যৌথ বই আহ্বান) */}
      {activePanel === 'joint' &&
        (jointBooks.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--dp-muted)] border border-dashed border-[var(--dp-border)] rounded-2xl">
            এখনো কোনো যৌথ বইয়ের আহ্বান যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {jointBooks.map((jb) => {
              const chCount = Array.isArray(jb.chapters) ? jb.chapters.length : jb.total_ch || 0;
              return (
                <div
                  key={jb.id}
                  className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] space-y-3"
                >
                  <button
                    type="button"
                    onClick={() => setJointModal(jb)}
                    className="text-left w-full flex items-start gap-4 cursor-pointer"
                  >
                    <img
                      src={resolveBookCover({
                        id: jb.id,
                        title: jb.title,
                        author: 'যৌথ সংকলন',
                        coverUrl: jb.cover,
                      })}
                      alt={jb.title}
                      className="w-20 h-28 rounded-xl object-cover shrink-0 shadow-md border border-black/15"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10px] font-bold">
                          {jb.status || 'চলমান'}
                        </span>
                        {jb.genre && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--dp-surface-alt)] text-[10px] font-semibold">
                            {jb.genre}
                          </span>
                        )}
                      </div>
                      <h4 className="font-serif-bn font-bold text-base text-[var(--dp-heading)] line-clamp-1">
                        {jb.title}
                      </h4>
                      {jb.intro && (
                        <p className="text-xs text-[var(--dp-muted)] line-clamp-2">{jb.intro}</p>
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
                        <span className="ml-auto underline">বিস্তারিত →</span>
                      </div>
                    </div>
                  </button>
                  <div className="pt-2 border-t border-[var(--dp-border)]/70">
                    <EngagementBar
                      targetType="joint"
                      targetId={String(jb.id)}
                      title={jb.title}
                      summary={jb.intro}
                      kindLabel="যৌথ বই আহ্বান"
                      user={user}
                      onRequestSignIn={onRequestSignIn}
                      variant="compact"
                      onOpenCommentsExternal={() => setJointModal(jb)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {/* Best Online Writings (বর্তমান অনলাইনের সেরা লেখা) */}
      {activePanel === 'best' &&
        (bestPosts.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--dp-muted)] border border-dashed border-[var(--dp-border)] rounded-2xl">
            অনলাইনের সেরা সংকলিত লেখাসমূহ শীঘ্রই যুক্ত হবে।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bestPosts.map((bp) => (
              <div
                key={bp.id}
                className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] flex flex-col justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() =>
                    setPostModal({
                      targetType: 'community',
                      targetId: `best_${bp.id}`,
                      title: bp.title,
                      subtitle: [bp.author_name, bp.category].filter(Boolean).join(' • '),
                      body: bp.body || bp.excerpt || '',
                      image: bp.cover_url,
                    })
                  }
                  className="text-left w-full space-y-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <Flame className="w-3.5 h-3.5" />
                    <span>{bp.category || 'সেরা সংকলন'}</span>
                  </div>
                  <h4 className="font-serif-bn font-bold text-base text-[var(--dp-heading)] line-clamp-1">
                    {bp.title}
                  </h4>
                  {(bp.excerpt || bp.body) && (
                    <p className="text-xs text-[var(--dp-muted)] line-clamp-3">
                      {bp.excerpt || bp.body}
                    </p>
                  )}
                  {bp.author_name && (
                    <div className="text-[11px] text-[var(--dp-ink)] pt-1">
                      <VerifiedAuthor name={bp.author_name} tickSize={12} />
                    </div>
                  )}
                </button>
                <div className="pt-2 border-t border-[var(--dp-border)]/70">
                  <EngagementBar
                    targetType="community"
                    targetId={`best_${bp.id}`}
                    title={bp.title}
                    author={bp.author_name}
                    summary={bp.excerpt || bp.body?.slice(0, 140)}
                    kindLabel={bp.category || 'সেরা লেখা'}
                    user={user}
                    onRequestSignIn={onRequestSignIn}
                    variant="compact"
                    onOpenCommentsExternal={() =>
                      setPostModal({
                        targetType: 'community',
                        targetId: `best_${bp.id}`,
                        title: bp.title,
                        subtitle: [bp.author_name, bp.category].filter(Boolean).join(' • '),
                        body: bp.body || bp.excerpt || '',
                        image: bp.cover_url,
                      })
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* Ilallah Kafela Sector */}
      {activePanel === 'kafela' && (
        <div className="surface-3d rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/15 to-[var(--dp-bg)] p-6 space-y-4">
          <div className="flex items-center gap-3.5">
            <Icon3D icon={Landmark} tone="olive" size="lg" />
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                ILALLAH KAFELA · বিশেষ দ্বীনি ও দাওয়াহ সেক্টর
              </span>
              <h4 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                ইলাল্লাহ কাফেলা
              </h4>
            </div>
          </div>
          <p className="text-sm text-[var(--dp-ink)] leading-relaxed">
            ইসলামি বই, আমল-আখলাকের শিট, প্রতিদিনের দোয়া এবং কাফেলার নিয়মিত কার্যক্রম সবার জন্য এক জায়গায় সাজানো হয়েছে।
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[
              { t: 'ইসলামি বই ও শিট', d: 'ক্লাসিক দ্বীনি কিতাব ও সংক্ষিপ্ত আমলের শিট' },
              { t: 'মাসনুন দোয়া সংকলন', d: 'সকাল-সন্ধ্যার যিকির ও প্রয়োজনীয় দোয়া' },
              { t: 'কাফেলা কার্যক্রম', d: 'সাপ্তাহিক পাঠচক্র ও বিশেষ আলোচনা' },
            ].map((item) => (
              <div key={item.t} className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)]">
                <div className="font-bold text-sm text-[var(--dp-heading)]">{item.t}</div>
                <p className="text-xs text-[var(--dp-muted)] mt-1">{item.d}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Audio Panels */}
      {(activePanel === 'listen' || activePanel === 'islaudio') &&
        (filteredAudio.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--dp-muted)] border border-dashed border-[var(--dp-border)] rounded-2xl">
            এই বিভাগে এখনো কোনো অডিও ট্র্যাক প্রকাশিত হয়নি।
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAudio.map((track) => {
              const audioUrl = getSupabaseAudioUrl(track.file_path);
              const thumbUrl = getSupabaseAudioThumbUrl(track.thumb_path);
              return (
                <div
                  key={track.id}
                  className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] space-y-2.5"
                >
                  <div className="flex items-start gap-3">
                    {thumbUrl ? (
                      <img src={thumbUrl} alt={track.title} className="w-12 h-12 rounded-xl object-cover shrink-0 shadow" />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-[var(--dp-navy)] text-[var(--dp-accent)] flex items-center justify-center shrink-0">
                        <Volume2 className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h4 className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                        {track.title}
                      </h4>
                      {track.description && (
                        <div className="text-xs text-[var(--dp-muted)] mt-0.5">
                          <VerifiedAuthor name={track.description} tickSize={12} />
                        </div>
                      )}
                    </div>
                  </div>
                  {audioUrl && (
                    <audio controls preload="none" src={audioUrl} className="w-full h-9" />
                  )}
                  <div className="pt-2 border-t border-[var(--dp-border)]/70">
                    <EngagementBar
                      targetType="audio"
                      targetId={String(track.id)}
                      title={track.title}
                      author={track.description}
                      kindLabel="অডিও বই"
                      user={user}
                      onRequestSignIn={onRequestSignIn}
                      variant="compact"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {/* Blog Community & Exchange Panels */}
      {(activePanel === 'community' || activePanel === 'exchange') && (() => {
        const list = activePanel === 'community' ? blogPosts : exchangePosts;
        return list.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--dp-muted)] border border-dashed border-[var(--dp-border)] rounded-2xl">
            {activePanel === 'community'
              ? 'ব্লগ কমিউনিটিতে এখনো কোনো অনুমোদিত লেখা নেই।'
              : 'বই বিনিময়ের কোনো পোস্ট এখনো যুক্ত হয়নি।'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {list.map((post) => {
              const cid = `${activePanel}_${post.id}`;
              return (
                <div
                  key={post.id}
                  className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex flex-col justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setPostModal({
                        targetType: activePanel === 'community' ? 'blog' : 'community',
                        targetId: cid,
                        title: post.title || 'পোস্ট',
                        subtitle: [post.author_name, post.category].filter(Boolean).join(' • '),
                        body: post.body || '',
                      })
                    }
                    className="text-left w-full space-y-2 cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                      {post.category || (activePanel === 'community' ? 'ব্লগ' : 'বিনিময়')}
                    </div>
                    <h4 className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                      {post.title}
                    </h4>
                    <p className="text-xs text-[var(--dp-muted)] line-clamp-3 whitespace-pre-line">
                      {post.body}
                    </p>
                    {post.author_name && (
                      <div className="text-[11px] font-medium text-[var(--dp-ink)] pt-1 flex items-center gap-1">
                        <span>—</span>
                        <VerifiedAuthor name={post.author_name} tickSize={12} />
                      </div>
                    )}
                  </button>
                  <div className="pt-2 border-t border-[var(--dp-border)]/70">
                    <EngagementBar
                      targetType={activePanel === 'community' ? 'blog' : 'community'}
                      targetId={cid}
                      title={post.title || 'পোস্ট'}
                      author={post.author_name}
                      summary={post.body?.slice(0, 140)}
                      kindLabel={post.category || (activePanel === 'community' ? 'ব্লগ' : 'বিনিময়')}
                      user={user}
                      onRequestSignIn={onRequestSignIn}
                      variant="compact"
                      onOpenCommentsExternal={() =>
                        setPostModal({
                          targetType: activePanel === 'community' ? 'blog' : 'community',
                          targetId: cid,
                          title: post.title || 'পোস্ট',
                          subtitle: [post.author_name, post.category].filter(Boolean).join(' • '),
                          body: post.body || '',
                        })
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* FOUNDER FULL 3D EDITORIAL PROFILE ("প্রতিষ্ঠাতা পরিচিতি" — Full Classic founderView Parity!) */}
      {activePanel === 'founder' && (
        <div className="space-y-6">
          {/* Hero Header (f2h) */}
          <div className="surface-3d rounded-3xl border border-[var(--dp-accent)]/40 bg-gradient-to-br from-[#101a36] via-[#172852] to-[#0d152c] text-[#fbf7ee] p-6 sm:p-8 flex flex-col md:flex-row items-center gap-6 shadow-2xl relative overflow-hidden">
            {founderCover && (
              <>
                <img
                  src={founderCover}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-15 blur-[2px] scale-105 pointer-events-none"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0d152c]/92 via-[#101a36]/82 to-[#172852]/68 pointer-events-none" />
              </>
            )}
            <div className="relative z-10 flex-1 space-y-3 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold">
                <Crown className="w-3.5 h-3.5" />
                <span>{founderDesigEn}</span>
              </div>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                <h4 className="font-serif-bn text-3xl sm:text-4xl font-bold text-white">
                  {founderName}
                </h4>
                <VerifiedTick size={22} />
              </div>
              <p className="text-sm font-semibold text-[#dfb15b]">{founderDesig}</p>
              {founderProfile?.short_bio && (
                <p className="text-sm text-[#fbf7ee]/85 leading-relaxed max-w-2xl">
                  {founderProfile.short_bio}
                </p>
              )}

              {/* Social & External Links */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-2">
                {founderLinks
                  .filter((l) => isSafeHttpUrl(l.url))
                  .map((l) => (
                    <a
                      key={l.id}
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#dfb15b]" />
                      <span>{l.label}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                {isSafeHttpUrl(founderProfile?.contact_url || '') && (
                  <a
                    href={founderProfile!.contact_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-[#101a36] text-xs font-bold"
                  >
                    <span>যোগাযোগ</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {waNumber && (
                  <a
                    href={`https://wa.me/${waNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>

            <div className="relative z-10 shrink-0">
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-3xl overflow-hidden border-4 border-[#dfb15b] shadow-2xl transform md:rotate-2">
                <img src={founderPhoto} alt={founderName} className="w-full h-full object-cover" />
              </div>
            </div>
          </div>

          {/* Welcome Message & Full Founder Bio Band */}
          {(founderProfile?.message || founderBio) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {founderProfile?.message && (
                <div className="tile-3d rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] p-5 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--dp-accent-dark)]">
                    <Sparkles className="w-4 h-4" />
                    <span>স্বাগতম ও পাঠকদের প্রতি বার্তা</span>
                  </div>
                  <p className="text-sm text-[var(--dp-ink)] leading-relaxed whitespace-pre-line">
                    {founderProfile.message}
                  </p>
                </div>
              )}
              {founderBio && (
                <div className="tile-3d rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] p-5 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--dp-accent-dark)]">
                    <Users className="w-4 h-4" />
                    <span>প্রতিষ্ঠাতার পরিচিতি</span>
                  </div>
                  <p className="text-sm text-[var(--dp-ink)] leading-relaxed whitespace-pre-line">
                    {founderBio}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Vision, Mission, Education & Literary Achievements */}
          {(founderProfile?.vision ||
            founderProfile?.mission ||
            founderProfile?.education ||
            founderProfile?.interests) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'আমাদের ভিশন', text: founderProfile.vision },
                { label: 'আমাদের মিশন', text: founderProfile.mission },
                { label: 'শিক্ষা ও পেশাগত পটভূমি', text: founderProfile.education },
                { label: 'সাহিত্যিক আগ্রহ ও অর্জন', text: founderProfile.interests },
              ]
                .filter((blk) => blk.text && blk.text.trim())
                .map((blk) => (
                  <div
                    key={blk.label}
                    className="tile-3d rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)]/60 p-5 space-y-1.5"
                  >
                    <h5 className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                      {blk.label}
                    </h5>
                    <p className="text-xs text-[var(--dp-ink)] leading-relaxed whitespace-pre-line">
                      {blk.text}
                    </p>
                  </div>
                ))}
            </div>
          )}

          {/* Founder Spotlight Book + Switchable Books Shelf */}
          {founderBooks.length > 0 && activeFounderBook && (
            <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-bg)] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <button
                  type="button"
                  onClick={() => onSelectBook?.(activeFounderBook)}
                  className="book-3d-wrap shrink-0 cursor-pointer"
                >
                  <div className="book-3d w-28 aspect-[2/3] rounded-r-lg overflow-hidden border border-black/20">
                    <img
                      src={resolveBookCover(activeFounderBook)}
                      alt={activeFounderBook.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </button>
                <div className="flex-1 text-center sm:text-left space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--dp-accent-dark)]">
                    প্রতিষ্ঠাতার প্রকাশিত বই
                  </span>
                  <h5 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)]">
                    {activeFounderBook.title}
                  </h5>
                  {activeFounderBook.description && (
                    <p className="text-xs text-[var(--dp-muted)] line-clamp-3 leading-relaxed">
                      {activeFounderBook.description}
                    </p>
                  )}
                  <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onSelectBook?.(activeFounderBook)}
                      className="btn-3d-gold px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer"
                    >
                      বইটি দেখুন ({activeFounderBook.price > 0 ? `৳ ${activeFounderBook.price}` : 'ফ্রি'})
                    </button>
                  </div>
                </div>
              </div>

              {founderBooks.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto pb-1 pt-2 border-t border-[var(--dp-border)]">
                  {founderBooks.map((fb, idx) => (
                    <button
                      key={fb.id}
                      type="button"
                      onClick={() => setFounderBookIdx(idx)}
                      className={`shrink-0 w-14 aspect-[2/3] rounded-lg overflow-hidden border-2 cursor-pointer transition ${
                        idx === founderBookIdx % founderBooks.length
                          ? 'border-[var(--dp-accent)] scale-105 shadow-md'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                      title={fb.title}
                    >
                      <img src={resolveBookCover(fb)} alt={fb.title} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Founder Writings (প্রতিষ্ঠাতার লেখা) */}
          {founderPosts.length > 0 && (
            <div className="space-y-3">
              <h5 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
                প্রতিষ্ঠাতার লেখা ({founderPosts.length})
              </h5>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {founderPosts.map((fp) => (
                  <div
                    key={fp.id}
                    className="tile-3d p-4 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] flex flex-col justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setPostModal({
                          targetType: 'story',
                          targetId: `founder_${fp.id}`,
                          title: fp.title,
                          subtitle: `${founderName} • ${fp.category || 'রচনা'}`,
                          body: fp.body || '',
                          image: fp.image_url,
                        })
                      }
                      className="text-left w-full space-y-1.5 cursor-pointer"
                    >
                      {fp.category && (
                        <span className="text-[10px] font-bold text-[var(--dp-accent-dark)]">
                          {fp.category}
                        </span>
                      )}
                      <div className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                        {fp.title}
                      </div>
                      {fp.body && (
                        <p className="text-xs text-[var(--dp-muted)] line-clamp-2">{fp.body}</p>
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
                        onOpenCommentsExternal={() =>
                          setPostModal({
                            targetType: 'story',
                            targetId: `founder_${fp.id}`,
                            title: fp.title,
                            subtitle: `${founderName} • ${fp.category || 'রচনা'}`,
                            body: fp.body || '',
                            image: fp.image_url,
                          })
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Writer Application & Magazine Submission Forms */}
      {(activePanel === 'write' || activePanel === 'mw') && (
        <form onSubmit={handleSubmitForm} className="space-y-3.5 max-w-xl">
          {formSent && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>আপনার তথ্য প্রস্তুত! WhatsApp-এ খুলে পাঠিয়ে দিন।</span>
            </div>
          )}
          <input
            required
            type="text"
            placeholder="আপনার পূর্ণ নাম *"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
          />
          <input
            type="tel"
            placeholder="মোবাইল নম্বর"
            value={formPhone}
            onChange={(e) => setFormPhone(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
          />
          <input
            required
            type="text"
            placeholder={
              activePanel === 'write' ? 'কোন বিষয়ে লিখতে চান? *' : 'লেখার শিরোনাম ও বিভাগ *'
            }
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
          />
          <textarea
            required
            rows={4}
            placeholder={
              activePanel === 'write'
                ? 'আপনার সংক্ষিপ্ত পরিচিতি ও লেখালিখির অভিজ্ঞতা লিখুন...'
                : 'আপনার সম্পূর্ণ লেখা বা সারসংক্ষেপ এখানে লিখুন...'
            }
            value={formBody}
            onChange={(e) => setFormBody(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
          />
          <button
            type="submit"
            className="btn-3d inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer"
          >
            <Send className="w-4 h-4 text-[var(--dp-accent)]" />
            <span>
              {activePanel === 'write' ? 'লেখকের আবেদন পাঠান' : 'ম্যাগাজিনে লেখা পাঠান'}
            </span>
          </button>
        </form>
      )}

      {/* CLICKABLE 3D AUTHOR / WRITER / CONTRIBUTION PROFILE MODAL */}
      {authorModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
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
                  <h4 className="font-serif-bn text-xl font-bold text-[var(--dp-heading)] truncate">
                    {authorModal.name}
                  </h4>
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
              <div className="p-3 rounded-2xl bg-[var(--dp-surface-alt)] text-xs font-semibold text-[var(--dp-heading)] flex items-center gap-2">
                <Award className="w-4 h-4 text-[var(--dp-accent)] shrink-0" />
                <span>{authorModal.notable}</span>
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

            {/* Published Books by this Author */}
            {(() => {
              const target = authorModal.name.trim().toLowerCase();
              const catalog = allBooks.length > 0 ? allBooks : rawBooks.map(mapSupabaseBook);
              const matchingBooks = catalog.filter((b) =>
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
                      <button
                        key={`pub-am-${mb.id}`}
                        type="button"
                        onClick={() => {
                          setAuthorModal(null);
                          onSelectBook?.(mb);
                        }}
                        className="tile-3d text-left p-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] flex items-center gap-2.5 cursor-pointer"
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
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* JOINT BOOK MODAL */}
      {jointModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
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
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10px] font-bold">
                  {jointModal.status || 'চলমান'}
                </span>
                <h4 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)]">
                  {jointModal.title}
                </h4>
                {jointModal.intro && (
                  <p className="text-sm text-[var(--dp-ink)] leading-relaxed">{jointModal.intro}</p>
                )}
              </div>
            </div>
            {jointModal.rules && (
              <div className="p-4 rounded-2xl bg-[var(--dp-surface-alt)] text-xs space-y-1">
                <div className="font-bold text-[var(--dp-heading)]">নিয়মাবলী:</div>
                <p className="whitespace-pre-line">{jointModal.rules}</p>
              </div>
            )}
            {Array.isArray(jointModal.chapters) && jointModal.chapters.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-[var(--dp-heading)]">
                  অধ্যায় তালিকা ({jointModal.chapters.length}টি)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {jointModal.chapters.map((ch, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs">
                      <div className="font-bold">{ch.no ? `${ch.no}. ` : `${idx + 1}. `}{ch.name}</div>
                      {ch.note && <div className="text-[11px] text-[var(--dp-muted)]">{ch.note}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <EngagementBar
              targetType="joint"
              targetId={String(jointModal.id)}
              title={jointModal.title}
              summary={jointModal.intro}
              kindLabel="যৌথ বই আহ্বান"
              user={user}
              onRequestSignIn={onRequestSignIn}
              variant="full"
              defaultCommentsOpen
            />
          </div>
        </div>
      )}

      {/* POST / FOUNDER WRITING READER MODAL */}
      {postModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPostModal(null)}
        >
          <div
            className="surface-3d max-w-2xl w-full max-h-[88vh] overflow-y-auto rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPostModal(null)}
              className="absolute top-4 right-4 p-2 rounded-xl hover:bg-[var(--dp-surface-alt)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {postModal.image && (
              <img src={postModal.image} alt={postModal.title} className="w-full max-h-60 object-cover rounded-2xl" />
            )}
            <h4 className="font-serif-bn text-2xl font-bold text-[var(--dp-heading)]">
              {postModal.title}
            </h4>
            {postModal.subtitle && (
              <div className="text-xs font-semibold text-[var(--dp-accent-dark)]">{postModal.subtitle}</div>
            )}
            <div className="text-sm text-[var(--dp-ink)] leading-relaxed whitespace-pre-line font-serif-bn">
              {postModal.body}
            </div>
            <EngagementBar
              targetType={postModal.targetType}
              targetId={postModal.targetId}
              title={postModal.title}
              author={postModal.subtitle}
              summary={postModal.body.slice(0, 140)}
              user={user}
              onRequestSignIn={onRequestSignIn}
              variant="full"
              defaultCommentsOpen
            />
          </div>
        </div>
      )}
    </section>
  );
};
