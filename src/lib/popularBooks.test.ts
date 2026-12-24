import test from 'node:test';
import assert from 'node:assert/strict';
import { Book, SiteSettings } from '../types/dhushor';
import {
  computeNextPopularIds,
  computeNextShowcaseIds,
  getPopularBooks,
  getShowcaseBooks,
  isBookPopular,
  sanitizeSiteSettingsForFirestore,
} from './popularBooks';

function makeBook(overrides: Partial<Book>): Book {
  return {
    id: overrides.id || 'b1',
    title: overrides.title || 'Book',
    author: overrides.author || 'Author',
    category: overrides.category || 'উপন্যাস',
    description: overrides.description || '',
    coverUrl: overrides.coverUrl || '',
    price: overrides.price ?? 100,
    stock: overrides.stock ?? true,
    featured: overrides.featured ?? false,
    createdAt: overrides.createdAt ?? 1,
  };
}

test('isBookPopular and getPopularBooks respect explicit empty popularBookIds array', () => {
  const b1 = makeBook({ id: 'b1', featured: true });
  const b2 = makeBook({ id: 'b2', featured: true });
  assert.equal(isBookPopular(b1, undefined), true);
  assert.equal(isBookPopular(b1, []), false);
  assert.deepEqual(getPopularBooks([b1, b2], []), []);
});

test('computeNextPopularIds removes last item cleanly instead of re-seeding featured', () => {
  const b1 = makeBook({ id: 'b1', featured: true });
  const b2 = makeBook({ id: 'b2', featured: true });
  assert.deepEqual(computeNextPopularIds([b1, b2], ['b1'], 'b1'), []);
  assert.deepEqual(computeNextPopularIds([b1, b2], ['b1'], 'b2'), ['b2', 'b1']);
});

test('getShowcaseBooks prioritizes admin-selected showcaseBookIds in order', () => {
  const b1 = makeBook({ id: 'b1', featured: true });
  const b2 = makeBook({ id: 'b2', featured: false });
  const b3 = makeBook({ id: 'b3', featured: false });
  const b4 = makeBook({ id: 'b4', featured: true });
  const out = getShowcaseBooks([b1, b2, b3, b4], ['b1', 'b4'], ['b3', 'b2', 'b4']);
  assert.deepEqual(out.map((b) => b.id), ['b3', 'b2', 'b4']);
});

test('computeNextShowcaseIds toggles books in and out of hero showcase', () => {
  const b1 = makeBook({ id: 'b1', featured: true });
  const b2 = makeBook({ id: 'b2', featured: true });
  const b3 = makeBook({ id: 'b3', featured: true });
  const b4 = makeBook({ id: 'b4', featured: false });
  const added = computeNextShowcaseIds([b1, b2, b3, b4], undefined, ['b1', 'b2'], 'b4');
  assert.deepEqual(added, ['b4', 'b1', 'b2']);
  const removed = computeNextShowcaseIds([b1, b2, b3, b4], undefined, added, 'b1');
  assert.deepEqual(removed, ['b4', 'b2']);
});

test('sanitizeSiteSettingsForFirestore strips id and legacy unknown fields', () => {
  const dirty = {
    id: 'main',
    unknownLegacyField: 'bad',
    authorName: 'শাহ সাব্বির',
    authorTitle: 'প্রতিষ্ঠাতা',
    authorBio: '',
    authorAvatarUrl: '',
    heroTitle: 'মামার বই',
    heroSubtitle: '',
    heroBannerUrl: '',
    verifiedAuthor: true,
    facebookUrl: '',
    youtubeUrl: '',
    email: '',
    whatsappNumber: '',
    dhakaDeliveryFee: 60,
    outsideDhakaDeliveryFee: 120,
    assetVersion: 2,
    popularBookIds: ['b1'],
    showcaseBookIds: ['b2'],
  } as unknown as SiteSettings;
  const clean = sanitizeSiteSettingsForFirestore(dirty);
  assert.equal('id' in clean, false);
  assert.equal('unknownLegacyField' in clean, false);
  assert.deepEqual(clean.showcaseBookIds, ['b2']);
  assert.equal(typeof clean.updatedAt, 'number');
});
