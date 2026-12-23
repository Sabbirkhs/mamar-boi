import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CLASSIC_QUOTE_DESIGNS,
  ClassicQuoteSize,
  ClassicQuoteTheme,
  renderClassicQuoteDesign,
} from '../lib/classicQuoteEngine';

type StudioMode = 'classic' | 'modern' | 'fullbleed';

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) current = candidate;
      else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export const QuoteMakerWithPhoto: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const userImgRef = useRef<HTMLImageElement | null>(null);

  const [studioMode, setStudioMode] = useState<StudioMode>('classic');
  const [designIndex, setDesignIndex] = useState(1); // 1..24 original designs!
  const [quoteText, setQuoteText] = useState(
    'বই মানুষের সবচেয়ে বিশ্বস্ত বন্ধু — যা নীরবে আপনাকে নতুন পৃথিবীর দরজা খুলে দেয়।'
  );
  const [authorName, setAuthorName] = useState('শাহ সাব্বির');
  const [size, setSize] = useState<ClassicQuoteSize>('p');
  const [theme, setTheme] = useState<ClassicQuoteTheme>('blue');
  const [overlayDarkness, setOverlayDarkness] = useState(55);
  const [photoName, setPhotoName] = useState('');
  const [renderTick, setRenderTick] = useState(0);

  useEffect(() => {
    const logo = new Image();
    logo.onload = () => {
      logoImgRef.current = logo;
      setRenderTick((t) => t + 1);
    };
    logo.src = '/mamar-boi-logo.jpg';

    if (document.fonts) {
      document.fonts.load('700 48px "Noto Serif Bengali"').then(() => setRenderTick((t) => t + 1)).catch(() => {});
      document.fonts.load('600 48px "Hind Siliguri"').then(() => setRenderTick((t) => t + 1)).catch(() => {});
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (studioMode === 'classic') {
      try {
        renderClassicQuoteDesign({
          canvas,
          designIndex,
          theme,
          size,
          text: quoteText,
          author: authorName,
          userImg: userImgRef.current,
          logoImg: logoImgRef.current,
        });
      } catch {
        // fallback cleanly if an image hasn't finished decoding
      }
      return;
    }

    // Modern / Full-bleed extra studio layouts
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = 1080;
    const H = size === 'st' ? 1920 : size === 'sq' ? 1080 : 1350;
    canvas.width = W;
    canvas.height = H;
    const pal =
      theme === 'navy'
        ? { primary: '#101a36', secondary: '#1e3264', accent: '#d4a94f' }
        : theme === 'gold'
        ? { primary: '#8f6a22', secondary: '#b8893a', accent: '#fbf7ee' }
        : { primary: '#0b5cff', secondary: '#1e47b8', accent: '#f5d042' };
    const userImg = userImgRef.current;
    const logo = logoImgRef.current;
    const text = quoteText.trim() || 'আপনার উক্তি এখানে লিখুন';
    const author = authorName.trim();

    if (studioMode === 'fullbleed') {
      if (userImg) {
        const k = Math.max(W / userImg.width, H / userImg.height);
        ctx.drawImage(
          userImg,
          (W - userImg.width * k) / 2,
          (H - userImg.height * k) / 2,
          userImg.width * k,
          userImg.height * k
        );
      } else {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, pal.primary);
        grad.addColorStop(1, pal.secondary);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = `rgba(10,14,28,${Math.min(0.92, Math.max(0.15, overlayDarkness / 100))})`;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(56, 56, W - 112, H - 112);

      let fs = size === 'sq' ? 52 : 62;
      let lines: string[] = [];
      do {
        ctx.font = `600 ${fs}px "Noto Serif Bengali", serif`;
        lines = wrapCanvasText(ctx, `“${text}”`, W - 200);
        fs -= 2;
      } while (lines.length * (fs + 2) * 1.55 > H * 0.48 && fs > 24);
      const lh = (fs + 2) * 1.55;
      const startY = Math.round(H * 0.5) - ((lines.length - 1) * lh) / 2;
      ctx.fillStyle = '#fbf7ee';
      ctx.textAlign = 'center';
      lines.forEach((l, i) => ctx.fillText(l, W / 2, startY + i * lh));

      if (author) {
        ctx.fillStyle = pal.accent;
        ctx.font = '700 40px "Noto Serif Bengali", serif';
        ctx.fillText(`— ${author}`, W / 2, Math.round(H * 0.8));
      }
      ctx.fillStyle = 'rgba(251,247,238,0.88)';
      ctx.font = '700 28px "Noto Serif Bengali", serif';
      ctx.fillText('MAMAR BOI | মামার বই', W / 2, H - 96);
    } else {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, pal.primary);
      grad.addColorStop(1, pal.secondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      const pad = 74;
      const cardH = H - pad * 2;
      ctx.fillStyle = '#fbf7ee';
      ctx.beginPath();
      ctx.roundRect(pad, pad, W - pad * 2, cardH, 42);
      ctx.fill();

      const imgH = Math.round(cardH * 0.44);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad + 26, pad + 26, W - pad * 2 - 52, imgH, 28);
      ctx.clip();
      if (userImg) {
        const boxW = W - pad * 2 - 52;
        const k = Math.max(boxW / userImg.width, imgH / userImg.height);
        ctx.drawImage(
          userImg,
          pad + 26 + (boxW - userImg.width * k) / 2,
          pad + 26 + (imgH - userImg.height * k) / 2,
          userImg.width * k,
          userImg.height * k
        );
      } else {
        ctx.fillStyle = '#efe6d4';
        ctx.fillRect(pad + 26, pad + 26, W - pad * 2 - 52, imgH);
        ctx.fillStyle = pal.primary;
        ctx.font = '600 32px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('আপনার পছন্দের ছবি আপলোড করুন', W / 2, pad + 26 + imgH / 2 + 10);
      }
      ctx.restore();

      const tTop = pad + imgH + 74;
      const tBot = H - pad - 150;
      let fs = size === 'sq' ? 42 : 52;
      let lines: string[] = [];
      do {
        ctx.font = `600 ${fs}px "Noto Serif Bengali", serif`;
        lines = wrapCanvasText(ctx, `“${text}”`, W - pad * 2 - 110);
        fs -= 2;
      } while (lines.length * (fs + 2) * 1.52 > tBot - tTop && fs > 24);
      const lh = (fs + 2) * 1.52;
      ctx.fillStyle = pal.primary;
      ctx.textAlign = 'left';
      lines.forEach((l, i) => ctx.fillText(l, pad + 55, tTop + fs + 2 + i * lh));

      if (author) {
        ctx.fillStyle = pal.secondary;
        ctx.font = '700 34px "Noto Serif Bengali", serif';
        ctx.fillText(`— ${author}`, pad + 55, H - pad - 96);
      }
      if (logo && logo.complete && logo.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(W - pad - 72, H - pad - 72, 34, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(logo, W - pad - 106, H - pad - 106, 68, 68);
        ctx.restore();
      }
      ctx.fillStyle = '#6b6f7e';
      ctx.font = '600 24px "Hind Siliguri", sans-serif';
      ctx.fillText('MAMAR BOI | মামার বই', pad + 55, H - pad - 48);
    }
  }, [studioMode, designIndex, quoteText, authorName, size, theme, overlayDarkness, renderTick]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const readerUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      userImgRef.current = img;
      setPhotoName(file.name);
      setRenderTick((t) => t + 1);
    };
    img.src = readerUrl;
  };

  const handleClearPhoto = () => {
    userImgRef.current = null;
    setPhotoName('');
    setRenderTick((t) => t + 1);
  };

  const stepDesign = (delta: number) => {
    setStudioMode('classic');
    setDesignIndex((cur) => {
      const n = CLASSIC_QUOTE_DESIGNS.length;
      return ((cur - 1 + delta + n) % n) + 1;
    });
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mamar-boi-quote-d${designIndex}-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  const handleShare = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'mamar-boi-quote.png', { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'মামার বই — উক্তি' }).catch(() => {});
      } else {
        handleDownload();
      }
    }, 'image/png');
  };

  return (
    <section className="rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] p-5 sm:p-8 shadow-sm space-y-6">
      <div className="border-b border-[var(--dp-border)] pb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>QUOTE STUDIO · ২৪টি আগের + ২টি নতুন ডিজাইন</span>
          </div>
          <h2 className="text-2xl font-bold font-serif-bn text-[var(--dp-heading)] mt-1">
            নিজের ছবি দিয়ে উক্তি তৈরি করুন
          </h2>
          <p className="text-sm text-[var(--dp-muted)] mt-1">
            আগের ২৪টি ডিজাইনই (ডিজাইন ১ — ডিজাইন ২৪) ও নতুন ২টি লেআউট এখানে রয়েছে
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-4">
          {/* Studio Mode Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--dp-surface-alt)] border border-[var(--dp-border)]">
            <button
              type="button"
              onClick={() => setStudioMode('classic')}
              className={`py-2 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                studioMode === 'classic' ? 'bg-[var(--dp-navy)] text-[#fbf7ee]' : 'text-[var(--dp-ink)]'
              }`}
            >
              আগের ২৪টি ডিজাইন
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('modern')}
              className={`py-2 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                studioMode === 'modern' ? 'bg-[var(--dp-navy)] text-[#fbf7ee]' : 'text-[var(--dp-ink)]'
              }`}
            >
              মডার্ন কার্ড
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('fullbleed')}
              className={`py-2 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                studioMode === 'fullbleed' ? 'bg-[var(--dp-navy)] text-[#fbf7ee]' : 'text-[var(--dp-ink)]'
              }`}
            >
              ফুল-ব্লিড ছবি
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--dp-heading)]">আপনার উক্তি</label>
            <textarea
              rows={3}
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              placeholder="আপনার প্রিয় উক্তি লিখুন..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm font-serif-bn focus:outline-none focus:border-[var(--dp-accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--dp-heading)]">লেখক / আপনার নাম</label>
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="নাম লিখুন"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm focus:outline-none focus:border-[var(--dp-accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--dp-heading)]">নিজের ছবি আপলোড করুন</label>
            <div className="flex items-center gap-2">
              <label className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[var(--dp-accent)] bg-[var(--dp-surface-alt)]/60 text-xs font-bold text-[var(--dp-heading)] hover:bg-[var(--dp-surface-alt)] cursor-pointer transition">
                <ImageIcon className="w-4 h-4 text-[var(--dp-accent)]" />
                <span className="truncate">{photoName || 'গ্যালারি থেকে ছবি বাছুন'}</span>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
              {photoName && (
                <button
                  type="button"
                  onClick={handleClearPhoto}
                  className="p-2.5 rounded-xl border border-[var(--dp-border)] text-red-600 hover:bg-red-500/10 cursor-pointer"
                  title="ছবি সরান"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {studioMode === 'classic' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[var(--dp-heading)]">
                  ডিজাইন নির্বাচন (সব ২৪টি আগের ডিজাইন)
                </label>
                <span className="text-xs font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] tabular-nums">
                  {designIndex} / {CLASSIC_QUOTE_DESIGNS.length}
                </span>
              </div>
              <select
                value={designIndex}
                onChange={(e) => setDesignIndex(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm font-medium"
              >
                {CLASSIC_QUOTE_DESIGNS.map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => stepDesign(-1)}
                  className="py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)]/55 text-xs font-bold inline-flex items-center justify-center gap-1 hover:border-[var(--dp-accent)] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>আগের ডিজাইন</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepDesign(1)}
                  className="py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)]/55 text-xs font-bold inline-flex items-center justify-center gap-1 hover:border-[var(--dp-accent)] cursor-pointer"
                >
                  <span>পরের ডিজাইন</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--dp-heading)]">থিম (রং)</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as ClassicQuoteTheme)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              >
                <option value="blue">রং ১ (ডিফল্ট)</option>
                <option value="navy">রং ২ (গাঢ়)</option>
                <option value="gold">রং ৩ (উষ্ণ)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--dp-heading)]">সাইজ</label>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value as ClassicQuoteSize)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
              >
                <option value="p">পোর্ট্রেট (১০৮০×১৩৫০)</option>
                <option value="sq">বর্গ (১০৮০×১০৮০)</option>
                <option value="st">স্টোরি (১০৮০×১৯২০)</option>
              </select>
            </div>
          </div>

          {studioMode === 'fullbleed' && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-[var(--dp-muted)]">
                <span>ছবির অন্ধকার ভাব</span>
                <span className="tabular-nums">{overlayDarkness}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={88}
                value={overlayDarkness}
                onChange={(e) => setOverlayDarkness(Number(e.target.value))}
                className="w-full accent-[var(--dp-accent)]"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownload}
              className="py-3 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[var(--dp-accent)]" />
              <span>ছবি ডাউনলোড PNG</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="py-3 rounded-xl bg-[var(--dp-accent)] text-white text-xs font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>শেয়ার করুন</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 flex justify-center">
          <div className="w-full max-w-[390px] rounded-2xl overflow-hidden border border-[var(--dp-border)] shadow-xl bg-[var(--dp-surface-alt)]">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>
        </div>
      </div>
    </section>
  );
};
