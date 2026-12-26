import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOK_CATEGORIES,
  BOOK_FORMAT_OPTIONS,
  TARGET_READER_OPTIONS,
  buildFirestoreBookPayload,
  buildSupabaseBookPatch,
  computeBookDiscountPct,
  createDraftFromBook,
  getBookFormatLabel,
  mapBookTypeToSupabaseType,
  mapSupabaseTypeToBookType,
  sanitizeStringList,
} from './bookMetadata';

describe('bookMetadata helpers', () => {
  it('provides rich Rokomari presets for categories, formats, and target readers', () => {
    assert.ok(BOOK_CATEGORIES.length >= 12);
    assert.ok(BOOK_FORMAT_OPTIONS.length >= 5);
    assert.ok(TARGET_READER_OPTIONS.length >= 8);
    assert.equal(getBookFormatLabel('ebook'), 'ই-বুক / PDF');
  });

  it('computes discount percentage accurately and ignores invalid values', () => {
    assert.equal(computeBookDiscountPct(240, 300), 20);
    assert.equal(computeBookDiscountPct(300, 300), 0);
    assert.equal(computeBookDiscountPct(350, 300), 0);
    assert.equal(computeBookDiscountPct(100, undefined), 0);
  });

  it('sanitizes and deduplicates string lists with max cap', () => {
    const out = sanitizeStringList([' তরুণ ', 'ছাত্র', 'তরুণ', '', '  ', 'গবেষক'], 2);
    assert.deepEqual(out, ['তরুণ', 'ছাত্র']);
  });

  it('maps book format types cleanly between editor and Supabase', () => {
    assert.equal(mapBookTypeToSupabaseType('ebook'), 'pdf');
    assert.equal(mapBookTypeToSupabaseType('magazine'), 'mag');
    assert.equal(mapBookTypeToSupabaseType('hardcover'), 'hard');
    assert.equal(mapSupabaseTypeToBookType('pdf'), 'ebook');
    assert.equal(mapSupabaseTypeToBookType('mag'), 'magazine');
    assert.equal(mapSupabaseTypeToBookType('hard'), 'hardcover');
  });

  it('builds Firestore book payload with free mode zero price and palette index', () => {
    const draft = createDraftFromBook(null, 'শাহ সাব্বির');
    draft.title = '  আলোর পথ  ';
    draft.saleMode = 'free';
    draft.price = '290';
    draft.coverPaletteIndex = 3;
    draft.targetReaders = ['ছাত্র-ছাত্রী ও শিক্ষার্থী', 'ছাত্র-ছাত্রী ও শিক্ষার্থী', 'তরুণ ও যুবসমাজ'];
    const payload = buildFirestoreBookPayload(draft, 'data:image/svg+xml;charset=utf-8,abc');
    assert.equal(payload.title, 'আলোর পথ');
    assert.equal(payload.price, 0);
    assert.equal(payload.coverPaletteIndex, 3);
    assert.deepEqual(payload.targetReaders, ['ছাত্র-ছাত্রী ও শিক্ষার্থী', 'তরুণ ও যুবসমাজ']);
  });

  it('builds Supabase patch keeping sale_price when originalPrice exceeds price', () => {
    const draft = createDraftFromBook(null, 'শাহ সাব্বির');
    draft.title = 'বইয়ের নাম';
    draft.bookType = 'ebook';
    draft.saleMode = 'paid';
    draft.price = '180';
    draft.originalPrice = '250';
    draft.isIslamic = true;
    const patch = buildSupabaseBookPatch(draft, '');
    assert.equal(patch.type, 'pdf');
    assert.equal(patch.price, 250);
    assert.equal(patch.sale_price, 180);
    assert.equal(patch.muslim, true);
  });
});
