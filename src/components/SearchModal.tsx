import React, { useMemo, useState } from 'react';
import {
  Search,
  X,
  BookOpen,
  FileText,
  Tv,
  Film,
  Globe,
  Quote as QuoteIcon,
  Image as ImageIcon,
  Feather,
} from 'lucide-react';
import {
  ActiveSection,
  Blog,
  Book,
  PdfItem,
  Poster,
  Quote,
  RealityVideo,
  Story,
  VideoItem,
} from '../types/dhushor';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  stories: Story[];
  books: Book[];
  pdfs: PdfItem[];
  videos: VideoItem[];
  realityVideos: RealityVideo[];
  blogs: Blog[];
  posters: Poster[];
  quotes: Quote[];
  onPickStory: (story: Story) => void;
  onPickBook: (book: Book) => void;
  onPickPdf: (pdf: PdfItem) => void;
  onPickBlog: (blog: Blog) => void;
  onNavigateSection: (sec: ActiveSection) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  onClose,
  stories,
  books,
  pdfs,
  videos,
  realityVideos,
  blogs,
  posters,
  quotes,
  onPickStory,
  onPickBook,
  onPickPdf,
  onPickBlog,
  onNavigateSection,
}) => {
  const [q, setQ] = useState('');

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];

    const matches: Array<{
      id: string;
      typeLabel: string;
      title: string;
      subtitle: string;
      icon: React.ReactNode;
      onClick: () => void;
    }> = [];

    for (const s of stories) {
      if (
        s.title.toLowerCase().includes(term) ||
        s.author.toLowerCase().includes(term) ||
        s.category.toLowerCase().includes(term) ||
        (s.religionName || '').toLowerCase().includes(term) ||
        s.content.toLowerCase().includes(term)
      ) {
        matches.push({
          id: `st-${s.id}`,
          typeLabel: s.kind === 'religion' ? 'বিশ্বধর্ম' : s.category,
          title: s.title,
          subtitle: s.author,
          icon: <Feather className="w-4 h-4 text-amber-600" />,
          onClick: () => {
            onPickStory(s);
            onClose();
          },
        });
      }
    }

    for (const b of books) {
      if (
        b.title.toLowerCase().includes(term) ||
        b.author.toLowerCase().includes(term) ||
        b.description.toLowerCase().includes(term)
      ) {
        matches.push({
          id: `bk-${b.id}`,
          typeLabel: 'বই',
          title: b.title,
          subtitle: `${b.author} • ৳${b.price}`,
          icon: <BookOpen className="w-4 h-4 text-indigo-600" />,
          onClick: () => {
            onPickBook(b);
            onClose();
          },
        });
      }
    }

    for (const p of pdfs) {
      if (
        p.title.toLowerCase().includes(term) ||
        p.author.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term)
      ) {
        matches.push({
          id: `pdf-${p.id}`,
          typeLabel: 'পিডিএফ',
          title: p.title,
          subtitle: `${p.author} • ${p.accessType === 'premium' ? 'প্রিমিয়াম' : 'ফ্রি'}`,
          icon: <FileText className="w-4 h-4 text-emerald-600" />,
          onClick: () => {
            onPickPdf(p);
            onClose();
          },
        });
      }
    }

    for (const bl of blogs) {
      if (
        bl.title.toLowerCase().includes(term) ||
        bl.siteName.toLowerCase().includes(term) ||
        bl.excerpt.toLowerCase().includes(term)
      ) {
        matches.push({
          id: `bl-${bl.id}`,
          typeLabel: 'ব্লগ',
          title: bl.title,
          subtitle: bl.siteName,
          icon: <Globe className="w-4 h-4 text-sky-600" />,
          onClick: () => {
            onPickBlog(bl);
            onClose();
          },
        });
      }
    }

    for (const v of videos) {
      if (
        v.title.toLowerCase().includes(term) ||
        v.channelName.toLowerCase().includes(term)
      ) {
        matches.push({
          id: `vid-${v.id}`,
          typeLabel: 'ভিডিও',
          title: v.title,
          subtitle: v.channelName,
          icon: <Tv className="w-4 h-4 text-red-600" />,
          onClick: () => {
            onNavigateSection('videos');
            onClose();
          },
        });
      }
    }

    for (const rv of realityVideos) {
      if (
        rv.title.toLowerCase().includes(term) ||
        rv.category.toLowerCase().includes(term) ||
        rv.description.toLowerCase().includes(term)
      ) {
        matches.push({
          id: `rv-${rv.id}`,
          typeLabel: 'ডকুমেন্টারি',
          title: rv.title,
          subtitle: rv.category,
          icon: <Film className="w-4 h-4 text-purple-600" />,
          onClick: () => {
            onNavigateSection('reality');
            onClose();
          },
        });
      }
    }

    for (const qt of quotes) {
      if (qt.text.toLowerCase().includes(term) || qt.author.toLowerCase().includes(term)) {
        matches.push({
          id: `qt-${qt.id}`,
          typeLabel: 'উক্তি',
          title: qt.text.slice(0, 80),
          subtitle: qt.author,
          icon: <QuoteIcon className="w-4 h-4 text-amber-500" />,
          onClick: () => {
            onNavigateSection('quotes');
            onClose();
          },
        });
      }
    }

    for (const ps of posters) {
      if (ps.title.toLowerCase().includes(term) || (ps.caption || '').toLowerCase().includes(term)) {
        matches.push({
          id: `ps-${ps.id}`,
          typeLabel: 'পোস্টার',
          title: ps.title,
          subtitle: ps.caption || 'পোস্টার',
          icon: <ImageIcon className="w-4 h-4 text-pink-600" />,
          onClick: () => {
            onNavigateSection('quotes');
            onClose();
          },
        });
      }
    }

    return matches.slice(0, 30);
  }, [q, stories, books, pdfs, videos, realityVideos, blogs, posters, quotes]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-start justify-center p-4 pt-16">
      <div className="max-w-2xl w-full rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] shadow-2xl overflow-hidden">
        <div className="p-4 border-b border-[var(--dp-border)] flex items-center gap-3">
          <Search className="w-5 h-5 text-[var(--dp-accent)] shrink-0" />
          <input
            type="text"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="গল্প, বই, পিডিএফ, ভিডিও, ডকুমেন্টারি, ব্লগ বা উক্তি খুঁজুন..."
            className="flex-1 bg-transparent outline-none text-sm sm:text-base"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3">
          {!q.trim() ? (
            <div className="p-8 text-center text-xs text-[var(--dp-muted)]">
              সবগুলো বিভাগ (গল্প, বই, পিডিএফ, ভিডিও, ডকুমেন্টারি, ব্লগ, পোস্টার ও উক্তি) থেকে একসাথে খুঁজতে লিখুন।
            </div>
          ) : results.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--dp-muted)]">
              “{q}” এর জন্য কোনো ফলাফল পাওয়া যায়নি।
            </div>
          ) : (
            <div className="space-y-1.5">
              {results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="w-full text-left p-3 rounded-xl hover:bg-[var(--dp-surface-alt)] flex items-center gap-3 transition cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-[var(--dp-surface-alt)] flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm truncate">{item.title}</div>
                    <div className="text-xs text-[var(--dp-muted)] truncate">{item.subtitle}</div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--dp-surface-alt)] text-[var(--dp-accent)] shrink-0">
                    {item.typeLabel}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
