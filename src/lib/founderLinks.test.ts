import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSafeFounderLinkUrl,
  MAX_FOUNDER_LINKS,
  normalizeFounderUrl,
  resolveFounderLinks,
  sanitizeFounderLinksForSave,
} from './founderLinks';

test('normalizeFounderUrl adds https scheme, accepts mailto, and blocks unsafe schemes', () => {
  assert.equal(normalizeFounderUrl('facebook.com/mamarboi'), 'https://facebook.com/mamarboi');
  assert.equal(normalizeFounderUrl('https://youtube.com/@mamarboi'), 'https://youtube.com/@mamarboi');
  assert.equal(normalizeFounderUrl('sabibirahmed9@gmail.com'), 'mailto:sabibirahmed9@gmail.com');
  assert.equal(normalizeFounderUrl('javascript:alert(1)'), '');
  assert.equal(normalizeFounderUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(isSafeFounderLinkUrl('https://rokomari.com/book'), true);
  assert.equal(isSafeFounderLinkUrl('mailto:info@mamarboi.com'), true);
  assert.equal(isSafeFounderLinkUrl('javascript:void(0)'), false);
});

test('resolveFounderLinks respects explicit empty customLinksOverride array', () => {
  const base = [{ id: '1', label: 'Facebook', url: 'https://facebook.com/a', sort: 0 }];
  assert.equal(resolveFounderLinks(base, undefined).length, 1);
  assert.deepEqual(resolveFounderLinks(base, []), []);
});

test('sanitizeFounderLinksForSave filters invalid rows, deduplicates ids, and caps at MAX_FOUNDER_LINKS', () => {
  const many = Array.from({ length: MAX_FOUNDER_LINKS + 5 }, (_, i) => ({
    id: 'dup',
    label: `Link ${i + 1}`,
    url: `https://example.com/${i + 1}`,
  }));
  many.unshift({ id: 'bad', label: 'Bad', url: 'javascript:alert(1)' });
  many.unshift({ id: 'empty', label: '   ', url: 'https://example.com/x' });

  const cleaned = sanitizeFounderLinksForSave(many);
  assert.equal(cleaned.length, MAX_FOUNDER_LINKS);
  assert.equal(new Set(cleaned.map((x) => x.id)).size, MAX_FOUNDER_LINKS);
  assert.equal(cleaned[0].label, 'Link 1');
  assert.equal(cleaned[0].sort, 0);
});
