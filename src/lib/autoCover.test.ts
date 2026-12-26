import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOK_COVER_PALETTES,
  generateClassicBookCoverUrl,
  getBookCoverPalette,
  isCoverFieldKey,
  isImageFieldKey,
  resolveBookCover,
} from './autoCover';

describe('autoCover engine', () => {
  it('exposes 8 named classic cover palettes', () => {
    assert.equal(BOOK_COVER_PALETTES.length, 8);
    for (const pal of BOOK_COVER_PALETTES) {
      assert.ok(pal.label.length > 0);
      assert.match(pal.colors[0], /^#[0-9A-Fa-f]{6}$/);
      assert.match(pal.colors[1], /^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('selects explicit paletteIndex and wraps modulo palette count', () => {
    assert.deepEqual(getBookCoverPalette('a', 'b', 0), BOOK_COVER_PALETTES[0].colors);
    assert.deepEqual(getBookCoverPalette('a', 'b', 3), BOOK_COVER_PALETTES[3].colors);
    assert.deepEqual(getBookCoverPalette('a', 'b', 8), BOOK_COVER_PALETTES[0].colors);
  });

  it('generates deterministic Bengali SVG data URL with crest and XML escaping', () => {
    const url = generateClassicBookCoverUrl({
      id: 'b1',
      title: 'গল্প & কবিতা <বিশেষ>',
      author: 'শাহ সাব্বির, অতিথি লেখক',
      paletteIndex: 2,
    });
    assert.ok(url.startsWith('data:image/svg+xml;charset=utf-8,'));
    const svg = decodeURIComponent(url.replace('data:image/svg+xml;charset=utf-8,', ''));
    assert.ok(svg.includes('MAMAR BOI'));
    assert.ok(svg.includes(BOOK_COVER_PALETTES[2].colors[0]));
    assert.ok(svg.includes('গল্প &amp; কবিতা'));
    assert.ok(svg.includes('&lt;বিশেষ&gt;'));
    assert.ok(svg.includes('শাহ সাব্বির'));
    assert.ok(!svg.includes('অতিথি লেখক'));
  });

  it('prefers uploaded coverUrl over auto-cover and falls back when blank', () => {
    const custom = 'data:image/jpeg;base64,/9j/4AAQ';
    assert.equal(resolveBookCover({ title: 'বই', coverUrl: custom }), custom);
    assert.equal(resolveBookCover({ title: 'বই', coverUrl: `  ${custom}  ` }), custom);
    const fallback = resolveBookCover({ title: 'মেঘের বাড়ি', coverUrl: '   ', paletteIndex: 1 });
    assert.ok(fallback.startsWith('data:image/svg+xml;charset=utf-8,'));
    assert.ok(decodeURIComponent(fallback).includes(BOOK_COVER_PALETTES[1].colors[0]));
  });

  it('identifies image and cover field keys accurately', () => {
    for (const k of ['coverUrl', 'cover', 'photo_url', 'book_cover', 'author_photo', 'thumb_path']) {
      assert.equal(isImageFieldKey(k), true, `expected ${k} to be image field`);
    }
    assert.equal(isImageFieldKey('title'), false);
    assert.equal(isImageFieldKey('description'), false);
    assert.equal(isCoverFieldKey('coverUrl'), true);
    assert.equal(isCoverFieldKey('book_cover'), true);
    assert.equal(isCoverFieldKey('photo_url'), false);
  });
});
