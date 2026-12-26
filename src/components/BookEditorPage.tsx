import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  FileText,
  Flame,
  Globe,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Star,
  Tag,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { Book, PdfItem } from '../types/dhushor';
import {
  BOOK_AGE_GROUP_OPTIONS,
  BOOK_BINDING_OPTIONS,
  BOOK_CATEGORIES,
  BOOK_ERA_OPTIONS,
  BOOK_FORMAT_OPTIONS,
  BOOK_HIGHLIGHT_OPTIONS,
  BOOK_LANGUAGE_OPTIONS,
  BOOK_SALE_MODE_OPTIONS,
  BookEditorDraft,
  computeBookDiscountPct,
  createDraftFromBook,
  getBookFormatLabel,
  TARGET_READER_OPTIONS,
} from '../lib/bookMetadata';
import {
  BOOK_COVER_PALETTES,
  generateClassicBookCoverUrl,
  resolveBookCover,
} from '../lib/autoCover';
import { uploadImageAsset } from '../lib/mediaUpload';
import { Icon3D, VerifiedAuthor } from './Icon3D';

export interface BookEditorSavePayload {
  draft: BookEditorDraft;
  resolvedCoverUrl: string;
  isPopular?: boolean;
  inShowcase?: boolean;
}

interface BookEditorPageProps {
  book?: Book | null;
  defaultAuthor?: string;
  pdfs?: PdfItem[];
  initialPopular?: boolean;
  initialShowcase?: boolean;
  showPlacementToggles?: boolean;
  onCancel: () => void;
  onSave: (payload: BookEditorSavePayload) => Promise<void>;
  onAiCoverGenerate?: (params: {
    title: string;
    content: string;
    category: string;
    author: string;
    paletteIndex?: number;
  }) => Promise<string | null>;
}

