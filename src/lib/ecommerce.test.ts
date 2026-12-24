import assert from 'node:assert/strict';
import test from 'node:test';
import { Book, OrderItem, PdfItem } from '../types/dhushor';
import { SupabaseBookRaw } from './supabase';
import {
  buildSingleBookWhatsappUrl,
  classifyBookCta,
  extractUnlockedEbookItems,
  getBookFormatOptions,
  hasConfirmedEbookAccess,
  isBookIslamic,
  mapRawBooksToPdfItems,
} from './ecommerce';

const makeBook = (overrides: Partial<Book>): Book => ({
  id: 'sb_1',
  title: 'নমুনা বই',
  author: 'শাহ সাব্বির',
  category: 'উপন্যাস',
  description: 'বিবরণ',
  coverUrl: '',
  price: 250,
  stock: true,
  featured: false,
  createdAt: 1,
  ...overrides,
});

test('getBookFormatOptions keeps real price for paid e-books and marks them ebook-only', () => {
  const paidEbook = makeBook({ id: 'sb_ebook1', category: 'ই-বুক / PDF', price: 120 });
  const raw: SupabaseBookRaw = { id: 'ebook1', type: 'ebook', price: 120 };
  const opts = getBookFormatOptions(paidEbook, raw, false);
  assert.equal(opts.length, 1);
  assert.equal(opts[0].id, 'ebook');
  assert.equal(opts[0].price, 120);
});

test('getBookFormatOptions marks hardcover with Cash on Delivery subtitle and keeps paid price', () => {
  const hardBook = makeBook({ id: 'sb_hard1', category: 'হার্ডকাভার', price: 320 });
  const raw: SupabaseBookRaw = { id: 'hard1', type: 'hard', price: 320 };
  const opts = getBookFormatOptions(hardBook, raw, false);
  assert.equal(opts.length, 1);
  assert.equal(opts[0].id, 'hardcover');
  assert.equal(opts[0].price, 320);
  assert.equal(opts[0].subtitle.includes('ক্যাশ অন ডেলিভারি'), true);
});

test('classifyBookCta differentiates owned, free, paid_ebook, and hardcover', () => {
  const paidEbook = makeBook({ id: 'sb_e1', category: 'ই-বুক / PDF', price: 99 });
  const rawEbook: SupabaseBookRaw = { id: 'e1', type: 'pdf', price: 99 };
  assert.equal(
    classifyBookCta({ book: paidEbook, rawBook: rawEbook, selectedFormat: 'ebook', formatPrice: 99 }),
    'paid_ebook'
  );
  assert.equal(
    classifyBookCta({
      book: paidEbook,
      rawBook: rawEbook,
      selectedFormat: 'ebook',
      formatPrice: 99,
      isOwnedEbook: true,
    }),
    'owned'
  );

  const freeBook = makeBook({ id: 'sb_f1', category: 'ই-বুক / PDF', price: 0 });
  assert.equal(
    classifyBookCta({ book: freeBook, rawBook: { id: 'f1', type: 'pdf', mode: 'free' }, selectedFormat: 'ebook', formatPrice: 0 }),
    'free'
  );

  const hardBook = makeBook({ id: 'sb_h1', category: 'হার্ডকাভার', price: 300 });
  assert.equal(
    classifyBookCta({ book: hardBook, rawBook: { id: 'h1', type: 'hard' }, selectedFormat: 'hardcover', formatPrice: 300 }),
    'hardcover'
  );
});

