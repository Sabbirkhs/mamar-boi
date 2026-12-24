import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Globe,
  Link2,
  Mail,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { SupabaseFounderLink } from '../lib/supabase';
import { saveEntityEdit } from '../lib/adminOverrides';
import {
  createFounderLinkId,
  FOUNDER_LINK_PRESETS,
  MAX_FOUNDER_LINKS,
  normalizeFounderUrl,
  sanitizeFounderLinksForSave,
} from '../lib/founderLinks';
import { Icon3D } from './Icon3D';

interface FounderLinksManagerProps {
  links: SupabaseFounderLink[];
  onRefreshAll: () => Promise<void> | void;
  title?: string;
  subtitle?: string;
}

export const FounderLinksManager: React.FC<FounderLinksManagerProps> = ({
  links,
  onRefreshAll,
  title = 'প্রতিষ্ঠাতা ও প্রতিষ্ঠান পরিচিতির লিঙ্কসমূহ',
  subtitle = 'যত খুশি সোশ্যাল, ওয়েবসাইট, YouTube, Instagram, রকমারি বা যোগাযোগের লিঙ্ক যুক্ত, পরিবর্তন বা মুছতে পারবেন।',
}) => {
  const [items, setItems] = useState<SupabaseFounderLink[]>(() =>
    sanitizeFounderLinksForSave(links)
  );
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [urlPlaceholder, setUrlPlaceholder] = useState('https://...');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editUrl, setEditUrl] = useState('');

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setItems(sanitizeFounderLinksForSave(links));
  }, [links]);

  const persistLinks = async (next: SupabaseFounderLink[], successText: string) => {
    const cleaned = sanitizeFounderLinksForSave(next);
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await saveEntityEdit('founder', '1', { custom_links: cleaned });
      setItems(cleaned);
      await onRefreshAll();
      setMsg(successText);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'লিঙ্ক সংরক্ষণ করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr('');
    setMsg('');
    const label = newLabel.trim();
    const normalized = normalizeFounderUrl(newUrl);
    if (!label) {
      setErr('অনুগ্রহ করে লিঙ্কের একটি নাম লিখুন (যেমন: YouTube বা Instagram)।');
      return;
    }
    if (!normalized) {
      setErr('অনুগ্রহ করে সঠিক লিঙ্ক দিন (যেমন: https://youtube.com/@... অথবা ইমেইল)।');
      return;
    }
    if (items.length >= MAX_FOUNDER_LINKS) {
      setErr(`সর্বোচ্চ ${MAX_FOUNDER_LINKS}টি লিঙ্ক যুক্ত করা যাবে।`);
      return;
    }
    const next: SupabaseFounderLink[] = [
      ...items,
      {
        id: createFounderLinkId(items.map((l) => l.id)),
        label,
        url: normalized,
        sort: items.length,
      },
    ];
    await persistLinks(next, `«${label}» লিঙ্ক সফলভাবে যুক্ত ও সংরক্ষণ হয়েছে!`);
    setNewLabel('');
    setNewUrl('');
  };

  const handleDelete = async (item: SupabaseFounderLink) => {
    const next = items.filter((l) => l.id !== item.id);
    await persistLinks(next, `«${item.label}» লিঙ্ক মুছে ফেলা হয়েছে।`);
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const tmp = copy[index];
    copy[index] = copy[target];
    copy[target] = tmp;
    await persistLinks(copy, 'লিঙ্কের ক্রম আপডেট হয়েছে!');
  };

  const startEdit = (item: SupabaseFounderLink) => {
    setEditingId(item.id);
    setEditLabel(item.label);
    setEditUrl(item.url);
    setErr('');
    setMsg('');
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const label = editLabel.trim();
    const normalized = normalizeFounderUrl(editUrl);
    if (!label || !normalized) {
      setErr('সঠিক নাম ও বৈধ লিঙ্ক দিন।');
      return;
    }
    const next = items.map((l) =>
      l.id === editingId ? { ...l, label, url: normalized } : l
    );
    setEditingId(null);
    await persistLinks(next, `«${label}» লিঙ্ক আপডেট হয়েছে!`);
  };

  return (
    <div className="surface-3d rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dp-border)] pb-3.5">
        <div className="flex items-center gap-3">
          <Icon3D icon={Link2} tone="sky" size="md" />
          <div>
            <h3 className="font-serif-bn text-lg font-bold text-[var(--dp-heading)]">
              {title}
            </h3>
            <p className="text-xs text-[var(--dp-muted)]">{subtitle}</p>
          </div>
        </div>
        <div className="px-3 py-1 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs font-bold text-[var(--dp-heading)] tabular-nums">
          মোট {items.length} / {MAX_FOUNDER_LINKS}টি লিঙ্ক
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {err}
        </div>
      )}

      {/* Quick Presets */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold text-[var(--dp-muted)]">
          দ্রুত নির্বাচন (ক্লিক করলেই নাম বসে যাবে):
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FOUNDER_LINK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setNewLabel(preset.label);
                setUrlPlaceholder(preset.placeholder);
              }}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition ${
                newLabel === preset.label
                  ? 'border-[var(--dp-accent)] bg-[var(--dp-accent)]/15 text-[var(--dp-heading)]'
                  : 'border-[var(--dp-border)] bg-[var(--dp-bg)] hover:border-[var(--dp-accent)] text-[var(--dp-ink)]'
              }`}
            >
              + {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add New Link Row (avoid nested <form> in case embedded inside another section) */}
      <div className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            placeholder="লিঙ্কের নাম (যেমন: Instagram, LinkedIn)"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            className="sm:col-span-4 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs sm:text-sm"
          />
          <input
            type="text"
            placeholder={urlPlaceholder}
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            className="sm:col-span-5 px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs sm:text-sm"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => handleAdd()}
            className="sm:col-span-3 btn-3d-gold px-4 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{busy ? 'সেভ হচ্ছে...' : 'লিঙ্ক যুক্ত করুন'}</span>
          </button>
        </div>
      </div>

      {/* Existing Links List */}
      <div className="space-y-2">
        {items.length === 0 ? (
          <div className="p-6 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-xs text-[var(--dp-muted)]">
            এখনো কোনো অতিরিক্ত লিঙ্ক যুক্ত করা হয়নি। উপরে নাম ও লিঙ্ক লিখে «লিঙ্ক যুক্ত করুন» বাটনে ক্লিক করুন।
          </div>
        ) : (
          items.map((item, idx) => {
            const isEditing = editingId === item.id;
            const isMail = item.url.toLowerCase().startsWith('mailto:');
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                {isEditing ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-[var(--dp-accent)] bg-[var(--dp-surface)] text-xs"
                    />
                    <input
                      type="text"
                      value={editUrl}
                      onChange={(e) => setEditUrl(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-[var(--dp-accent)] bg-[var(--dp-surface)] text-xs"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-[var(--dp-surface)] border border-[var(--dp-border)] flex items-center justify-center shrink-0">
                      {isMail ? (
                        <Mail className="w-4 h-4 text-[var(--dp-accent)]" />
                      ) : (
                        <Globe className="w-4 h-4 text-[var(--dp-accent)]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm text-[var(--dp-heading)] truncate">
                        {item.label}
                      </div>
                      <a
                        href={item.url}
                        target={isMail ? undefined : '_blank'}
                        rel={isMail ? undefined : 'noopener noreferrer'}
                        className="text-[11px] text-[var(--dp-muted)] hover:text-[var(--dp-accent)] truncate inline-flex items-center gap-1 max-w-full"
                      >
                        <span className="truncate">{item.url}</span>
                        {!isMail && <ExternalLink className="w-3 h-3 shrink-0" />}
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-1.5 shrink-0">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={saveEdit}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>সেভ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-semibold cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy || idx === 0}
                        onClick={() => handleMove(idx, -1)}
                        aria-label="উপরে নিন"
                        className="p-1.5 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy || idx === items.length - 1}
                        onClick={() => handleMove(idx, 1)}
                        aria-label="নিচে নিন"
                        className="p-1.5 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEdit(item)}
                        aria-label="এডিট করুন"
                        className="p-1.5 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(item)}
                        aria-label="মুছে ফেলুন"
                        className="p-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