export const BookEditorPage: React.FC<BookEditorPageProps> = ({
  book,
  defaultAuthor = 'শাহ সাব্বির',
  pdfs = [],
  initialPopular = false,
  initialShowcase = false,
  showPlacementToggles = false,
  onCancel,
  onSave,
  onAiCoverGenerate,
}) => {
  const [draft, setDraft] = useState<BookEditorDraft>(() =>
    createDraftFromBook(book, defaultAuthor)
  );
  const [isPopular, setIsPopular] = useState(initialPopular);
  const [inShowcase, setInShowcase] = useState(initialShowcase);
  const [customReader, setCustomReader] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setDraft(createDraftFromBook(book, defaultAuthor));
    setIsPopular(initialPopular);
    setInShowcase(initialShowcase);
    setMsg('');
    setErr('');
  }, [book, defaultAuthor, initialPopular, initialShowcase]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onCancel, saving]);

  const setField = <K extends keyof BookEditorDraft>(key: K, value: BookEditorDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const toggleReader = (label: string) => {
    setDraft((prev) => {
      const exists = prev.targetReaders.includes(label);
      const next = exists
        ? prev.targetReaders.filter((x) => x !== label)
        : prev.targetReaders.length < 16
        ? [...prev.targetReaders, label]
        : prev.targetReaders;
      return {
        ...prev,
        targetReaders: next,
        isIslamic:
          label === 'ইসলামিক ও মুসলিম পাঠক' && !exists ? true : prev.isIslamic,
      };
    });
  };

  const addCustomReader = () => {
    const clean = customReader.trim().slice(0, 60);
    if (!clean) return;
    if (!draft.targetReaders.includes(clean) && draft.targetReaders.length < 16) {
      setField('targetReaders', [...draft.targetReaders, clean]);
    }
    setCustomReader('');
  };

  const toggleHighlight = (label: string) => {
    setDraft((prev) => {
      const exists = prev.highlights.includes(label);
      const next = exists
        ? prev.highlights.filter((x) => x !== label)
        : prev.highlights.length < 12
        ? [...prev.highlights, label]
        : prev.highlights;
      return { ...prev, highlights: next };
    });
  };

  const handleGalleryUpload = async (file: File) => {
    setUploading(true);
    setErr('');
    setMsg('');
    try {
      const url = await uploadImageAsset(file);
      setDraft((prev) => ({ ...prev, coverUrl: url, coverPaletteIndex: null }));
      setMsg('গ্যালারি থেকে কভার ছবি সফলভাবে যুক্ত হয়েছে!');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'ছবি আপলোড করা যায়নি');
    } finally {
      setUploading(false);
    }
  };

  const handleStampAutoCover = () => {
    const generated = generateClassicBookCoverUrl({
      id: draft.id || 'new',
      title: draft.title.trim() || 'মামার বই',
      author: draft.author.trim() || defaultAuthor,
      paletteIndex: draft.coverPaletteIndex ?? undefined,
    });
    setField('coverUrl', generated);
    setErr('');
    setMsg('সিগনেচার অটো-কভার তৈরি করে বসানো হয়েছে!');
  };

  const handleAiCover = async () => {
    if (!draft.title.trim()) {
      setErr('কভার তৈরির আগে বইয়ের নাম লিখুন।');
      return;
    }
    setAiBusy(true);
    setErr('');
    setMsg('');
    try {
      if (onAiCoverGenerate) {
        const url = await onAiCoverGenerate({
          title: draft.title,
          content: draft.description || draft.summary,
          category: draft.category,
          author: draft.author.trim() || defaultAuthor,
          paletteIndex: draft.coverPaletteIndex ?? undefined,
        });
        if (url) {
          setField('coverUrl', url);
          setMsg('কভার সফলভাবে তৈরি করে বসানো হয়েছে!');
          return;
        }
      }
      handleStampAutoCover();
    } catch {
      handleStampAutoCover();
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setErr('অনুগ্রহ করে বইয়ের নাম (শিরোনাম) লিখুন।');
      return;
    }
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      const rawCover = draft.coverUrl.trim();
      const resolvedCoverUrl =
        !rawCover && draft.coverPaletteIndex !== null
          ? generateClassicBookCoverUrl({
              id: draft.id || 'new',
              title: draft.title.trim(),
              author: draft.author.trim() || defaultAuthor,
              paletteIndex: draft.coverPaletteIndex,
            })
          : rawCover;

      await onSave({
        draft,
        resolvedCoverUrl,
        isPopular: showPlacementToggles ? isPopular : undefined,
        inShowcase: showPlacementToggles ? inShowcase : undefined,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'সংরক্ষণ করা যায়নি');
      setSaving(false);
    }
  };

  const effectivePrice = draft.saleMode === 'free' ? 0 : Math.max(0, Number(draft.price) || 0);
  const effectiveOrig = Math.max(0, Number(draft.originalPrice) || 0);
  const discountPct = computeBookDiscountPct(effectivePrice, effectiveOrig);
  const liveCoverUrl = resolveBookCover({
    id: draft.id || 'new',
    title: draft.title.trim() || 'নতুন বইয়ের নাম',
    author: draft.author.trim() || defaultAuthor,
    coverUrl: draft.coverUrl.trim(),
    paletteIndex: draft.coverPaletteIndex ?? undefined,
  });
  const formatLabel = getBookFormatLabel(draft.bookType);
  const descWords = draft.description.trim()
    ? draft.description.trim().split(/\s+/).length
    : 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--dp-bg)] text-[var(--dp-ink)]">
      {/* Sticky Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--dp-border)] bg-[var(--dp-surface)]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs font-bold hover:border-[var(--dp-accent)] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">অ্যাডমিন প্যানেলে ফিরুন</span>
              <span className="sm:hidden">ফিরুন</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-serif-bn text-base sm:text-lg font-extrabold text-[var(--dp-heading)] truncate">
                {book ? `বই এডিট: ${book.title}` : 'নতুন বই / প্রোডাক্ট প্রকাশ স্টুডিও'}
              </h1>
              <p className="text-[11px] text-[var(--dp-muted)] truncate hidden sm:block">
                রকমারি-মানের সম্পূর্ণ বইয়ের তথ্য, পাঠক নির্বাচন, গ্যালারি কভার ও লাইভ অটো-কভার
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="hidden md:inline-flex px-4 py-2 rounded-xl border border-[var(--dp-border)] text-xs font-bold cursor-pointer hover:bg-[var(--dp-surface-alt)]"
            >
              বাতিল
            </button>
            <button
              type="submit"
              form="rokomari-book-editor-form"
              disabled={saving || uploading}
              className="btn-3d-gold inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-xl text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? 'সংরক্ষণ হচ্ছে...'
                  : book
                  ? 'পরিবর্তন সেভ করুন'
                  : 'বই প্রকাশ করুন'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Two-Column Rokomari Publishing Studio */}
      <form
        id="rokomari-book-editor-form"
        onSubmit={handleSubmit}
        className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-20"
      >
        {msg && (
          <div className="mb-5 px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            {msg}
          </div>
        )}
        {err && (
          <div className="mb-5 px-4 py-3 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-300 text-xs font-bold">
            {err}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Structured Rokomari Form Sections */}
          <div className="lg:col-span-8 space-y-6">
            {/* Section 1: Basic Identity */}
            <section className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
                <Icon3D icon={BookOpen} tone="gold" size="sm" />
                <div>
                  <h2 className="font-serif-bn text-base font-bold text-[var(--dp-heading)]">
                    ১. বইয়ের মৌলিক পরিচয়
                  </h2>
                  <p className="text-[11px] text-[var(--dp-muted)]">
                    বইয়ের নাম, লেখক, অনুবাদক/সম্পাদক ও প্রকাশনা সংস্থার তথ্য
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-heading)]">
                    বইয়ের নাম (বাংলায়) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="যেমন: নীল আকাশের নিচে, জীবনের গল্প..."
                    value={draft.title}
                    onChange={(e) => setField('title', e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm font-medium focus:outline-none focus:border-[var(--dp-accent)]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    ইংরেজি শিরোনাম (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Under the Blue Sky"
                    value={draft.enTitle}
                    onChange={(e) => setField('enTitle', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-heading)]">
                    লেখকের নাম *
                  </label>
                  <input
                    type="text"
                    placeholder={`খালি রাখলে "${defaultAuthor}"`}
                    value={draft.author}
                    onChange={(e) => setField('author', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    অনুবাদক / সম্পাদক (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    placeholder="যদি অনুবাদ বা সম্পাদিত বই হয়"
                    value={draft.editorOrTranslator}
                    onChange={(e) => setField('editorOrTranslator', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    প্রকাশক / প্রকাশনী
                  </label>
                  <input
                    type="text"
                    placeholder="মামার বই প্রকাশনা"
                    value={draft.publisher}
                    onChange={(e) => setField('publisher', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: What Book / Format & Category */}
            <section className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
                <Icon3D icon={Layers} tone="navy" size="sm" />
                <div>
                  <h2 className="font-serif-bn text-base font-bold text-[var(--dp-heading)]">
                    ২. এটা কী বই ও কোন ধরন?
                  </h2>
                  <p className="text-[11px] text-[var(--dp-muted)]">
                    বইয়ের ফরম্যাট (হার্ডকাভার/ই-বুক/কম্বো), বিক্রয়ের ধরন ও বিষয়বস্তু নির্ধারণ করুন
                  </p>
                </div>
              </div>

              {/* Format Selector Grid */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--dp-heading)]">
                  বইয়ের ফরম্যাট / ধরন নির্বাচন করুন
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {BOOK_FORMAT_OPTIONS.map((opt) => {
                    const active = draft.bookType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setField('bookType', opt.value);
                          if (opt.value === 'ebook' && draft.binding.includes('হার্ডকাভার')) {
                            setField('binding', 'ডিজিটাল ফাইল (PDF)');
                          } else if (
                            (opt.value === 'hardcover' || opt.value === 'combo') &&
                            draft.binding.includes('PDF')
                          ) {
                            setField('binding', 'হার্ডকভার (বোর্ড বাঁধাই)');
                          } else if (opt.value === 'paperback') {
                            setField('binding', 'পেপারব্যাক (সফটকভার)');
                          }
                        }}
                        className={`text-left p-3 rounded-2xl border transition cursor-pointer ${
                          active
                            ? 'border-[var(--dp-accent)] bg-[var(--dp-accent)]/12 shadow-sm'
                            : 'border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold text-[var(--dp-heading)]">
                            {opt.label}
                          </span>
                          {active && (
                            <span className="w-4 h-4 rounded-full bg-[var(--dp-accent)] text-white flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        {opt.hint && (
                          <div className="text-[10px] text-[var(--dp-muted)] mt-0.5">
                            {opt.hint}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sale Mode */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--dp-heading)]">
                  বিক্রয়ের ধরন
                </label>
                <div className="flex flex-wrap gap-2">
                  {BOOK_SALE_MODE_OPTIONS.map((m) => {
                    const active = draft.saleMode === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => setField('saleMode', m.value)}
                        className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                          active
                            ? 'bg-[var(--dp-navy)] text-[#fbf7ee] border-[var(--dp-navy)]'
                            : 'border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Category Chips + Custom */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--dp-heading)]">
                  বইয়ের বিষয় / ক্যাটাগরি
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BOOK_CATEGORIES.map((cat) => {
                    const active = draft.category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setField('category', cat);
                          if (cat.includes('ইসলাম')) setField('isIslamic', true);
                        }}
                        className={`px-3 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer transition ${
                          active
                            ? 'btn-3d-gold text-white border-amber-600'
                            : 'border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <input
                    type="text"
                    placeholder="কাস্টম ক্যাটাগরি লিখতে পারেন"
                    value={draft.category}
                    onChange={(e) => setField('category', e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="উপ-বিভাগ / সাব-ক্যাটাগরি (ঐচ্ছিক)"
                    value={draft.subcategory}
                    onChange={(e) => setField('subcategory', e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
              </div>

              {/* Series & Era */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    সিরিজ / পর্বের নাম (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    placeholder="যেমন: হিমু সিরিজ, আলো সিরিজ..."
                    value={draft.series}
                    onChange={(e) => setField('series', e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    সময়কাল / যুগ
                  </label>
                  <select
                    value={draft.era}
                    onChange={(e) => setField('era', e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  >
                    {BOOK_ERA_OPTIONS.map((era) => (
                      <option key={era} value={era}>
                        {era}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Section 3: Target Readers (কাদের জন্য / কোন পাঠকদের জন্য) */}
            <section className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
                <Icon3D icon={Users} tone="emerald" size="sm" />
                <div>
                  <h2 className="font-serif-bn text-base font-bold text-[var(--dp-heading)]">
                    ৩. কাদের জন্য / কোন পাঠকদের জন্য?
                  </h2>
                  <p className="text-[11px] text-[var(--dp-muted)]">
                    একাধিক পাঠক শ্রেণি বেছে নিন — বইয়ের পেজে এটি বিশেষ ব্যাজ হিসেবে দেখাবে
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {TARGET_READER_OPTIONS.map((reader) => {
                  const selected = draft.targetReaders.includes(reader);
                  return (
                    <button
                      key={reader}
                      type="button"
                      onClick={() => toggleReader(reader)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-emerald-500'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                      <span>{reader}</span>
                    </button>
                  );
                })}
                {draft.targetReaders
                  .filter((r) => !TARGET_READER_OPTIONS.includes(r))
                  .map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleReader(r)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 text-white border border-emerald-600 text-xs font-bold cursor-pointer"
                    >
                      <span>{r}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  type="text"
                  placeholder="কাস্টম পাঠক শ্রেণি লিখুন (যেমন: বিশ্ববিদ্যালয়ের ভর্তি পরীক্ষার্থী)"
                  value={customReader}
                  onChange={(e) => setCustomReader(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomReader();
                    }
                  }}
                  className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
                <button
                  type="button"
                  onClick={addCustomReader}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer hover:bg-emerald-500/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>যোগ করুন</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    উপযোগী বয়সসীমা
                  </label>
                  <select
                    value={draft.ageGroup}
                    onChange={(e) => setField('ageGroup', e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  >
                    {BOOK_AGE_GROUP_OPTIONS.map((age) => (
                      <option key={age} value={age}>
                        {age}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    বইয়ের ভাষা
                  </label>
                  <select
                    value={draft.language}
                    onChange={(e) => setField('language', e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  >
                    {BOOK_LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 pt-1 text-xs font-bold cursor-pointer text-[var(--dp-heading)]">
                <input
                  type="checkbox"
                  checked={draft.isIslamic}
                  onChange={(e) => setField('isIslamic', e.target.checked)}
                />
                <span>ইসলামিক / মুসলিম কর্নারে বিশেষভাবে প্রদর্শন করুন</span>
              </label>
            </section>

            {/* Section 4: Pricing, Discount & Publishing Specs */}
            <section className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
                <Icon3D icon={Tag} tone="amber" size="sm" />
                <div>
                  <h2 className="font-serif-bn text-base font-bold text-[var(--dp-heading)]">
                    ৪. মূল্য, ছাড় ও প্রকাশনা স্পেসিফিকেশন
                  </h2>
                  <p className="text-[11px] text-[var(--dp-muted)]">
                    দাম, ISBN, সংস্করণ, পৃষ্ঠা সংখ্যা, বাঁধাই ও স্টক সেটিংস
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-heading)]">
                    বিক্রয়মূল্য (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={draft.saleMode === 'free'}
                    value={draft.saleMode === 'free' ? '0' : draft.price}
                    onChange={(e) => setField('price', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm font-bold disabled:opacity-60"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    মুদ্রিত / পূর্বমূল্য (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={draft.saleMode === 'free'}
                    value={draft.saleMode === 'free' ? '0' : draft.originalPrice}
                    onChange={(e) => setField('originalPrice', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm disabled:opacity-60"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <div
                    className={`px-3.5 py-2.5 rounded-xl border text-center text-xs font-extrabold ${
                      draft.saleMode === 'free'
                        ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : discountPct > 0
                        ? 'border-rose-500/40 bg-rose-500/12 text-rose-600 dark:text-rose-300'
                        : 'border-[var(--dp-border)] bg-[var(--dp-bg)] text-[var(--dp-muted)]'
                    }`}
                  >
                    {draft.saleMode === 'free'
                      ? 'সম্পূর্ণ ফ্রি বই'
                      : discountPct > 0
                      ? `${discountPct}% ছাড় (বাঁচবে ৳${effectiveOrig - effectivePrice})`
                      : 'সাধারণ মূল্য'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">পৃষ্ঠা সংখ্যা</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="১৬০"
                    value={draft.pages}
                    onChange={(e) => setField('pages', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">সংস্করণ</label>
                  <input
                    type="text"
                    placeholder="১ম সংস্করণ"
                    value={draft.edition}
                    onChange={(e) => setField('edition', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">প্রকাশসাল</label>
                  <input
                    type="text"
                    placeholder="2026"
                    value={draft.publishYear}
                    onChange={(e) => setField('publishYear', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">ISBN (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    placeholder="978-984-..."
                    value={draft.isbn}
                    onChange={(e) => setField('isbn', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--dp-muted)]">বাঁধাইয়ের ধরন</label>
                <select
                  value={draft.binding}
                  onChange={(e) => setField('binding', e.target.value)}
                  className="w-full sm:w-1/2 px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                >
                  {BOOK_BINDING_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              {/* Placement Toggles */}
              <div className="flex flex-wrap gap-4 pt-2 border-t border-[var(--dp-border)]/70">
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.stock}
                    onChange={(e) => setField('stock', e.target.checked)}
                  />
                  <span>স্টকে আছে (অর্ডারের জন্য উন্মুক্ত)</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.featured}
                    onChange={(e) => setField('featured', e.target.checked)}
                  />
                  <span>নির্বাচিত বই</span>
                </label>
                {showPlacementToggles && (
                  <>
                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer text-amber-700 dark:text-amber-300">
                      <input
                        type="checkbox"
                        checked={isPopular}
                        onChange={(e) => setIsPopular(e.target.checked)}
                      />
                      <Flame className="w-3.5 h-3.5" />
                      <span>জনপ্রিয় বই তালিকায় রাখুন</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer text-sky-700 dark:text-sky-300">
                      <input
                        type="checkbox"
                        checked={inShowcase}
                        onChange={(e) => setInShowcase(e.target.checked)}
                      />
                      <Star className="w-3.5 h-3.5" />
                      <span>হোমপেজ "নির্বাচিত সংস্করণ"-এ দেখান</span>
                    </label>
                  </>
                )}
              </div>
            </section>

            {/* Section 5: Editorial Summary, Description, Highlights & Links */}
            <section className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3 border-b border-[var(--dp-border)] pb-3">
                <Icon3D icon={FileText} tone="sky" size="sm" />
                <div>
                  <h2 className="font-serif-bn text-base font-bold text-[var(--dp-heading)]">
                    ৫. বিবরণ, সারসংক্ষেপ, বিশেষ বৈশিষ্ট্য ও লিংক
                  </h2>
                  <p className="text-[11px] text-[var(--dp-muted)]">
                    পাঠকরা বইটির ভেতরে কী পাবেন এবং কেন বইটি পড়বেন — তা সুন্দর করে লিখুন
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--dp-muted)]">
                  এক লাইনের সারসংক্ষেপ / ট্যাগলাইন (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  maxLength={600}
                  placeholder="যেমন: হৃদয়স্পর্শী একটি পারিবারিক উপন্যাস যা আপনাকে শৈশবে ফিরিয়ে নেবে"
                  value={draft.summary}
                  onChange={(e) => setField('summary', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[var(--dp-heading)]">
                    বিস্তারিত বিবরণ ও সূচিপত্র
                  </label>
                  <span className="text-[10px] text-[var(--dp-muted)] tabular-nums">
                    {descWords} শব্দ
                  </span>
                </div>
                <textarea
                  rows={5}
                  placeholder="বইয়ের মূল কাহিনী, ফ্ল্যাপের লেখা, অধ্যায়ের নাম বা সূচিপত্র লিখুন..."
                  value={draft.description}
                  onChange={(e) => setField('description', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm leading-relaxed"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--dp-heading)]">
                  বিশেষ বৈশিষ্ট্য / হাইলাইট ব্যাজ
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BOOK_HIGHLIGHT_OPTIONS.map((hl) => {
                    const selected = draft.highlights.includes(hl);
                    return (
                      <button
                        key={hl}
                        type="button"
                        onClick={() => toggleHighlight(hl)}
                        className={`px-3 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer transition ${
                          selected
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-indigo-500'
                        }`}
                      >
                        {hl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    সার্চ ট্যাগ / কিওয়ার্ড (কমা দিয়ে)
                  </label>
                  <input
                    type="text"
                    placeholder="উপন্যাস, রোমান্টিক, মামার বই, ২০২৬"
                    value={draft.tags}
                    onChange={(e) => setField('tags', e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>

                {pdfs.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--dp-muted)]">
                      সংযুক্ত PDF ফাইল (ঐচ্ছিক)
                    </label>
                    <select
                      value={draft.pdfId}
                      onChange={(e) => setField('pdfId', e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    >
                      <option value="">কোনো PDF সংযুক্ত নয়</option>
                      {pdfs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-[var(--dp-muted)]">
                    নমুনা পড়ার Google Docs / Preview লিংক (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    placeholder="https://docs.google.com/..."
                    value={draft.googleDocUrl}
                    onChange={(e) => setField('googleDocUrl', e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT STICKY COLUMN: Cover Studio + Rokomari Live Preview Card */}
          <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-22">
            {/* Cover Studio */}
            <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-extrabold text-[var(--dp-heading)]">
                  কভার স্টুডিও (গ্যালারি / অটো-কভার)
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--dp-accent)]/15 text-[var(--dp-accent-dark)]">
                  {draft.coverUrl.trim() ? 'কাস্টম' : 'লাইভ অটো'}
                </span>
              </div>

              <div className="flex flex-col items-center gap-3 py-2 rounded-2xl bg-[var(--dp-surface-alt)]/70 border border-[var(--dp-border)]">
                <div className="book-3d-wrap">
                  <div className="book-3d w-36 aspect-[2/3] rounded-r-xl overflow-hidden border border-black/20 shadow-xl bg-[#fbf7ee]">
                    <img
                      src={liveCoverUrl}
                      alt={draft.title || 'কভার প্রিভিউ'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-[var(--dp-muted)] text-center px-3">
                  কভার আপলোড না করলে ওয়েবসাইট নিজেই বইয়ের নাম ও লেখক দিয়ে সিগনেচার কভার তৈরি করবে।
                </p>
              </div>

              {/* Cover Palette Swatches */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[var(--dp-muted)]">
                  অটো-কভারের রঙ বাছুন (৮টি সিগনেচার থিম)
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {BOOK_COVER_PALETTES.map((pal, idx) => {
                    const selected = draft.coverPaletteIndex === idx;
                    return (
                      <button
                        key={pal.label}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            coverPaletteIndex: idx,
                            coverUrl: '',
                          }))
                        }
                        className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-xl border text-[10px] font-bold cursor-pointer transition ${
                          selected
                            ? 'border-[var(--dp-accent)] ring-2 ring-[var(--dp-accent)]/35 bg-[var(--dp-surface-alt)]'
                            : 'border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)]/60'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                          style={{
                            background: `linear-gradient(180deg, ${pal.colors[0]}, ${pal.colors[1]})`,
                          }}
                        />
                        <span className="truncate">{pal.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2">
                <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold cursor-pointer hover:opacity-95">
                  <Upload className="w-4 h-4" />
                  <span>{uploading ? 'গ্যালারি থেকে আপলোড হচ্ছে...' : 'গ্যালারি থেকে ছবি দিন'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    disabled={uploading}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) await handleGalleryUpload(f);
                    }}
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleStampAutoCover}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--dp-accent)]/50 bg-[var(--dp-accent)]/12 text-[var(--dp-accent-dark)] text-[11px] font-bold cursor-pointer hover:bg-[var(--dp-accent)]/20"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>অটো-কভার বসান</span>
                  </button>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleAiCover}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-[11px] font-bold cursor-pointer hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>{aiBusy ? 'তৈরি হচ্ছে...' : 'AI কভার'}</span>
                  </button>
                </div>

                {draft.coverUrl.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        coverUrl: '',
                        coverPaletteIndex: null,
                      }))
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-rose-500/30 text-rose-600 text-[11px] font-bold cursor-pointer hover:bg-rose-500/10"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>কভার মুছে অটো-কভারে ফিরুন</span>
                  </button>
                )}

                <input
                  type="text"
                  placeholder="অথবা কভার ছবির URL পেস্ট করুন..."
                  value={draft.coverUrl}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      coverUrl: e.target.value,
                      coverPaletteIndex: null,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs"
                />
              </div>
            </div>

            {/* Rokomari Live Preview Card */}
            <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--dp-heading)]">
                <Globe className="w-4 h-4 text-[var(--dp-accent-dark)]" />
                <span>পাঠকের কাছে যেমন দেখাবে (লাইভ প্রিভিউ)</span>
              </div>

              <div className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-[var(--dp-accent)]/15 text-[var(--dp-accent-dark)]">
                    {draft.category || 'উপন্যাস'}
                  </span>
                  {formatLabel && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-700 dark:text-sky-300">
                      {formatLabel}
                    </span>
                  )}
                  {draft.isIslamic && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                      ইসলামিক
                    </span>
                  )}
                </div>

                <div>
                  <div className="font-serif-bn text-base font-extrabold text-[var(--dp-heading)] leading-snug">
                    {draft.title.trim() || 'নতুন বইয়ের নাম'}
                  </div>
                  {draft.enTitle.trim() && (
                    <div className="text-[11px] text-[var(--dp-muted)]">{draft.enTitle}</div>
                  )}
                  <div className="text-xs text-[var(--dp-muted)] mt-1">
                    <VerifiedAuthor name={draft.author.trim() || defaultAuthor} tickSize={12} />
                  </div>
                </div>

                {draft.summary.trim() && (
                  <p className="text-[11px] text-[var(--dp-ink)] leading-relaxed line-clamp-2">
                    {draft.summary}
                  </p>
                )}

                {draft.targetReaders.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-[var(--dp-muted)]">কাদের জন্য:</div>
                    <div className="flex flex-wrap gap-1">
                      {draft.targetReaders.slice(0, 4).map((r) => (
                        <span
                          key={r}
                          className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold"
                        >
                          {r}
                        </span>
                      ))}
                      {draft.targetReaders.length > 4 && (
                        <span className="text-[10px] text-[var(--dp-muted)] font-bold">
                          +{draft.targetReaders.length - 4}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--dp-border)]/70">
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-[var(--dp-heading)] tabular-nums">
                      {draft.saleMode === 'free' ? 'ফ্রি' : `৳ ${effectivePrice}`}
                    </span>
                    {draft.saleMode !== 'free' && effectiveOrig > effectivePrice && (
                      <s className="text-xs text-[var(--dp-muted)] tabular-nums">
                        ৳ {effectiveOrig}
                      </s>
                    )}
                  </div>
                  {discountPct > 0 && draft.saleMode !== 'free' && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                      {discountPct}% ছাড়
                    </span>
                  )}
                </div>

                {draft.highlights.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {draft.highlights.slice(0, 3).map((hl) => (
                      <span
                        key={hl}
                        className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold"
                      >
                        ✓ {hl}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