test('extractUnlockedEbookItems only unlocks confirmed/delivered e-book orders', () => {
  const ebook = makeBook({ id: 'sb_e2', title: 'আমার ই-বুক', category: 'ই-বুক / PDF', price: 150 });
  const pdf: PdfItem = {
    id: 'pdf_2',
    title: 'আমার ই-বুক',
    author: 'শাহ সাব্বির',
    category: 'ই-বুক',
    description: '',
    accessType: 'premium',
    fileUrl: 'https://example.com/ebook.pdf',
    allowDownload: true,
    featured: false,
    createdAt: 1,
  };
  const orders: OrderItem[] = [
    {
      id: 'ord_pending',
      userUid: 'u1',
      customerName: 'A',
      phone: '017',
      address: 'ডিজিটাল',
      zone: 'dhaka',
      deliveryFee: 0,
      subtotal: 150,
      total: 150,
      items: [{ bookId: 'sb_e2', title: 'আমার ই-বুক', price: 150, qty: 1, format: 'ebook' }],
      status: 'pending',
      createdAt: 1,
    },
    {
      id: 'ord_conf',
      userUid: 'u1',
      customerName: 'A',
      phone: '017',
      address: 'ডিজিটাল',
      zone: 'dhaka',
      deliveryFee: 0,
      subtotal: 150,
      total: 150,
      items: [{ bookId: 'sb_e2', title: 'আমার ই-বুক', price: 150, qty: 1, format: 'ebook' }],
      status: 'confirmed',
      createdAt: 2,
    },
    {
      id: 'ord_hard',
      userUid: 'u1',
      customerName: 'A',
      phone: '017',
      address: 'ঢাকা',
      zone: 'dhaka',
      deliveryFee: 70,
      subtotal: 300,
      total: 370,
      items: [{ bookId: 'sb_h9', title: 'ছাপা বই', price: 300, qty: 1, format: 'hardcover' }],
      status: 'confirmed',
      createdAt: 3,
    },
  ];
  assert.equal(hasConfirmedEbookAccess(orders.slice(0, 1), 'sb_e2'), false);
  assert.equal(hasConfirmedEbookAccess(orders, 'sb_e2'), true);
  const unlocked = extractUnlockedEbookItems(orders, [ebook], [], [pdf]);
  assert.equal(unlocked.length, 1);
  assert.equal(unlocked[0].bookId, 'sb_e2');
  assert.equal(unlocked[0].downloadUrl, 'https://example.com/ebook.pdf');
});

test('mapRawBooksToPdfItems merges Supabase PDFs/ebooks without duplicates', () => {
  const existing: PdfItem[] = [
    {
      id: 'p1',
      title: 'Existing Book',
      author: 'A',
      category: 'PDF',
      description: '',
      accessType: 'free',
      allowDownload: true,
      featured: false,
      createdAt: 1,
    },
  ];
  const raw: SupabaseBookRaw[] = [
    { id: '1', title: 'Existing Book', type: 'pdf', mode: 'free' },
    { id: '2', title: 'Free PDF Guide', type: 'pdf', mode: 'free' },
    { id: '3', title: 'Paid Ebook', type: 'ebook', price: 80 },
    { id: '4', title: 'Printed Novel', type: 'hard', price: 300 },
  ];
  const merged = mapRawBooksToPdfItems(raw, existing);
  assert.equal(merged.length, 3);
  assert.equal(merged[1].accessType, 'free');
  assert.equal(merged[2].accessType, 'premium');
  assert.equal(merged[2].price, 80);
});

test('isBookIslamic detects muslim flag and Islamic keywords', () => {
  assert.equal(isBookIslamic(makeBook({ category: 'সাহিত্য' }), { id: '1', muslim: true }), true);
  assert.equal(isBookIslamic(makeBook({ category: 'ইসলামিক বই' })), true);
  assert.equal(isBookIslamic(makeBook({ category: 'উপন্যাস', title: 'গল্প' })), false);
});

test('buildSingleBookWhatsappUrl omits delivery charge for ebooks', () => {
  const url = buildSingleBookWhatsappUrl({
    whatsapp: '01700000000',
    bookTitle: 'ই-বুক টেস্ট',
    unitPrice: 100,
    qty: 1,
    deliveryFee: 70,
    zone: 'dhaka',
    format: 'ebook',
  });
  const decoded = decodeURIComponent(url);
  assert.equal(decoded.includes('সর্বমোট: ৳100'), true);
  assert.equal(decoded.includes('ই-বুক'), true);
});
