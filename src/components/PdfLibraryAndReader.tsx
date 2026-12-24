import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  FileText,
  Lock,
  Unlock,
  Download,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  X,
  KeyRound,
  BookOpen,
  ShoppingBag,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
  updateDoc,
} from 'firebase/firestore';
import { Book, PdfCode, PdfItem, PdfSecret } from '../types/dhushor';
import { db, User } from '../lib/firebase';
import { decryptSecretUrl, sha256Hex } from '../lib/crypto';
import { saveReadingProgress } from '../lib/defaults';
import { SupabaseBookRaw } from '../lib/supabase';
import { mapRawBooksToPdfItems } from '../lib/ecommerce';
import { VerifiedAuthor } from './Icon3D';
import { EngagementBar } from './EngagementBar';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfLibraryAndReaderProps {
  pdfs: PdfItem[];
  books?: Book[];
  rawBooks?: SupabaseBookRaw[];
  initialFilter?: 'all' | 'free' | 'premium';
  selectedPdf: PdfItem | null;
  onSelectPdf: (pdf: PdfItem | null) => void;
  onOpenBook?: (book: Book) => void;
  user: User | null;
  onRequestSignIn?: () => void;
}

const UNLOCKED_PDF_KEY = 'dp_unlocked_pdfs_v1';

function getStoredUnlockedMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(UNLOCKED_PDF_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveUnlockedUrl(pdfId: string, url: string) {
  try {
    const cur = getStoredUnlockedMap();
    cur[pdfId] = url;
    localStorage.setItem(UNLOCKED_PDF_KEY, JSON.stringify(cur));
  } catch {
    // ignore
  }
}

export const PdfLibraryAndReader: React.FC<PdfLibraryAndReaderProps> = ({
  pdfs,
  books = [],
  rawBooks = [],
  initialFilter = 'all',
  selectedPdf,
  onSelectPdf,
  onOpenBook,
  user,
  onRequestSignIn,
}) => {
  const [filter, setFilter] = useState<'all' | 'free' | 'premium'>(initialFilter);
  const [unlockedUrls, setUnlockedUrls] = useState<Record<string, string>>(() =>
    getStoredUnlockedMap()
  );

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const allPdfItems = React.useMemo(
    () => mapRawBooksToPdfItems(rawBooks, pdfs),
    [rawBooks, pdfs]
  );

  // Code unlock modal
  const [unlockTarget, setUnlockTarget] = useState<PdfItem | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  // PDF.js viewer state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.25);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [viewerError, setViewerError] = useState('');
  const [activeResolvedUrl, setActiveResolvedUrl] = useState('');

  const freeCount = allPdfItems.filter((p) => p.accessType === 'free').length;
  const premiumCount = allPdfItems.filter((p) => p.accessType === 'premium').length;
  const filtered = allPdfItems.filter((p) =>
    filter === 'all' ? true : p.accessType === filter
  );

  const getViewerFetchUrl = (rawUrl: string) => {
    if (rawUrl.startsWith('/')) return rawUrl;
    return `/api/pdf-proxy?url=${encodeURIComponent(rawUrl)}`;
  };

  const findLinkedBook = (pdf: PdfItem): Book | undefined => {
    if (pdf.id.startsWith('sb_pdf_')) {
      const sbId = pdf.id.slice('sb_pdf_'.length);
      const exact = books.find((b) => b.id === `sb_${sbId}`);
      if (exact) return exact;
    }
    const lower = pdf.title.trim().toLowerCase();
    return books.find((b) => b.title.trim().toLowerCase() === lower);
  };

  const openPdfInReader = (pdf: PdfItem) => {
    const linkedBook = findLinkedBook(pdf);
    if (pdf.id.startsWith('sb_pdf_') && linkedBook && onOpenBook) {
      onOpenBook(linkedBook);
      return;
    }
    if (pdf.accessType === 'premium' && !unlockedUrls[pdf.id]) {
      if (linkedBook && onOpenBook) {
        onOpenBook(linkedBook);
        return;
      }
      setUnlockTarget(pdf);
      setCodeInput('');
      setUnlockError('');
      return;
    }
    onSelectPdf(pdf);
  };

  // Load PDF binary into pdfjs-dist when selectedPdf changes
  useEffect(() => {
    if (!selectedPdf) {
      setPdfDoc(null);
      setNumPages(0);
      setPageNum(1);
      setActiveResolvedUrl('');
      return;
    }
    const resolved =
      selectedPdf.accessType === 'premium'
        ? unlockedUrls[selectedPdf.id] || ''
        : selectedPdf.fileUrl || '';

    if (!resolved) {
      setUnlockTarget(selectedPdf);
      onSelectPdf(null);
      return;
    }

    setActiveResolvedUrl(resolved);
    setLoadingPdf(true);
    setViewerError('');
    let cancelled = false;
    let loadedProxy: pdfjsLib.PDFDocumentProxy | null = null;

    const loadTask = pdfjsLib.getDocument({ url: getViewerFetchUrl(resolved) });
    loadTask.promise
      .then((docProxy) => {
        if (cancelled) {
          docProxy.cleanup();
          return;
        }
        loadedProxy = docProxy;
        setPdfDoc(docProxy);
        setNumPages(docProxy.numPages);
        setPageNum(1);
        saveReadingProgress({
          id: selectedPdf.id,
          type: 'pdf',
          title: selectedPdf.title,
          progressLabel: `পৃষ্ঠা ১/${docProxy.numPages}`,
          page: 1,
          updatedAt: Date.now(),
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setViewerError(err instanceof Error ? err.message : 'পিডিএফ লোড করা যায়নি');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPdf(false);
      });

    return () => {
      cancelled = true;
      loadTask.destroy();
      if (loadedProxy) loadedProxy.cleanup();
    };
  }, [selectedPdf?.id]);

  // Render active page onto HTML canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled || !canvasRef.current) return;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      renderTask = page.render({ canvas, canvasContext: ctx, viewport });
      renderTask.promise.catch(() => {});
      if (selectedPdf) {
        saveReadingProgress({
          id: selectedPdf.id,
          type: 'pdf',
          title: selectedPdf.title,
          progressLabel: `পৃষ্ঠা ${pageNum}/${pdfDoc.numPages}`,
          page: pageNum,
          updatedAt: Date.now(),
        });
      }
    });

    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [pdfDoc, pageNum, scale]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget) return;
    const rawCode = codeInput.trim();
    if (!rawCode) {
      setUnlockError('অনুগ্রহ করে ক্রয়কৃত প্রিমিয়াম কোডটি লিখুন।');
      return;
    }

    setUnlocking(true);
    setUnlockError('');
    try {
      const codeHash = await sha256Hex(rawCode);
      const codeSnap = await getDoc(doc(db, 'pdf_codes', codeHash));
      if (!codeSnap.exists()) {
        setUnlockError('কোডটি সঠিক নয় অথবা পাওয়া যায়নি।');
        return;
      }
      const codeData = codeSnap.data() as PdfCode;
      if (!codeData.active) {
        setUnlockError('এই কোডটি বর্তমানে নিষ্ক্রিয় করা হয়েছে।');
        return;
      }
      if (codeData.pdfId !== unlockTarget.id) {
        setUnlockError('এই কোডটি এই বইয়ের জন্য প্রযোজ্য নয়।');
        return;
      }
      if (codeData.usedCount >= codeData.maxUses) {
        setUnlockError('এই কোডের সর্বোচ্চ ব্যবহার সীমা শেষ হয়ে গেছে।');
        return;
      }

      const secretSnap = await getDoc(doc(db, 'pdf_secrets', unlockTarget.id));
      if (!secretSnap.exists()) {
        setUnlockError('এই প্রিমিয়াম পিডিএফের লিংক এখনো সেট করা হয়নি।');
        return;
      }
      const secretData = secretSnap.data() as PdfSecret;
      const decryptedUrl = await decryptSecretUrl(
        secretData.encryptedUrl,
        secretData.iv,
        rawCode
      );

      // Update usage counter & audit log when user is signed in
      if (user) {
        try {
          await updateDoc(doc(db, 'pdf_codes', codeHash), {
            usedCount: increment(1),
          });
          await addDoc(collection(db, 'pdf_code_logs'), {
            pdfId: unlockTarget.id,
            codeHash,
            userUid: user.uid,
            userEmail: user.email || '',
            status: 'unlocked',
            redeemedAt: Date.now(),
          });
        } catch {
          // Non-fatal if audit write fails
        }
      }

      saveUnlockedUrl(unlockTarget.id, decryptedUrl);
      setUnlockedUrls((prev) => ({ ...prev, [unlockTarget.id]: decryptedUrl }));
      const target = unlockTarget;
      setUnlockTarget(null);
      onSelectPdf(target);
    } catch {
      setUnlockError('কোড ডিক্রিপ্ট বা যাচাই করা যায়নি। কোডটি পুনরায় পরীক্ষা করুন।');
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold font-serif-bn">পিডিএফ লাইব্রেরি ও ইন-অ্যাপ রিডার</h2>
          <p className="text-sm text-[var(--dp-muted)] mt-1">
            ডাউনলোড ছাড়াই সরাসরি অ্যাপের ভেতর বই পড়ুন অথবা প্রিমিয়াম কোড দিয়ে আনলক করুন
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[var(--dp-surface)] p-1 rounded-xl border border-[var(--dp-border)]">
          {[
            { id: 'all', label: `সব PDF (${allPdfItems.length})` },
            { id: 'free', label: `ফ্রি (${freeCount})` },
            { id: 'premium', label: `প্রিমিয়াম (${premiumCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'all' | 'free' | 'premium')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                filter === tab.id
                  ? 'bg-[#101a36] text-white dark:bg-[#dfb15b] dark:text-[#101a36]'
                  : 'text-[var(--dp-muted)] hover:text-[var(--dp-heading)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
          কোনো পিডিএফ পাওয়া যায়নি।
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 perspective-stage">
          {filtered.map((pdf) => {
            const isPremium = pdf.accessType === 'premium';
            const isUnlocked = !isPremium || Boolean(unlockedUrls[pdf.id]);
            return (
              <div
                key={pdf.id}
                className="card-3d-elevate rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start gap-4">
                  <div className="book-3d-wrap shrink-0">
                    <div className="book-3d w-16 h-22 rounded-r-lg bg-[#101a36] text-[#dfb15b] overflow-hidden flex items-center justify-center border border-black/20">
                      {pdf.coverUrl ? (
                        <img src={pdf.coverUrl} alt={pdf.title} className="w-full h-full object-cover" />
                      ) : (
                        <FileText className="w-7 h-7" />
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded inline-flex items-center gap-1 ${
                          isPremium
                            ? isUnlocked
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        {isPremium ? (
                          isUnlocked ? (
                            <>
                              <Unlock className="w-3 h-3" /> আনলকড
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" /> প্রিমিয়াম {pdf.price ? `৳${pdf.price}` : ''}
                            </>
                          )
                        ) : (
                          'ফ্রি পিডিএফ'
                        )}
                      </span>
                    </div>
                    <h3 className="font-bold text-base mt-1.5 line-clamp-2 font-serif-bn">
                      {pdf.title}
                    </h3>
                    <p className="text-xs text-[var(--dp-muted)] mt-0.5">
                      <VerifiedAuthor name={pdf.author} tickSize={12} />
                    </p>
                    <p className="text-[11px] text-[var(--dp-muted)] mt-1">
                      {pdf.category}
                      {pdf.pages ? ` • ${pdf.pages} পৃষ্ঠা` : ''}
                      {pdf.fileSizeMb ? ` • ${pdf.fileSizeMb} MB` : ''}
                    </p>
                  </div>
                </div>

                {pdf.description && (
                  <p className="text-xs text-[var(--dp-muted)] line-clamp-2">{pdf.description}</p>
                )}

                <div className="space-y-3 pt-2 border-t border-[var(--dp-border)]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openPdfInReader(pdf)}
                      className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        isPremium && !isUnlocked
                          ? 'btn-3d-gold text-white'
                          : 'bg-[#101a36] text-white hover:opacity-90'
                      }`}
                    >
                      {isPremium && !isUnlocked ? (
                        <>
                          {pdf.id.startsWith('sb_pdf_') ? (
                            <ShoppingBag className="w-3.5 h-3.5" />
                          ) : (
                            <KeyRound className="w-3.5 h-3.5" />
                          )}
                          <span>{pdf.id.startsWith('sb_pdf_') ? 'ই-বুকটি কিনুন' : 'কোড দিয়ে আনলক'}</span>
                        </>
                      ) : (
                        <>
                          <BookOpen className="w-3.5 h-3.5 text-[#dfb15b]" />
                          <span>অনলাইনে পড়ুন</span>
                        </>
                      )}
                    </button>

                    {!isPremium && (
                      pdf.fileUrl || unlockedUrls[pdf.id] ? (
                        <a
                          href={getViewerFetchUrl(unlockedUrls[pdf.id] || pdf.fileUrl || '')}
                          download={`${pdf.title}.pdf`}
                          className="btn-3d-gold px-3.5 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                          title="পিডিএফ ডাউনলোড"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>ডাউনলোড</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openPdfInReader(pdf)}
                          className="btn-3d-gold px-3.5 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>ডাউনলোড</span>
                        </button>
                      )
                    )}
                  </div>
                  <EngagementBar
                    targetType="pdf"
                    targetId={pdf.id}
                    title={pdf.title}
                    author={pdf.author}
                    summary={pdf.description}
                    kindLabel={pdf.category || 'PDF ই-বুক'}
                    firestoreCollection="pdfs"
                    user={user}
                    onRequestSignIn={onRequestSignIn}
                    variant="compact"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Premium Code Unlock Modal */}
      {unlockTarget && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-lg">
                <Lock className="w-5 h-5 text-[var(--dp-accent)]" />
                <span>প্রিমিয়াম পিডিএফ আনলক</span>
              </div>
              <button
                type="button"
                onClick={() => setUnlockTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[var(--dp-muted)]">
              <strong className="text-[var(--dp-ink)]">{unlockTarget.title}</strong> পড়তে আপনার ক্রয়কৃত
              গোপন কোডটি প্রবেশ করান।
            </p>

            {unlockError && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-300 text-xs">
                {unlockError}
              </div>
            )}

            <form onSubmit={handleUnlockSubmit} className="space-y-3">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="যেমন: DP-ABCD-1234"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm font-mono uppercase tracking-wider"
              />
              <button
                type="submit"
                disabled={unlocking}
                className="w-full py-2.5 rounded-xl bg-[#9a6b24] text-white font-bold text-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {unlocking ? 'যাচাই ও আনলক হচ্ছে...' : 'আনলক করে পড়ুন'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* In-App PDF.js Canvas Reader Modal */}
      {selectedPdf && (
        <div className="fixed inset-0 z-50 bg-black/80 flex flex-col">
          <div className="bg-[#101a36] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base truncate">{selectedPdf.title}</h3>
              <p className="text-[11px] text-white/70 truncate">
                <VerifiedAuthor name={selectedPdf.author} tickSize={12} /> • পৃষ্ঠা {pageNum} / {numPages || '—'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg bg-white/10 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono px-1.5">
                {pageNum}/{numPages || 1}
              </span>
              <button
                type="button"
                disabled={pageNum >= numPages}
                onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                className="p-1.5 rounded-lg bg-white/10 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.7, Number((s - 0.2).toFixed(2))))}
                className="p-1.5 rounded-lg bg-white/10 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(2.6, Number((s + 0.2).toFixed(2))))}
                className="p-1.5 rounded-lg bg-white/10 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              {selectedPdf.allowDownload && activeResolvedUrl && (
                <a
                  href={getViewerFetchUrl(activeResolvedUrl)}
                  download={`${selectedPdf.title}.pdf`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#dfb15b] text-[#101a36] text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">ডাউনলোড</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => onSelectPdf(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4 flex flex-col items-center">
            {loadingPdf && (
              <div className="text-white text-sm py-12">পিডিএফ রেন্ডার হচ্ছে...</div>
            )}
            {viewerError && (
              <div className="max-w-md bg-red-500/20 border border-red-400 text-white p-4 rounded-2xl text-xs text-center my-8">
                {viewerError}
              </div>
            )}
            {!loadingPdf && !viewerError && (
              <canvas
                ref={canvasRef}
                className="shadow-2xl rounded bg-white max-w-full h-auto"
              />
            )}
          </div>
          <div className="bg-[#101a36] text-[#fbf7ee] px-4 py-2.5 border-t border-white/10 max-h-64 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
              <EngagementBar
                targetType="pdf"
                targetId={selectedPdf.id}
                title={selectedPdf.title}
                author={selectedPdf.author}
                summary={selectedPdf.description}
                kindLabel={selectedPdf.category || 'PDF ই-বুক'}
                firestoreCollection="pdfs"
                user={user}
                onRequestSignIn={onRequestSignIn}
                variant="full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
