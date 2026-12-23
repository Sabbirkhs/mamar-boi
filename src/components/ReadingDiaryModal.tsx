import React, { useState } from 'react';
import {
  X,
  Heart,
  Bookmark,
  Clock,
  NotebookPen,
  Plus,
  Trash2,
} from 'lucide-react';
import { PdfItem, ReadingDiaryEntry, Story } from '../types/dhushor';
import {
  getBookmarks,
  getFavorites,
  getReadingDiary,
  getReadingProgress,
  saveReadingDiary,
} from '../lib/defaults';

interface ReadingDiaryModalProps {
  open: boolean;
  onClose: () => void;
  stories: Story[];
  pdfs: PdfItem[];
  onOpenStory: (story: Story) => void;
  onOpenPdf: (pdf: PdfItem) => void;
}

export const ReadingDiaryModal: React.FC<ReadingDiaryModalProps> = ({
  open,
  onClose,
  stories,
  pdfs,
  onOpenStory,
  onOpenPdf,
}) => {
  const [tab, setTab] = useState<'progress' | 'saved' | 'diary'>('progress');
  const [diary, setDiary] = useState<ReadingDiaryEntry[]>(() => getReadingDiary());
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');

  if (!open) return null;

  const favIds = getFavorites();
  const bmIds = getBookmarks();
  const savedIds = Array.from(new Set([...favIds, ...bmIds]));
  const savedStories = stories.filter((s) => savedIds.includes(s.id));
  const progressList = getReadingProgress();

  const handleAddDiary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !note.trim()) return;
    const entry: ReadingDiaryEntry = {
      id: `${Date.now()}`,
      title: title.trim(),
      note: note.trim(),
      updatedAt: Date.now(),
    };
    const next = [entry, ...diary];
    setDiary(next);
    saveReadingDiary(next);
    setTitle('');
    setNote('');
  };

  const handleDeleteDiary = (id: string) => {
    const next = diary.filter((d) => d.id !== id);
    setDiary(next);
    saveReadingDiary(next);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="max-w-2xl w-full max-h-[88vh] rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex flex-col overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-[var(--dp-border)] flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <NotebookPen className="w-5 h-5 text-[var(--dp-accent)]" />
            <span>ব্যক্তিগত পাঠকের ডায়েরি ও তালিকা</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 px-4 pt-3 border-b border-[var(--dp-border)] pb-3">
          {[
            { id: 'progress', label: 'পড়া চালিয়ে যান', icon: Clock },
            { id: 'saved', label: `প্রিয় ও বুকমার্ক (${savedStories.length})`, icon: Heart },
            { id: 'diary', label: `পাঠ ডায়েরি (${diary.length})`, icon: Bookmark },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'progress' | 'saved' | 'diary')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === t.id
                  ? 'bg-[#101a36] text-white dark:bg-[#dfb15b] dark:text-[#101a36]'
                  : 'bg-[var(--dp-surface-alt)]'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === 'progress' && (
            <>
              {progressList.length === 0 ? (
                <p className="text-sm text-[var(--dp-muted)] text-center py-8">
                  আপনি এখনো কোনো লেখা বা পিডিএফ পড়া শুরু করেননি।
                </p>
              ) : (
                progressList.map((item) => (
                  <div
                    key={`${item.type}-${item.id}`}
                    className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{item.title}</div>
                      <div className="text-xs text-[var(--dp-muted)]">
                        {item.type === 'pdf' ? 'পিডিএফ' : 'সাহিত্য'} • {item.progressLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.type === 'story') {
                          const st = stories.find((s) => s.id === item.id);
                          if (st) {
                            onOpenStory(st);
                            onClose();
                          }
                        } else {
                          const pd = pdfs.find((p) => p.id === item.id);
                          if (pd) {
                            onOpenPdf(pd);
                            onClose();
                          }
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#101a36] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      আবার পড়ুন
                    </button>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'saved' && (
            <>
              {savedStories.length === 0 ? (
                <p className="text-sm text-[var(--dp-muted)] text-center py-8">
                  প্রিয় বা বুকমার্ক করা কোনো রচনা নেই।
                </p>
              ) : (
                savedStories.map((st) => (
                  <div
                    key={st.id}
                    className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{st.title}</div>
                      <div className="text-xs text-[var(--dp-muted)]">
                        {st.category} • {st.author}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenStory(st);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#9a6b24] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      পড়ুন
                    </button>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'diary' && (
            <div className="space-y-4">
              <form onSubmit={handleAddDiary} className="space-y-2.5 p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)]">
                <input
                  type="text"
                  placeholder="নোটের শিরোনাম বা বইয়ের নাম"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm"
                />
                <textarea
                  rows={3}
                  placeholder="আপনার পাঠ-অনুভূতি বা গুরুত্বপূর্ণ লাইন লিখে রাখুন..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101a36] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>ডায়েরিতে সংরক্ষণ করুন</span>
                </button>
              </form>

              <div className="space-y-2.5">
                {diary.map((d) => (
                  <div
                    key={d.id}
                    className="p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm">{d.title}</div>
                      <p className="text-xs text-[var(--dp-muted)] mt-1 whitespace-pre-line">
                        {d.note}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDiary(d.id)}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
