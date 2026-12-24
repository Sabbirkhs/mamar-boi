import { SupabaseFounderLink } from './supabase';

export interface FounderLinkPreset {
  label: string;
  placeholder: string;
}

export const FOUNDER_LINK_PRESETS: FounderLinkPreset[] = [
  { label: 'Facebook', placeholder: 'https://facebook.com/...' },
  { label: 'YouTube', placeholder: 'https://youtube.com/@...' },
  { label: 'Instagram', placeholder: 'https://instagram.com/...' },
  { label: 'LinkedIn', placeholder: 'https://linkedin.com/in/...' },
  { label: 'রকমারি ডট কম', placeholder: 'https://www.rokomari.com/...' },
  { label: 'TikTok', placeholder: 'https://tiktok.com/@...' },
  { label: 'Telegram', placeholder: 'https://t.me/...' },
  { label: 'X (Twitter)', placeholder: 'https://x.com/...' },
  { label: 'WhatsApp চ্যানেল', placeholder: 'https://whatsapp.com/channel/...' },
  { label: 'ওয়েবসাইট', placeholder: 'https://...' },
];

export const MAX_FOUNDER_LINKS = 40;

export function isSafeFounderLinkUrl(raw: string): boolean {
  const s = (raw || '').trim();
  if (!s) return false;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(s)) return true;
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeFounderUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^mailto:/i.test(trimmed)) {
    return isSafeFounderLinkUrl(trimmed) ? trimmed : '';
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return `mailto:${trimmed}`;
  }
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;
  return isSafeFounderLinkUrl(candidate) ? candidate : '';
}

export function sanitizeFounderLinksForSave(
  links: Array<{ id?: string; label?: string; url?: string; sort?: number }>
): SupabaseFounderLink[] {
  const out: SupabaseFounderLink[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < links.length && out.length < MAX_FOUNDER_LINKS; i++) {
    const item = links[i];
    const label = String(item?.label || '').trim().slice(0, 60);
    const url = normalizeFounderUrl(String(item?.url || ''));
    if (!label || !url) continue;
    let id = String(item?.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id || seenIds.has(id)) {
      id = `fl_${Date.now()}_${i}`;
    }
    seenIds.add(id);
    out.push({ id, label, url, sort: out.length });
  }
  return out;
}

export function resolveFounderLinks(
  baseLinks: SupabaseFounderLink[] = [],
  customLinksOverride: unknown
): SupabaseFounderLink[] {
  if (Array.isArray(customLinksOverride)) {
    return sanitizeFounderLinksForSave(
      customLinksOverride as Array<{ id?: string; label?: string; url?: string; sort?: number }>
    );
  }
  return sanitizeFounderLinksForSave(baseLinks);
}

export function createFounderLinkId(existingIds: string[]): string {
  const used = new Set(existingIds);
  let idx = 1;
  while (used.has(`fl_${Date.now()}_${idx}`)) idx++;
  return `fl_${Date.now()}_${idx}`;
}
