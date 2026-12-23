export interface MbTheme {
  id: string;
  name: string;
  color: string;
  dot: string;
  bg: string;
}

export const MB_THEMES: MbTheme[] = [
  { id: 'default', name: 'মামার বই', color: '#101a36', dot: '#b8893a', bg: '#fbf7ee' },
  { id: 'premium', name: 'রয়্যাল প্রিমিয়াম', color: '#0F2A33', dot: '#B4744A', bg: '#FAF7F3' },
  { id: 'islamic', name: 'ইসলামিক', color: '#0B3B2E', dot: '#D4AF37', bg: '#FBF8EE' },
  { id: 'rose', name: 'গোলাপ', color: '#5E1128', dot: '#E11D74', bg: '#FFF1F5' },
  { id: 'woodrose', name: 'কাঠ গোলাপ', color: '#4A202D', dot: '#D97757', bg: '#FDF6F0' },
  { id: 'mountain', name: 'পাহাড়', color: '#142F3D', dot: '#0EA5E9', bg: '#EFF6F9' },
  { id: 'love', name: 'ভালোবাসা', color: '#70123D', dot: '#F43F5E', bg: '#FFF0F5' },
  { id: 'sad', name: 'দুঃখ', color: '#1E2436', dot: '#64748B', bg: '#EAEFF5' },
  { id: 'smart', name: 'স্মার্ট', color: '#0F172A', dot: '#0284C7', bg: '#F1F5F9' },
  { id: 'green', name: 'সবুজ', color: '#0F3D2B', dot: '#10B981', bg: '#F0FDF6' },
  { id: 'thriller', name: 'থ্রিলার', color: '#18121E', dot: '#DC2626', bg: '#F4F1F6' },
  { id: 'romantic', name: 'রোমান্টিক', color: '#3D1C59', dot: '#EC4899', bg: '#FAF5FF' },
];

export const MB_THEME_STORAGE_KEY = 'mb_theme2';

export function getSavedMbTheme(): string {
  try {
    const saved = localStorage.getItem(MB_THEME_STORAGE_KEY);
    if (saved && MB_THEMES.some((t) => t.id === saved)) return saved;
  } catch {
    // ignore
  }
  return 'default';
}

export function applyMbTheme(id: string): string {
  const theme = MB_THEMES.find((t) => t.id === id) || MB_THEMES[0];
  try {
    document.documentElement.setAttribute('data-theme', theme.id);
    const mc = document.querySelector('meta[name="theme-color"]');
    if (mc) mc.setAttribute('content', theme.bg);
    localStorage.setItem(MB_THEME_STORAGE_KEY, theme.id);
  } catch {
    // ignore
  }
  return theme.id;
}
