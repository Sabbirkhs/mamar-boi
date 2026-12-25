import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  ShoppingBag,
  Moon,
  Sun,
  Shield,
  NotebookPen,
  Download,
  WifiOff,
  LogIn,
  LogOut,
  Palette,
  Menu,
  X,
  Home,
  Library,
  User as UserIcon,
  Check,
  Feather,
} from 'lucide-react';
import { ActiveSection } from '../types/dhushor';
import { User } from '../lib/firebase';
import { MB_THEMES } from '../lib/themes';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface NavbarProps {
  activeSection: ActiveSection;
  onSelectSection: (sec: ActiveSection) => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
  onOpenDiary: () => void;
  cartCount: number;
  darkMode: boolean;
  onToggleDark: () => void;
  themeId: string;
  onSelectTheme: (id: string) => void;
  user: User | null;
  sbUserEmail?: string;
  isAdmin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const PRIMARY_NAV: Array<{ id: ActiveSection; label: string }> = [
  { id: 'home', label: 'হোম' },
  { id: 'bookshelf', label: 'বইঘর' },
  { id: 'library', label: 'লাইব্রেরি' },
  { id: 'pdf', label: 'পিডিএফ' },
  { id: 'shop', label: 'দোকান' },
];

const MORE_NAV: Array<{ id: ActiveSection; label: string }> = [
  { id: 'religions', label: 'বিশ্বধর্ম কর্নার' },
  { id: 'blogs', label: 'ব্লগ ও কমিউনিটি' },
  { id: 'quotes', label: 'উক্তি ও পোস্টার' },
  { id: 'videos', label: 'ভিডিও ও অডিও' },
  { id: 'reality', label: 'ডকুমেন্টারি' },
];

export const OfflineIndicator: React.FC = () => {
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const onOff = () => setOffline(true);
    const onOn = () => setOffline(false);
    window.addEventListener('offline', onOff);
    window.addEventListener('online', onOn);
    return () => {
      window.removeEventListener('offline', onOff);
      window.removeEventListener('online', onOn);
    };
  }, []);

  if (!offline) return null;
  return (
    <div className="bg-[var(--dp-navy)] text-[#fbf7ee] text-xs py-1.5 px-4 flex items-center justify-center gap-2 font-medium">
      <WifiOff className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
      <span>আপনি এখন অফলাইনে আছেন — সংরক্ষিত কনটেন্ট দেখা যাচ্ছে</span>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!promptEvent || installed) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === 'accepted') setPromptEvent(null);
      }}
      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[var(--dp-accent)] text-white text-xs font-semibold hover:opacity-90 transition cursor-pointer whitespace-nowrap"
    >
      <Download className="w-3.5 h-3.5" />
      <span>অ্যাপ ইনস্টল করুন</span>
    </button>
  );
};

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onSelectSection,
  onOpenSearch,
  onOpenCart,
  onOpenDiary,
  cartCount,
  darkMode,
  onToggleDark,
  themeId,
  onSelectTheme,
  user,
  sbUserEmail = '',
  isAdmin,
  onSignIn,
  onSignOut,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const isLibraryActive =
    activeSection === 'library' ||
    activeSection === 'religions' ||
    activeSection === 'blogs' ||
    activeSection === 'quotes' ||
    activeSection === 'videos' ||
    activeSection === 'reality';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--dp-border)] bg-[var(--dp-bg)]/92 backdrop-blur-md">
        <OfflineIndicator />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark + Original MAMAR BOI Logo */}
          <button
            type="button"
            onClick={() => {
              onSelectSection('home');
              setMenuOpen(false);
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 group"
          >
            <img
              src="/mamar-boi-logo.jpg"
              alt="MAMAR BOI"
              className="w-9 h-9 rounded-full object-cover border border-[var(--dp-border)] p-0.5 bg-white shrink-0 transition group-hover:scale-105"
            />
            <div className="leading-none">
              <div className="font-serif-bn font-bold text-lg text-[var(--dp-heading)] tracking-tight whitespace-nowrap">
                মামার বই
              </div>
              <div className="text-[10px] font-semibold tracking-[0.14em] text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] mt-0.5 uppercase whitespace-nowrap">
                MAMAR BOI
              </div>
            </div>
          </button>

          {/* Zone 2: Clean Single-Line Primary Nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {PRIMARY_NAV.map((item) => {
              const active =
                item.id === 'library' ? isLibraryActive : activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`relative px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer rounded-lg ${
                    active
                      ? 'text-[var(--dp-heading)] bg-[var(--dp-surface-alt)]'
                      : 'text-[var(--dp-muted)] hover:text-[var(--dp-heading)] hover:bg-[var(--dp-surface-alt)]/60'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-3 right-3 bottom-1 h-0.5 rounded-full bg-[var(--dp-accent)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Focused Actions (Search, Cart, Theme, Menu) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-semibold text-[var(--dp-ink)] hover:border-[var(--dp-accent)] transition cursor-pointer whitespace-nowrap shrink-0"
              aria-label="খুঁজুন"
            >
              <Search className="w-4 h-4 text-[var(--dp-accent)]" />
              <span className="hidden sm:inline">খুঁজুন</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              className="relative p-2 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)] transition cursor-pointer shrink-0"
              title="বইয়ের ঝুড়ি"
              aria-label="বইয়ের ঝুড়ি"
            >
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[var(--dp-accent)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            {/* 12 Original Themes Switcher */}
            <div className="relative" ref={themeRef}>
              <button
                type="button"
                onClick={() => setThemeOpen((v) => !v)}
                className="p-2 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)] transition cursor-pointer shrink-0"
                title="কালার থিম পরিবর্তন করুন (১২টি থিম)"
                aria-label="থিম"
              >
                <Palette className="w-4 h-4 text-[var(--dp-accent)]" />
              </button>

              {themeOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] shadow-xl p-3 z-50 space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold text-[var(--dp-heading)]">কালার থিম</span>
                    <button
                      type="button"
                      onClick={onToggleDark}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--dp-border)] text-[11px] font-semibold hover:bg-[var(--dp-surface-alt)] cursor-pointer"
                    >
                      {darkMode ? (
                        <>
                          <Sun className="w-3.5 h-3.5 text-amber-500" />
                          <span>লাইট</span>
                        </>
                      ) : (
                        <>
                          <Moon className="w-3.5 h-3.5" />
                          <span>ডার্ক</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto scrollbar-thin">
                    {MB_THEMES.map((t) => {
                      const active = !darkMode && themeId === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            if (darkMode) onToggleDark();
                            onSelectTheme(t.id);
                            setThemeOpen(false);
                          }}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-left text-xs font-medium border transition cursor-pointer ${
                            active
                              ? 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)] font-bold'
                              : 'border-[var(--dp-border)] hover:bg-[var(--dp-surface-alt)]/60 text-[var(--dp-ink)]'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                            style={{ background: `linear-gradient(135deg, ${t.color} 50%, ${t.dot} 50%)` }}
                          />
                          <span className="truncate flex-1">{t.name}</span>
                          {active && <Check className="w-3 h-3 text-[var(--dp-accent)] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectSection('admin')}
                className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  activeSection === 'admin'
                    ? 'bg-[var(--dp-accent)] text-white'
                    : 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>অ্যাডমিন</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectSection('account')}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeSection === 'account' || activeSection === 'writer'
                  ? 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)]'
                  : user || sbUserEmail
                  ? 'border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-heading)] hover:border-[var(--dp-accent)]'
                  : 'border-[var(--dp-navy)] bg-[var(--dp-navy)] text-[#fbf7ee] hover:opacity-90'
              }`}
            >
              {user || sbUserEmail ? (
                <>
                  <UserIcon className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                  <span className="max-w-[92px] truncate">
                    {user?.displayName?.split(' ')[0] ||
                      user?.email?.split('@')[0] ||
                      sbUserEmail.split('@')[0] ||
                      'প্রোফাইল'}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                  <span>লগইন</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="p-2 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)] transition cursor-pointer shrink-0"
              aria-label="মেনু"
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-down Clean Menu Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex justify-end"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            className="w-80 max-w-[90vw] h-full bg-[var(--dp-bg)] border-l border-[var(--dp-border)] shadow-2xl p-5 flex flex-col justify-between overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-[var(--dp-border)] pb-4">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/mamar-boi-logo.jpg"
                    alt="MAMAR BOI"
                    className="w-8 h-8 rounded-full border border-[var(--dp-border)]"
                  />
                  <span className="font-serif-bn font-bold text-base text-[var(--dp-heading)]">
                    মামার বই মেনু
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--dp-muted)]">
                  প্রধান বিভাগ
                </div>
                {PRIMARY_NAV.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      setMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                      activeSection === item.id
                        ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                        : 'hover:bg-[var(--dp-surface-alt)] text-[var(--dp-ink)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--dp-muted)]">
                  লাইব্রেরি ও মিডিয়া
                </div>
                {MORE_NAV.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      setMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                      activeSection === item.id
                        ? 'bg-[var(--dp-surface-alt)] text-[var(--dp-heading)] font-bold'
                        : 'hover:bg-[var(--dp-surface-alt)] text-[var(--dp-ink)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--dp-border)]">
                <button
                  type="button"
                  onClick={() => {
                    onOpenDiary();
                    setMenuOpen(false);
                  }}
                  className="w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm font-semibold hover:border-[var(--dp-accent)] transition cursor-pointer"
                >
                  <NotebookPen className="w-4 h-4 text-[var(--dp-accent)]" />
                  <span>পাঠকের ডায়েরি ও বুকমার্ক</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSelectSection('account');
                    setMenuOpen(false);
                  }}
                  className={`w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                    activeSection === 'account'
                      ? 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)]'
                      : 'border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)]'
                  }`}
                >
                  <UserIcon className="w-4 h-4 text-[var(--dp-accent)]" />
                  <span>আমার প্রোফাইল ও অর্ডার</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSelectSection('writer');
                    setMenuOpen(false);
                  }}
                  className={`w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                    activeSection === 'writer'
                      ? 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)]'
                      : 'border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] hover:border-[var(--dp-accent)]'
                  }`}
                >
                  <Feather className="w-4 h-4 text-[var(--dp-accent)]" />
                  <span>লেখক ও প্রতিষ্ঠাতা ড্যাশবোর্ড</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection('admin');
                      setMenuOpen(false);
                    }}
                    className="w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-sm font-semibold cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-[var(--dp-accent)]" />
                    <span>অ্যাডমিন প্যানেল</span>
                  </button>
                )}

                <PWAInstallButton />
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--dp-border)] space-y-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    setMenuOpen(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm font-semibold hover:bg-[var(--dp-surface-alt)] cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>লগআউট ({user.displayName || user.email?.split('@')[0]})</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection('account');
                      setMenuOpen(false);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-sm font-semibold cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 text-[var(--dp-accent)]" />
                    <span>{sbUserEmail ? `প্রোফাইল (${sbUserEmail.split('@')[0]})` : 'লগইন / অ্যাকাউন্ট তৈরি'}</span>
                  </button>
                  {!sbUserEmail && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignIn();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-xs font-semibold hover:border-[var(--dp-accent)] cursor-pointer"
                    >
                      <span>দ্রুত Google লগইন</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Original MAMAR BOI Mobile Bottom Tabbar */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="lg:hidden fixed left-0 right-0 bottom-0 z-30 border-t border-[var(--dp-border)] bg-[var(--dp-surface)]/95 backdrop-blur-md grid grid-cols-4 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))] shadow-[0_-6px_20px_rgba(16,26,54,0.08)]"
      >
        <button
          type="button"
          onClick={() => onSelectSection('home')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeSection === 'home' ? 'text-[var(--dp-heading)]' : 'text-[var(--dp-muted)]'
          }`}
        >
          <Home className={`w-5 h-5 ${activeSection === 'home' ? 'text-[var(--dp-accent)]' : ''}`} />
          <span>হোম</span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex flex-col items-center gap-0.5 text-[11px] font-semibold text-[var(--dp-muted)] cursor-pointer"
        >
          <Search className="w-5 h-5" />
          <span>বই খুঁজুন</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('library')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            isLibraryActive ? 'text-[var(--dp-heading)]' : 'text-[var(--dp-muted)]'
          }`}
        >
          <Library className={`w-5 h-5 ${isLibraryActive ? 'text-[var(--dp-accent)]' : ''}`} />
          <span>লাইব্রেরি</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('account')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeSection === 'account' || activeSection === 'writer'
              ? 'text-[var(--dp-heading)]'
              : 'text-[var(--dp-muted)]'
          }`}
        >
          <UserIcon
            className={`w-5 h-5 ${
              activeSection === 'account' || activeSection === 'writer'
                ? 'text-[var(--dp-accent)]'
                : ''
            }`}
          />
          <span>প্রোফাইল</span>
        </button>
      </nav>
    </>
  );
};
