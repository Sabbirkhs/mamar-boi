import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActiveSection,
  Blog,
  Book,
  OrderCartItem,
  PdfItem,
  Poster,
  Quote,
  RealityVideo,
  SiteSettings,
  Story,
  VideoItem,
} from './types/dhushor';
import {
  auth,
  ErrorBoundary,
  isVerifiedAdmin,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
  testConnection,
  User,
} from './lib/firebase';
import {
  getCachedCollection,
  getCachedDoc,
  onQuotaStatusChange,
} from './lib/cache';
import { DEFAULT_SITE_SETTINGS } from './lib/defaults';
import { applyMbTheme, getSavedMbTheme } from './lib/themes';
import {
  DEFAULT_SB_SETTINGS,
  loadSupabasePublicData,
  mapSupabaseBook,
  mergeBooks,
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
  SupabasePromo,
  SupabaseSiteSettings,
  SupabaseTestimonial,
  SupabaseWriter,
} from './lib/supabase';
import { applyListOverrides, loadAdminOverrides } from './lib/adminOverrides';
import { resolveFounderLinks } from './lib/founderLinks';
import { mapAuthErrorToBengali } from './lib/authErrors';
import { getSavedSbSession } from './lib/supabaseAuth';
import { Navbar } from './components/Navbar';
import { HeroAndProfile } from './components/HeroAndProfile';
import { BookshelfAndShop } from './components/BookshelfAndShop';
import { LibraryAndReligions } from './components/LibraryAndReligions';
import { BlogsAndQuotes } from './components/BlogsAndQuotes';
import { PdfLibraryAndReader } from './components/PdfLibraryAndReader';
import { VideoGalleries } from './components/VideoGalleries';
import { SearchModal } from './components/SearchModal';
import { ReadingDiaryModal } from './components/ReadingDiaryModal';
import { AdminPanel } from './components/AdminPanel';
import { AccountAndWriter } from './components/AccountAndWriter';
import { ProductDetailPage } from './components/ProductDetailPage';
import { ClassicPanelId } from './components/ClassicLibraryPanels';

const CART_KEY = 'dp_cart_v1';
const DARK_KEY = 'dp_dark_v1';

function loadInitialCart(): OrderCartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    return raw ? (JSON.parse(raw) as OrderCartItem[]) : [];
  } catch {
    return [];
  }
}

const VALID_SECTIONS: ActiveSection[] = [
  'home',
  'bookshelf',
  'library',
  'religions',
  'pdf',
  'shop',
  'videos',
  'reality',
  'blogs',
  'quotes',
  'account',
  'writer',
  'admin',
];

function getInitialSection(): ActiveSection {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab') as ActiveSection | null;
    if (tab && VALID_SECTIONS.includes(tab)) return tab;
  } catch {
    // ignore
  }
  return 'home';
}

