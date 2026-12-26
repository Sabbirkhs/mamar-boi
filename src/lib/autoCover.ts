// Signature MAMAR BOI Auto-Generated Book Cover Engine
// Preserves the original website's pastel/editorial SVG cover layout with MAMAR BOI crest,
// Bengali watermark initial, bold serif title, and author ribbon footer.

export interface BookCoverPalette {
  label: string;
  colors: [string, string];
}

export const BOOK_COVER_PALETTES: BookCoverPalette[] = [
  { label: 'মেরুন', colors: ['#8E2C48', '#5E1A2E'] },
  { label: 'পান্না', colors: ['#1E6B4F', '#124634'] },
  { label: 'নীল', colors: ['#2C4A8E', '#1C3166'] },
  { label: 'সোনালি', colors: ['#8A5A1E', '#5C3A10'] },
  { label: 'বেগুনি', colors: ['#5B2C8E', '#3C1B60'] },
  { label: 'টিল', colors: ['#1F6F78', '#124A50'] },
  { label: 'টেরাকোটা', colors: ['#9A3B1B', '#6A2510'] },
  { label: 'স্লেট', colors: ['#374151', '#1F2937'] },
];

const AC_PAL: Array<[string, string]> = BOOK_COVER_PALETTES.map((p) => p.colors);

function wrapCoverTitle(title: string, maxChars = 13): string[] {
  const words = (title || '').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > maxChars) {
      lines.push(cur);
      cur = w;
    } else {
      cur = cur ? `${cur} ${w}` : w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > 4) {
    const trimmed = lines.slice(0, 4);
    trimmed[3] = trimmed[3].slice(0, 11) + '…';
    return trimmed;
  }
  return lines.length ? lines : ['মামার বই'];
}

function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getBookCoverPalette(
  id?: string,
  title?: string,
  paletteIndex?: number
): [string, string] {
  if (
    typeof paletteIndex === 'number' &&
    Number.isFinite(paletteIndex) &&
    paletteIndex >= 0
  ) {
    return AC_PAL[Math.floor(paletteIndex) % AC_PAL.length];
  }
  const seed = [...(String(id || '') + (title || ''))].reduce(
    (s, ch) => s + ch.charCodeAt(0),
    0
  );
  return AC_PAL[seed % AC_PAL.length];
}

export function generateClassicBookCoverUrl(params: {
  id?: string;
  title: string;
  author?: string;
  paletteIndex?: number;
}): string {
  const t = (params.title || 'মামার বই').trim();
  const a = (params.author || 'শাহ সাব্বির').split(',')[0].trim() || 'শাহ সাব্বির';
  const [c1, c2] = getBookCoverPalette(params.id, t, params.paletteIndex);
  const lines = wrapCoverTitle(t, 13);
  const fs = lines.length <= 2 ? 62 : lines.length === 3 ? 52 : 44;
  const y0 = Math.max(500 - (lines.length - 1) * fs * 0.55, 340 + fs + 30);
  const ff = "'Hind Siliguri','Noto Sans Bengali','Noto Serif Bengali',sans-serif";
  const glyph = escapeXml([...t][0] || 'ব');
  const barY = Math.round(y0 + lines.length * fs * 1.25 - fs * 0.4);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 860">
<defs>
  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${c1}"/>
    <stop offset="1" stop-color="${c2}"/>
  </linearGradient>
  <clipPath id="c"><rect width="600" height="340"/></clipPath>
</defs>
<rect width="600" height="860" fill="#fbf7ee"/>
<rect width="600" height="340" fill="url(#g)"/>
<text x="585" y="355" text-anchor="end" font-size="440" font-family="${ff}" font-weight="700" fill="#ffffff" opacity="0.14" clip-path="url(#c)">${glyph}</text>
<rect x="34" y="34" width="108" height="108" rx="24" fill="#ffffff"/>
<circle cx="88" cy="88" r="38" fill="${c1}" opacity="0.12"/>
<text x="88" y="103" text-anchor="middle" font-size="44" font-weight="800" fill="${c2}" font-family="${ff}">ম</text>
<text x="164" y="84" font-size="34" font-weight="800" fill="#ffffff" font-family="Georgia,serif" letter-spacing="2">MAMAR BOI</text>
<text x="164" y="122" font-size="22" fill="#ffffffcc" font-family="${ff}">বইয়ের ডিজিটাল ঘর</text>
${lines
  .map(
    (l, i) =>
      `<text x="300" y="${Math.round(y0 + i * fs * 1.25)}" text-anchor="middle" font-size="${fs}" font-weight="800" fill="#101a36" font-family="${ff}">${escapeXml(l)}</text>`
  )
  .join('')}
<rect x="250" y="${barY}" width="100" height="6" rx="3" fill="${c1}"/>
<rect y="730" width="600" height="130" fill="url(#g)"/>
<text x="300" y="806" text-anchor="middle" font-size="36" font-weight="700" fill="#ffffff" font-family="${ff}">${escapeXml(a)}</text>
</svg>`;

  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function resolveBookCover(book: {
  id?: string;
  title: string;
  author?: string;
  coverUrl?: string;
  paletteIndex?: number;
}): string {
  if (book.coverUrl && book.coverUrl.trim()) return book.coverUrl.trim();
  return generateClassicBookCoverUrl({
    id: book.id,
    title: book.title,
    author: book.author,
    paletteIndex: book.paletteIndex,
  });
}

const IMAGE_FIELD_KEYS = new Set([
  'coverurl',
  'cover',
  'photo_url',
  'book_cover',
  'author_photo',
  'thumb_path',
  'imageurl',
  'avatar_url',
]);

const COVER_FIELD_KEYS = new Set(['coverurl', 'cover', 'book_cover']);

export function isImageFieldKey(key: string): boolean {
  return IMAGE_FIELD_KEYS.has(String(key || '').trim().toLowerCase());
}

export function isCoverFieldKey(key: string): boolean {
  return COVER_FIELD_KEYS.has(String(key || '').trim().toLowerCase());
}
