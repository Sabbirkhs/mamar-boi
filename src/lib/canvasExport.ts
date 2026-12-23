import { CoverAnalysis } from '../types/dhushor';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 8
): number {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  let y = startY;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (i === maxLines - 1 && words.length > 0 && lines.length === maxLines) {
      line = line.replace(/\s+\S*$/, '') + '…';
    }
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

export async function exportLiteraryCardPng(params: {
  title?: string;
  body: string;
  author: string;
  category?: string;
  theme?: 'parchment' | 'midnight' | 'emerald';
}): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const palettes = {
    parchment: { bg1: '#fbf7ee', bg2: '#efe4cc', text: '#1a1f2e', accent: '#9a6b24', border: '#d8c59e' },
    midnight: { bg1: '#101a36', bg2: '#091022', text: '#fbf7ee', accent: '#dfb15b', border: '#2a3a66' },
    emerald: { bg1: '#0f2922', bg2: '#071713', text: '#f2f7f4', accent: '#8ad4b0', border: '#1e4a3d' },
  };
  const pal = palettes[params.theme || 'parchment'];

  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(1, pal.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  // Subtle decorative double border
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 984, 1254);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(64, 64, 952, 1222);

  // Brand tag top
  ctx.fillStyle = pal.accent;
  ctx.font = '600 28px "Noto Sans Bengali", sans-serif';
  ctx.fillText(params.category ? `মামার বই • ${params.category}` : 'মামার বই • সাহিত্য কার্ড', 110, 145);

  // Decorative quote mark
  ctx.font = '700 120px Georgia, serif';
  ctx.globalAlpha = 0.18;
  ctx.fillText('“', 100, 290);
  ctx.globalAlpha = 1;

  let cursorY = 300;
  if (params.title) {
    ctx.fillStyle = pal.text;
    ctx.font = '700 50px "Noto Serif Bengali", serif';
    cursorY = wrapCanvasText(ctx, params.title, 110, cursorY, 860, 70, 3) + 36;
  }

  ctx.fillStyle = pal.text;
  ctx.font = '400 38px "Noto Serif Bengali", serif';
  wrapCanvasText(ctx, params.body, 110, cursorY, 860, 62, 11);

  // Author signature bottom
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, 1150);
  ctx.lineTo(310, 1150);
  ctx.stroke();

  ctx.fillStyle = pal.text;
  ctx.font = '700 34px "Noto Sans Bengali", sans-serif';
  ctx.fillText(`— ${params.author}`, 110, 1210);

  ctx.fillStyle = pal.accent;
  ctx.font = '600 24px "Noto Sans Bengali", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('MAMAR BOI | মামার বই', 970, 1210);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export PNG'));
    }, 'image/png');
  });
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  motif: CoverAnalysis['motif'],
  cx: number,
  cy: number,
  accent: string
) {
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 3;

  if (motif === 'moon') {
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(cx, cy, 125, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, 90, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 24, cy - 10, 65, 0.35, Math.PI * 1.65);
    ctx.stroke();
  } else if (motif === 'lamp') {
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.arc(cx, cy - 20, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - 45, cy + 50);
    ctx.lineTo(cx + 45, cy + 50);
    ctx.lineTo(cx + 25, cy - 15);
    ctx.lineTo(cx - 25, cy - 15);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.quadraticCurveTo(cx + 20, cy - 65, cx, cy - 90);
    ctx.quadraticCurveTo(cx - 20, cy - 65, cx, cy - 30);
    ctx.fill();
  } else if (motif === 'waves') {
    ctx.globalAlpha = 0.7;
    for (let row = -2; row <= 2; row++) {
      ctx.beginPath();
      for (let x = -140; x <= 140; x += 10) {
        const y = cy + row * 28 + Math.sin((x + row * 25) * 0.04) * 14;
        if (x === -140) ctx.moveTo(cx + x, y);
        else ctx.lineTo(cx + x, y);
      }
      ctx.stroke();
    }
  } else if (motif === 'mountain') {
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.moveTo(cx - 140, cy + 75);
    ctx.lineTo(cx - 25, cy - 70);
    ctx.lineTo(cx + 45, cy + 20);
    ctx.lineTo(cx + 85, cy - 30);
    ctx.lineTo(cx + 145, cy + 75);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.stroke();
  } else if (motif === 'lotus') {
    ctx.globalAlpha = 0.85;
    for (let a = -2; a <= 2; a++) {
      ctx.save();
      ctx.translate(cx, cy + 30);
      ctx.rotate(a * 0.28);
      ctx.beginPath();
      ctx.ellipse(0, -45, 22, 55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  } else if (motif === 'quill') {
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - 75, cy + 80);
    ctx.quadraticCurveTo(cx - 10, cy - 40, cx + 80, cy - 85);
    ctx.quadraticCurveTo(cx + 45, cy + 15, cx - 75, cy + 80);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 85, cy + 90);
    ctx.lineTo(cx + 60, cy - 65);
    ctx.stroke();
  } else {
    ctx.globalAlpha = 0.8;
    ctx.strokeRect(cx - 75, cy - 75, 150, 150);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-75, -75, 150, 150);
    ctx.restore();
  }
  ctx.restore();
}

export async function renderAiCoverBlob(params: {
  title: string;
  author: string;
  category: string;
  analysis: CoverAnalysis;
}): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const { analysis } = params;
  const bg = ctx.createLinearGradient(0, 0, 800, 1200);
  bg.addColorStop(0, analysis.primaryColor || '#101a36');
  bg.addColorStop(1, analysis.secondaryColor || '#1f335c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 800, 1200);

  // Inner editorial frame
  ctx.strokeStyle = analysis.accentColor || '#dfb15b';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 716, 1116);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.strokeRect(56, 56, 688, 1088);
  ctx.globalAlpha = 1;

  // Category pill line
  ctx.fillStyle = analysis.accentColor || '#dfb15b';
  ctx.font = '600 24px "Noto Sans Bengali", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`• ${params.category || analysis.theme} •`, 400, 125);

  // Title
  ctx.fillStyle = analysis.textColor || '#fbf7ee';
  ctx.font = '700 56px "Noto Serif Bengali", serif';
  ctx.textAlign = 'center';
  const nextY = wrapCanvasText(ctx, params.title, 400, 235, 620, 74, 4);

  // Tagline
  ctx.fillStyle = analysis.accentColor || '#dfb15b';
  ctx.font = '500 25px "Noto Sans Bengali", sans-serif';
  wrapCanvasText(ctx, analysis.tagline || analysis.mood, 400, nextY + 22, 600, 38, 2);

  // Symbolic motif centerpiece
  drawMotif(ctx, analysis.motif || 'moon', 400, 680, analysis.accentColor || '#dfb15b');

  // Author footer
  ctx.fillStyle = analysis.textColor || '#fbf7ee';
  ctx.font = '700 34px "Noto Sans Bengali", sans-serif';
  ctx.fillText(params.author || 'শাহ সাব্বির', 400, 1045);

  ctx.fillStyle = analysis.accentColor || '#dfb15b';
  ctx.font = '500 20px "Noto Sans Bengali", sans-serif';
  ctx.fillText('মামার বই প্রকাশনা', 400, 1090);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to generate cover blob'));
    }, 'image/jpeg', 0.9);
  });
}