export function AppContent() {
  const [activeSection, setActiveSection] = useState<ActiveSection>(getInitialSection);
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [sbUserEmail, setSbUserEmail] = useState<string>(
    () => getSavedSbSession()?.user?.email || ''
  );
  const [themeId, setThemeId] = useState<string>(() => getSavedMbTheme());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DARK_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [quotaNotice, setQuotaNotice] = useState(false);
  const [loading, setLoading] = useState(true);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [stories, setStories] = useState<Story[]>([]);
  const [firestoreBooks, setFirestoreBooks] = useState<Book[]>([]);
  const [supabaseBooks, setSupabaseBooks] = useState<Book[]>([]);
  const [supabaseRawBooks, setSupabaseRawBooks] = useState<SupabaseBookRaw[]>([]);
  const [supabaseAuthors, setSupabaseAuthors] = useState<SupabaseAuthor[]>([]);
  const [supabaseWriters, setSupabaseWriters] = useState<SupabaseWriter[]>([]);
  const [supabaseContribs, setSupabaseContribs] = useState<SupabaseContrib[]>([]);
  const [supabaseAudio, setSupabaseAudio] = useState<SupabaseAudioTrack[]>([]);
  const [supabaseJointBooks, setSupabaseJointBooks] = useState<SupabaseJointBook[]>([]);
  const [supabaseBlogPosts, setSupabaseBlogPosts] = useState<SupabaseCommunityPost[]>([]);
  const [supabaseExchangePosts, setSupabaseExchangePosts] = useState<SupabaseCommunityPost[]>([]);
  const [supabaseTestimonials, setSupabaseTestimonials] = useState<SupabaseTestimonial[]>([]);
  const [supabasePromos, setSupabasePromos] = useState<SupabasePromo[]>([]);
  const [supabaseBestPosts, setSupabaseBestPosts] = useState<SupabaseBestPost[]>([]);
  const [founderProfile, setFounderProfile] = useState<SupabaseFounderProfile | null>(null);
  const [founderLinks, setFounderLinks] = useState<SupabaseFounderLink[]>([]);
  const [founderPosts, setFounderPosts] = useState<SupabaseFounderPost[]>([]);
  const [sbSettings, setSbSettings] = useState<SupabaseSiteSettings>(DEFAULT_SB_SETTINGS);
  const [pdfs, setPdfs] = useState<PdfItem[]>([]);
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [posters, setPosters] = useState<Poster[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [realityVideos, setRealityVideos] = useState<RealityVideo[]>([]);

  // Interactive modals & drawers
  const [searchOpen, setSearchOpen] = useState(false);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<OrderCartItem[]>(loadInitialCart);

  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [selectedPdf, setSelectedPdf] = useState<PdfItem | null>(null);
  const [selectedBlog, setSelectedBlog] = useState<Blog | null>(null);
  const [pdfFilterPreset, setPdfFilterPreset] = useState<'all' | 'free' | 'premium'>('all');
  const [libraryPanelPreset, setLibraryPanelPreset] = useState<ClassicPanelId>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authPopupHelp, setAuthPopupHelp] = useState(false);
  const [authDomainHelp, setAuthDomainHelp] = useState(false);

  const clearAuthError = useCallback(() => {
    setAuthError('');
    setAuthPopupHelp(false);
    setAuthDomainHelp(false);
  }, []);

  // Merge Firestore + existing MAMAR BOI Supabase books cleanly
  const books = useMemo(
    () => mergeBooks(firestoreBooks, supabaseBooks),
    [firestoreBooks, supabaseBooks]
  );

  // Apply selected MAMAR BOI theme
  useEffect(() => {
    applyMbTheme(themeId);
  }, [themeId]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(DARK_KEY, darkMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    clearAuthError();
    try {
      const cred = await signInWithGoogle();
      if (isVerifiedAdmin(cred.user)) {
        setSelectedBook(null);
        setActiveSection('admin');
      }
    } catch (err) {
      const mapped = mapAuthErrorToBengali(err);
      console.warn('Google sign-in failed:', mapped.code, err);
      setAuthError(mapped.message);
      setAuthPopupHelp(mapped.suggestPopupHelp);
      setAuthDomainHelp(mapped.suggestDomainHelp);
    } finally {
      setAuthBusy(false);
    }
  }, [clearAuthError]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    const syncSbEmail = () => {
      setSbUserEmail(getSavedSbSession()?.user?.email || '');
    };
    window.addEventListener('mb:sb-auth-change', syncSbEmail);
    window.addEventListener('storage', syncSbEmail);
    const unsubQuota = onQuotaStatusChange(setQuotaNotice);
    testConnection();
    return () => {
      unsubAuth();
      window.removeEventListener('mb:sb-auth-change', syncSbEmail);
      window.removeEventListener('storage', syncSbEmail);
      unsubQuota();
    };
  }, []);

  const loadAllData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const [
        remoteSettings,
        remoteStories,
        remoteBooks,
        remotePdfs,
        remoteBlogs,
        remoteQuotes,
        remotePosters,
        remoteVideos,
        remoteReality,
        sbData,
        overrides,
      ] = await Promise.all([
        getCachedDoc<SiteSettings>('site_settings', 'main', forceRefresh).catch(() => null),
        getCachedCollection<Story>('stories', { forceRefresh, maxItems: 100, orderByField: 'createdAt' }).catch(() => []),
        getCachedCollection<Book>('books', { forceRefresh, maxItems: 100, orderByField: 'createdAt' }).catch(() => []),
        getCachedCollection<PdfItem>('pdfs', { forceRefresh, maxItems: 100, orderByField: 'createdAt' }).catch(() => []),
        getCachedCollection<Blog>('blogs', { forceRefresh, maxItems: 100, orderByField: 'createdAt' }).catch(() => []),
        getCachedCollection<Quote>('quotes', { forceRefresh, maxItems: 100, orderByField: 'createdAt' }).catch(() => []),
        getCachedCollection<Poster>('posters', { forceRefresh, maxItems: 100, orderByField: 'createdAt' }).catch(() => []),
        getCachedCollection<VideoItem>('videos', { forceRefresh, maxItems: 100, orderByField: 'createdAt' }).catch(() => []),
        getCachedCollection<RealityVideo>('reality_videos', { forceRefresh, maxItems: 100, orderByField: 'createdAt' }).catch(() => []),
        loadSupabasePublicData(forceRefresh).catch(() => null),
        loadAdminOverrides(forceRefresh).catch(
          () => ({} as Awaited<ReturnType<typeof loadAdminOverrides>>)
        ),
      ]);

      if (remoteSettings) {
        const merged = { ...DEFAULT_SITE_SETTINGS, ...remoteSettings };
        if (merged.heroTitle === 'ধূসর পৃষ্ঠা' || merged.heroTitle === '২০০ পৃষ্ঠা') {
          merged.heroTitle = DEFAULT_SITE_SETTINGS.heroTitle;
        }
        if (merged.authorTitle?.includes('ধূসর পৃষ্ঠা')) {
          merged.authorTitle = DEFAULT_SITE_SETTINGS.authorTitle;
        }
        setSettings(merged);
      }
      setStories(remoteStories);
      setFirestoreBooks(remoteBooks);
      setPdfs(remotePdfs);
      setBlogs(remoteBlogs);
      setQuotes(remoteQuotes);
      setPosters(remotePosters);
      setVideos(remoteVideos);
      setRealityVideos(remoteReality);

      const mergedRawBooks = applyListOverrides(sbData?.rawBooks || [], 'book', overrides);
      setSupabaseRawBooks(mergedRawBooks);
      setSupabaseBooks(mergedRawBooks.map(mapSupabaseBook));
      setSupabaseAuthors(applyListOverrides(sbData?.authors || [], 'author', overrides));
      setSupabaseWriters(applyListOverrides(sbData?.writers || [], 'writer', overrides));
      setSupabaseContribs(applyListOverrides(sbData?.contribs || [], 'contrib', overrides));
      setSupabaseAudio(applyListOverrides(sbData?.audioTracks || [], 'audio', overrides));
      setSupabaseJointBooks(applyListOverrides(sbData?.jointBooks || [], 'joint', overrides));
      setSupabaseBlogPosts(applyListOverrides(sbData?.blogPosts || [], 'blog', overrides));
      setSupabaseExchangePosts(applyListOverrides(sbData?.exchangePosts || [], 'exchange', overrides));
      setSupabaseTestimonials(applyListOverrides(sbData?.testimonials || [], 'testimonial', overrides));
      setSupabasePromos(applyListOverrides(sbData?.promos || [], 'promo', overrides));
      setSupabaseBestPosts(sbData?.bestPosts || []);

      const founderOv = overrides['founder__1']?.data;
      setFounderProfile(
        founderOv
          ? ({ ...(sbData?.founderProfile || {}), ...founderOv } as SupabaseFounderProfile)
          : sbData?.founderProfile || null
      );
      setFounderLinks(resolveFounderLinks(sbData?.founderLinks || [], founderOv?.custom_links));
      setFounderPosts(sbData?.founderPosts || []);
      if (sbData?.siteSettings) {
        setSbSettings(sbData.siteSettings);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData(false);
  }, [loadAllData]);

  // Smooth scroll to top when switching top-level section or product page
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection, selectedBook?.id]);

  const navigateToSection = (sec: ActiveSection) => {
    setSelectedBook(null);
    if (sec !== 'library') setLibraryPanelPreset(null);
    setActiveSection(sec);
  };

  const handleNavigatePdf = (filter: 'all' | 'free' | 'premium') => {
    setSelectedBook(null);
    setSelectedPdf(null);
    setPdfFilterPreset(filter);
    setActiveSection('pdf');
  };

  const handleOpenLibraryPanel = (panel: ClassicPanelId) => {
    setSelectedBook(null);
    setLibraryPanelPreset(panel);
    setActiveSection('library');
  };

  const handleAddToCart = (
    book: Book,
    qty = 1,
    openCartDrawer = true,
    format?: 'hardcover' | 'ebook',
    downloadUrl?: string
  ) => {
    const safeQty = Math.max(1, Math.floor(qty));
    setCart((prev) => {
      const existing = prev.find(
        (i) => i.bookId === book.id && (i.format || undefined) === (format || undefined)
      );
      if (existing) {
        return prev.map((i) =>
          i.bookId === book.id && (i.format || undefined) === (format || undefined)
            ? { ...i, qty: i.qty + safeQty, downloadUrl: downloadUrl || i.downloadUrl }
            : i
        );
      }
      return [
        ...prev,
        {
          bookId: book.id,
          title: book.title,
          price: book.price,
          qty: safeQty,
          ...(format ? { format } : {}),
          ...(downloadUrl ? { downloadUrl } : {}),
        },
      ];
    });
    if (openCartDrawer) {
      setCartOpen(true);
    }
  };

  const handleUpdateQty = (bookId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.bookId === bookId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const handleRemoveFromCart = (bookId: string) => {
    setCart((prev) => prev.filter((i) => i.bookId !== bookId));
  };

  const isAdmin = isVerifiedAdmin(user);
  const cartCount = cart.reduce((acc, item) => acc + item.qty, 0);

  return (
    <div className="min-h-screen flex flex-col paper-grain pb-20 lg:pb-0">
      <Navbar
        activeSection={activeSection}
        onSelectSection={navigateToSection}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenDiary={() => setDiaryOpen(true)}
        cartCount={cartCount}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        themeId={themeId}
        onSelectTheme={setThemeId}
        user={user}
        sbUserEmail={sbUserEmail}
        isAdmin={isAdmin}
        onSignIn={handleGoogleSignIn}
        onSignOut={() => signOutUser().catch(() => {})}
      />

      {quotaNotice && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs py-2 px-4 text-center font-medium">
          ডাটাবেস রিড কোটা পূর্ণ হওয়ায় সংরক্ষিত ক্যাশ থেকে তথ্য দেখানো হচ্ছে। কিছুক্ষণ পর পুনরায় চেষ্টা করুন।
        </div>
      )}

      {authError && activeSection !== 'admin' && activeSection !== 'account' && activeSection !== 'writer' && (
        <div className="bg-red-500/12 border-b border-red-500/30 text-red-800 dark:text-red-200 text-xs py-2.5 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{authError}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  setSelectedBook(null);
                  setActiveSection('account');
                }}
                className="px-3 py-1 rounded-lg bg-[#101a36] text-white text-[11px] font-bold cursor-pointer"
              >
                লগইন পেজে যান
              </button>
              <button
                type="button"
                onClick={clearAuthError}
                className="px-2 py-1 rounded-lg border border-red-500/30 text-[11px] font-semibold cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-9">
        {loading && stories.length === 0 && books.length === 0 ? (
          <div className="py-24 text-center space-y-3">
            <img
              src="/mamar-boi-logo.jpg"
              alt="MAMAR BOI"
              className="w-12 h-12 mx-auto rounded-full border border-[var(--dp-border)] animate-pulse"
            />
            <div className="text-sm text-[var(--dp-muted)] font-serif-bn">
              মামার বই লোড হচ্ছে...
            </div>
          </div>
        ) : selectedBook ? (
          <ProductDetailPage
            book={selectedBook}
            rawBook={
              selectedBook.id.startsWith('sb_')
                ? supabaseRawBooks.find((r) => `sb_${r.id}` === selectedBook.id)
                : undefined
            }
            allBooks={books}
            pdfs={pdfs}
            stories={stories}
            testimonials={supabaseTestimonials}
            settings={settings}
            sbSettings={sbSettings}
            user={user}
            onBack={() => setSelectedBook(null)}
            onSelectBook={(bk) => setSelectedBook(bk)}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
            onOpenPdf={(pd) => {
              setSelectedBook(null);
              setSelectedPdf(pd);
              setActiveSection('pdf');
            }}
            onOpenStory={(st) => {
              setSelectedBook(null);
              setSelectedStory(st);
              setActiveSection(st.kind === 'religion' ? 'religions' : 'library');
            }}
            onRequestSignIn={handleGoogleSignIn}
          />
        ) : (
          <>
            {activeSection === 'home' && (
              <HeroAndProfile
                settings={settings}
                sbSettings={sbSettings}
                stories={stories}
                books={books}
                rawBooks={supabaseRawBooks}
                pdfs={pdfs}
                authors={supabaseAuthors}
                testimonials={supabaseTestimonials}
                founderProfile={founderProfile}
                founderLinks={founderLinks}
                founderPosts={founderPosts}
                user={user}
                onRequestSignIn={handleGoogleSignIn}
                onNavigate={navigateToSection}
                onNavigatePdf={handleNavigatePdf}
                onOpenLibraryPanel={handleOpenLibraryPanel}
                onOpenStory={(st) => {
                  setSelectedStory(st);
                  setActiveSection(st.kind === 'religion' ? 'religions' : 'library');
                }}
                onOpenBook={(bk) => setSelectedBook(bk)}
                onOpenPdf={(pd) => {
                  setSelectedPdf(pd);
                  setActiveSection('pdf');
                }}
              />
            )}

            {(activeSection === 'bookshelf' || activeSection === 'shop') && (
              <BookshelfAndShop
                mode={activeSection}
                books={books}
                settings={settings}
                sbSettings={sbSettings}
                cart={cart}
                cartOpen={cartOpen}
                onCloseCart={() => setCartOpen(false)}
                onAddToCart={(bk, fmt) => handleAddToCart(bk, 1, true, fmt)}
                onUpdateQty={handleUpdateQty}
                onRemoveFromCart={handleRemoveFromCart}
                onClearCart={() => setCart([])}
                onSelectBook={(bk) => setSelectedBook(bk)}
                user={user}
                onRequestSignIn={handleGoogleSignIn}
              />
            )}

            {(activeSection === 'library' || activeSection === 'religions') && (
              <LibraryAndReligions
                mode={activeSection}
                initialPanel={activeSection === 'library' ? libraryPanelPreset : null}
                stories={stories}
                books={books}
                rawBooks={supabaseRawBooks}
                authors={supabaseAuthors}
                writers={supabaseWriters}
                contribs={supabaseContribs}
                audioTracks={supabaseAudio}
                jointBooks={supabaseJointBooks}
                blogPosts={supabaseBlogPosts}
                exchangePosts={supabaseExchangePosts}
                bestPosts={supabaseBestPosts}
                founderProfile={founderProfile}
                founderLinks={founderLinks}
                founderPosts={founderPosts}
                promos={supabasePromos}
                posters={posters}
                settings={settings}
                sbSettings={sbSettings}
                selectedStory={selectedStory}
                onSelectStory={setSelectedStory}
                onSelectBook={(bk) => setSelectedBook(bk)}
                onNavigate={navigateToSection}
                onOpenDiary={() => setDiaryOpen(true)}
                user={user}
                onRequestSignIn={handleGoogleSignIn}
                onStoryUpdated={(updated) => {
                  setStories((prev) =>
                    prev.map((s) => (s.id === updated.id ? updated : s))
                  );
                  setSelectedStory(updated);
                }}
              />
            )}

            {activeSection === 'pdf' && (
              <PdfLibraryAndReader
                pdfs={pdfs}
                books={books}
                rawBooks={supabaseRawBooks}
                initialFilter={pdfFilterPreset}
                selectedPdf={selectedPdf}
                onSelectPdf={setSelectedPdf}
                onOpenBook={(bk) => setSelectedBook(bk)}
                user={user}
                onRequestSignIn={handleGoogleSignIn}
              />
            )}

            {(activeSection === 'videos' || activeSection === 'reality') && (
              <VideoGalleries
                mode={activeSection}
                videos={videos}
                realityVideos={realityVideos}
                user={user}
                onRequestSignIn={handleGoogleSignIn}
              />
            )}

            {(activeSection === 'blogs' || activeSection === 'quotes') && (
              <BlogsAndQuotes
                mode={activeSection}
                blogs={blogs}
                quotes={quotes}
                posters={posters}
                selectedBlog={selectedBlog}
                onSelectBlog={setSelectedBlog}
                user={user}
                onRequestSignIn={handleGoogleSignIn}
              />
            )}

            {(activeSection === 'account' || activeSection === 'writer') && (
              <AccountAndWriter
                mode={activeSection}
                user={user}
                books={books}
                rawBooks={supabaseRawBooks}
                pdfs={pdfs}
                writers={supabaseWriters}
                settings={settings}
                sbSettings={sbSettings}
                onNavigate={navigateToSection}
                onOpenBook={(bk) => setSelectedBook(bk)}
                onOpenPdf={(pd) => {
                  setSelectedPdf(pd);
                  setActiveSection('pdf');
                }}
                onOpenDiary={() => setDiaryOpen(true)}
                onGoogleSignIn={handleGoogleSignIn}
                onGoogleSignOut={() => signOutUser().catch(() => {})}
                googleBusy={authBusy}
                authError={authError}
                authPopupHelp={authPopupHelp}
                authDomainHelp={authDomainHelp}
                onClearAuthError={clearAuthError}
              />
            )}

            {activeSection === 'admin' && (
              <AdminPanel
                user={user}
                sbUserEmail={sbUserEmail}
                settings={settings}
                sbSettings={sbSettings}
                stories={stories}
                books={firestoreBooks}
                allBooks={books}
                rawBooks={supabaseRawBooks}
                authors={supabaseAuthors}
                writers={supabaseWriters}
                contribs={supabaseContribs}
                audioTracks={supabaseAudio}
                jointBooks={supabaseJointBooks}
                sbBlogPosts={supabaseBlogPosts}
                sbExchangePosts={supabaseExchangePosts}
                testimonials={supabaseTestimonials}
                promos={supabasePromos}
                founderProfile={founderProfile}
                founderLinks={founderLinks}
                pdfs={pdfs}
                blogs={blogs}
                quotes={quotes}
                posters={posters}
                videos={videos}
                realityVideos={realityVideos}
                onRefreshAll={() => loadAllData(true)}
                onSettingsUpdated={setSettings}
                onGoogleSignIn={handleGoogleSignIn}
                onGoogleSignOut={() => signOutUser().catch(() => {})}
                googleBusy={authBusy}
                authError={authError}
                authPopupHelp={authPopupHelp}
                authDomainHelp={authDomainHelp}
                onClearAuthError={clearAuthError}
              />
            )}
          </>
        )}
      </main>

      {/* Ensure Cart Drawer works from any active tab or ProductDetailPage */}
      {cartOpen && (Boolean(selectedBook) || (activeSection !== 'bookshelf' && activeSection !== 'shop')) && (
        <BookshelfAndShop
          mode="shop"
          books={books}
          settings={settings}
          sbSettings={sbSettings}
          cart={cart}
          cartOpen={cartOpen}
          onCloseCart={() => setCartOpen(false)}
          onAddToCart={(bk, fmt) => handleAddToCart(bk, 1, true, fmt)}
          onUpdateQty={handleUpdateQty}
          onRemoveFromCart={handleRemoveFromCart}
          onClearCart={() => setCart([])}
          onSelectBook={() => {}}
          user={user}
          onRequestSignIn={handleGoogleSignIn}
        />
      )}

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        stories={stories}
        books={books}
        pdfs={pdfs}
        videos={videos}
        realityVideos={realityVideos}
        blogs={blogs}
        posters={posters}
        quotes={quotes}
        onPickStory={(s) => {
          setSelectedBook(null);
          setSelectedStory(s);
          setActiveSection(s.kind === 'religion' ? 'religions' : 'library');
        }}
        onPickBook={(b) => setSelectedBook(b)}
        onPickPdf={(p) => {
          setSelectedBook(null);
          setSelectedPdf(p);
          setActiveSection('pdf');
        }}
        onPickBlog={(bl) => {
          setSelectedBook(null);
          setSelectedBlog(bl);
          setActiveSection('blogs');
        }}
        onNavigateSection={navigateToSection}
      />

      <ReadingDiaryModal
        open={diaryOpen}
        onClose={() => setDiaryOpen(false)}
        stories={stories}
        pdfs={pdfs}
        onOpenStory={(s) => {
          setSelectedBook(null);
          setSelectedStory(s);
          setActiveSection(s.kind === 'religion' ? 'religions' : 'library');
        }}
        onOpenPdf={(p) => {
          setSelectedBook(null);
          setSelectedPdf(p);
          setActiveSection('pdf');
        }}
      />

      <footer className="border-t border-[var(--dp-border)] bg-[var(--dp-surface)]/70 py-8 px-4 sm:px-6 text-xs text-[var(--dp-muted)]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/mamar-boi-logo.jpg"
              alt="MAMAR BOI"
              className="w-7 h-7 rounded-full border border-[var(--dp-border)]"
            />
            <span className="font-serif-bn font-bold text-sm text-[var(--dp-heading)]">
              MAMAR BOI | মামার বই
            </span>
            <span>· {settings.authorName}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <button type="button" onClick={() => navigateToSection('bookshelf')} className="hover:text-[var(--dp-heading)] cursor-pointer">
              বইঘর
            </button>
            <button type="button" onClick={() => navigateToSection('library')} className="hover:text-[var(--dp-heading)] cursor-pointer">
              লাইব্রেরি
            </button>
            <button type="button" onClick={() => navigateToSection('pdf')} className="hover:text-[var(--dp-heading)] cursor-pointer">
              পিডিএফ
            </button>
            <button type="button" onClick={() => navigateToSection('religions')} className="hover:text-[var(--dp-heading)] cursor-pointer">
              বিশ্বধর্ম
            </button>
            <button type="button" onClick={() => navigateToSection('blogs')} className="hover:text-[var(--dp-heading)] cursor-pointer">
              ব্লগ
            </button>
            <button type="button" onClick={() => navigateToSection('quotes')} className="hover:text-[var(--dp-heading)] cursor-pointer">
              উক্তি
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
