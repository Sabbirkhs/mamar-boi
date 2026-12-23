import React, { useState } from 'react';
import {
  ExternalLink,
  X,
  Quote as QuoteIcon,
  Image as ImageIcon,
  Download,
  Share2,
  ChevronLeft,
  ChevronRight,
  Globe,
} from 'lucide-react';
import { Blog, Poster, Quote } from '../types/dhushor';
import { User } from '../lib/firebase';
import { exportLiteraryCardPng } from '../lib/canvasExport';
import { isSafeHttpUrl } from '../lib/defaults';
import { QuoteMakerWithPhoto } from './QuoteMakerWithPhoto';
import { VerifiedAuthor } from './Icon3D';
import { EngagementBar } from './EngagementBar';

interface BlogsAndQuotesProps {
  mode: 'blogs' | 'quotes';
  blogs: Blog[];
  quotes: Quote[];
  posters: Poster[];
  selectedBlog: Blog | null;
  onSelectBlog: (blog: Blog | null) => void;
  user?: User | null;
  onRequestSignIn?: () => void;
}

export const BlogsAndQuotes: React.FC<BlogsAndQuotesProps> = ({
  mode,
  blogs,
  quotes,
  posters,
  selectedBlog,
  onSelectBlog,
  user = null,
  onRequestSignIn,
}) => {
  const [posterIndex, setPosterIndex] = useState(0);
  const [cardQuote, setCardQuote] = useState<Quote | null>(null);
  const [cardTheme, setCardTheme] = useState<'parchment' | 'midnight' | 'emerald'>('midnight');
  const [busyExport, setBusyExport] = useState(false);

  const exportQuote = async (shareInstead = false) => {
    if (!cardQuote) return;
    setBusyExport(true);
    try {
      const blob = await exportLiteraryCardPng({
        body: cardQuote.text,
        author: cardQuote.author,
        category: cardQuote.source || 'উক্তি',
        theme: cardTheme,
      });
      if (shareInstead && navigator.share) {
        const file = new File([blob], 'mamarboi-quote.png', { type: 'image/png' });
        await navigator.share({ files: [file], title: cardQuote.author });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `quote-${cardQuote.id.slice(0, 8)}.png`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      // ignore
    } finally {
      setBusyExport(false);
    }
  };

  if (mode === 'blogs') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold font-serif-bn text-[var(--dp-heading)]">এক্সটারনাল ব্লগ সংকলন</h2>
          <p className="text-sm text-[var(--dp-muted)] mt-1">
            বাইরের ওয়েবসাইটের নির্বাচিত ব্লগ সরাসরি পপ-আপ রিডারে পড়ুন
          </p>
        </div>

        {blogs.length === 0 ? (
          <div className="p-10 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
            এখনো কোনো এক্সটারনাল ব্লগ যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 perspective-stage">
            {blogs.map((blog) => (
              <div
                key={blog.id}
                className="card-3d-elevate rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] overflow-hidden flex flex-col justify-between"
              >
                {blog.coverUrl && isSafeHttpUrl(blog.coverUrl) && (
                  <div className="aspect-video bg-[var(--dp-surface-alt)] overflow-hidden">
                    <img
                      src={blog.coverUrl}
                      alt={blog.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--dp-accent)]">
                      <Globe className="w-3.5 h-3.5" />
                      <span>{blog.siteName}</span>
                    </div>
                    <h3 className="font-bold text-lg mt-1.5 line-clamp-2 font-serif-bn">
                      {blog.title}
                    </h3>
                    <p className="text-xs text-[var(--dp-muted)] mt-2 line-clamp-3 leading-relaxed">
                      {blog.excerpt || blog.content.slice(0, 140)}
                    </p>
                  </div>
                  <div className="space-y-3 pt-3 border-t border-[var(--dp-border)]">
                    <EngagementBar
                      targetType="blog"
                      targetId={blog.id}
                      title={blog.title}
                      author={blog.author}
                      summary={blog.excerpt || blog.content.slice(0, 140)}
                      kindLabel={blog.siteName || 'ব্লগ'}
                      user={user}
                      onRequestSignIn={onRequestSignIn}
                      variant="compact"
                      onOpenCommentsExternal={() => onSelectBlog(blog)}
                    />
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--dp-border)]/60">
                      <span className="text-xs text-[var(--dp-muted)]">
                        <VerifiedAuthor name={blog.author} tickSize={12} />
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectBlog(blog)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-semibold cursor-pointer"
                      >
                        পপ-আপ রিডারে পড়ুন
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Popup Blog Reader */}
        {selectedBlog && (
          <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
            <div className="max-w-3xl w-full max-h-[92vh] rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex flex-col overflow-hidden shadow-2xl">
              <div className="px-5 py-4 border-b border-[var(--dp-border)] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--dp-accent)]">
                    {selectedBlog.siteName} • <VerifiedAuthor name={selectedBlog.author} tickSize={12} />
                  </div>
                  <h3 className="font-bold text-lg truncate font-serif-bn">
                    {selectedBlog.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isSafeHttpUrl(selectedBlog.sourceUrl) && (
                    <a
                      href={selectedBlog.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--dp-border)] text-xs font-semibold hover:bg-[var(--dp-surface-alt)]"
                    >
                      <span>মূল সাইট</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectBlog(null)}
                    className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-5">
                {selectedBlog.coverUrl && isSafeHttpUrl(selectedBlog.coverUrl) && (
                  <img
                    src={selectedBlog.coverUrl}
                    alt={selectedBlog.title}
                    className="w-full max-h-72 object-cover rounded-2xl border border-[var(--dp-border)]"
                  />
                )}
                <div className="text-base leading-loose whitespace-pre-line font-serif-bn">
                  {selectedBlog.content || selectedBlog.excerpt}
                </div>
                <EngagementBar
                  targetType="blog"
                  targetId={selectedBlog.id}
                  title={selectedBlog.title}
                  author={selectedBlog.author}
                  summary={selectedBlog.excerpt || selectedBlog.content.slice(0, 140)}
                  kindLabel={selectedBlog.siteName || 'ব্লগ'}
                  user={user}
                  onRequestSignIn={onRequestSignIn}
                  variant="full"
                  defaultCommentsOpen
                />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Quotes & Posters Carousel Mode + Original Quote Maker with Own Photo
  const safeIdx = posters.length > 0 ? posterIndex % posters.length : 0;
  const activePoster = posters[safeIdx];

  return (
    <div className="space-y-12">
      {/* Original MAMAR BOI Quote Maker with Own Photo */}
      <QuoteMakerWithPhoto />

      {/* Posters Carousel */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold font-serif-bn text-[var(--dp-heading)]">সাহিত্য পোস্টার ক্যারোসেল</h2>
            <p className="text-sm text-[var(--dp-muted)] mt-1">
              বিশেষ প্রদর্শনী ও সাহিত্য পোস্টার গ্যালারি
            </p>
          </div>
          {posters.length > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setPosterIndex((i) => (i - 1 + posters.length) % posters.length)
                }
                className="p-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPosterIndex((i) => (i + 1) % posters.length)}
                className="p-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {activePoster ? (
          <div className="card-3d-elevate rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] overflow-hidden grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-7 bg-[#101a36] max-h-[420px] flex items-center justify-center overflow-hidden">
              <img
                src={activePoster.imageUrl}
                alt={activePoster.title}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="md:col-span-5 p-6 flex flex-col justify-between space-y-4">
              <div>
                <span className="text-xs font-semibold text-[var(--dp-accent)]">
                  পোস্টার {safeIdx + 1} / {posters.length}
                </span>
                <h3 className="text-xl font-bold font-serif-bn mt-2">{activePoster.title}</h3>
                {activePoster.caption && (
                  <p className="text-sm text-[var(--dp-muted)] mt-2 leading-relaxed">
                    {activePoster.caption}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {posters.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPosterIndex(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === safeIdx ? 'w-7 bg-[var(--dp-accent)]' : 'w-2 bg-[var(--dp-border)]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
            এখনো কোনো পোস্টার যোগ করা হয়নি।
          </div>
        )}
      </section>

      {/* Quotes Grid with Card Export */}
      <section className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold font-serif-bn">সংক্ষিপ্ত উক্তি (Quotes)</h2>
          <p className="text-sm text-[var(--dp-muted)] mt-1">
            যেকোনো উক্তি সুন্দর ডিজাইনের ইমেজ কার্ড হিসেবে ডাউনলোড বা শেয়ার করুন
          </p>
        </div>

        {quotes.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
            এখনো কোনো উক্তি যোগ করা হয়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 perspective-stage">
            {quotes.map((q) => (
              <div
                key={q.id}
                className="card-3d-elevate rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <QuoteIcon className="w-6 h-6 text-[var(--dp-accent)] opacity-70" />
                  <p className="text-base font-serif-bn leading-relaxed">“{q.text}”</p>
                </div>
                <div className="space-y-3 pt-3 border-t border-[var(--dp-border)]">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold flex items-center gap-1">
                        <span>—</span>
                        <VerifiedAuthor name={q.author} tickSize={12} />
                      </div>
                      {q.source && <div className="text-[11px] text-[var(--dp-muted)]">{q.source}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCardQuote(q)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--dp-surface-alt)] border border-[var(--dp-border)] text-xs font-semibold hover:border-[var(--dp-accent)] cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                      <span>Card Export</span>
                    </button>
                  </div>
                  <EngagementBar
                    targetType="quote"
                    targetId={q.id}
                    title={`«${q.text.slice(0, 48)}${q.text.length > 48 ? '…' : ''}»`}
                    author={q.author}
                    summary={q.text}
                    kindLabel={q.source || 'উক্তি'}
                    firestoreCollection="quotes"
                    user={user}
                    onRequestSignIn={onRequestSignIn}
                    variant="compact"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quote Card Export Modal */}
      {cardQuote && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg">উক্তি কার্ড ডাউনলোড</h3>
              <button
                type="button"
                onClick={() => setCardQuote(null)}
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
              <p className="text-sm font-serif-bn leading-relaxed">“{cardQuote.text}”</p>
              <div className="text-xs font-bold flex items-center gap-1">
                <span>—</span>
                <VerifiedAuthor name={cardQuote.author} tickSize={12} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyExport}
                onClick={() => exportQuote(false)}
                className="py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>PNG ডাউনলোড</span>
              </button>
              <button
                type="button"
                disabled={busyExport}
                onClick={() => exportQuote(true)}
                className="py-2.5 rounded-xl bg-[var(--dp-accent)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>কার্ড শেয়ার</span>
              </button>
            </div>
            <EngagementBar
              targetType="quote"
              targetId={cardQuote.id}
              title={`«${cardQuote.text.slice(0, 48)}${cardQuote.text.length > 48 ? '…' : ''}»`}
              author={cardQuote.author}
              summary={cardQuote.text}
              kindLabel={cardQuote.source || 'উক্তি'}
              firestoreCollection="quotes"
              user={user}
              onRequestSignIn={onRequestSignIn}
              variant="full"
              defaultCommentsOpen
            />
          </div>
        </div>
      )}
    </div>
  );
};
