import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSharePayload,
  toSafeTargetId,
  toStatDocId,
} from './engagement';
import {
  WRITER_SUBMISSION_STATUS_LABEL,
  filterSubmissionsByStatus,
  normalizeWriterDraft,
  WriterSubmissionRecord,
} from './writerStudio';

test('toSafeTargetId keeps clean ASCII IDs and sanitizes spaces/symbols', () => {
  assert.equal(toSafeTargetId('story_123-abc'), 'story_123-abc');
  assert.equal(toSafeTargetId('  sb 99/test!  '), 'sb_99_test');
  assert.equal(toSafeTargetId('বাংলা শিরোনাম').startsWith('item_'), true);
});

test('toSafeTargetId generates deterministic fallback hashes for non-ASCII IDs', () => {
  const first = toSafeTargetId('রবীন্দ্রনাথ');
  const second = toSafeTargetId('রবীন্দ্রনাথ');
  const other = toSafeTargetId('নজরুল');
  assert.equal(first, second);
  assert.notEqual(first, other);
});

test('toStatDocId prefixes targetType and clamps length to <= 128 chars', () => {
  const docId = toStatDocId('poem', 'kobi-01');
  assert.equal(docId, 'poem__kobi-01');
  const longId = toStatDocId('story', 'x'.repeat(200));
  assert.equal(longId.length <= 128, true);
});

test('buildSharePayload constructs Bengali headline and clamps long summary', () => {
  const payload = buildSharePayload({
    title: 'নদীর ধারে সন্ধ্যা',
    author: 'শাহ সাব্বির',
    kindLabel: 'গল্প',
    summary: 'ক'.repeat(220),
    url: 'https://mamarboi.app/story/1',
  });
  assert.equal(payload.title, 'নদীর ধারে সন্ধ্যা | মামার বই');
  assert.equal(payload.text.includes('«নদীর ধারে সন্ধ্যা»'), true);
  assert.equal(payload.text.includes('লেখক: শাহ সাব্বির'), true);
  assert.equal(payload.text.includes('…'), true);
  assert.equal(payload.url, 'https://mamarboi.app/story/1');
});

test('WRITER_SUBMISSION_STATUS_LABEL covers all four statuses', () => {
  assert.equal(Boolean(WRITER_SUBMISSION_STATUS_LABEL.draft), true);
  assert.equal(Boolean(WRITER_SUBMISSION_STATUS_LABEL.pending), true);
  assert.equal(Boolean(WRITER_SUBMISSION_STATUS_LABEL.approved), true);
  assert.equal(Boolean(WRITER_SUBMISSION_STATUS_LABEL.rejected), true);
});

test('filterSubmissionsByStatus returns matching items cleanly', () => {
  const base: WriterSubmissionRecord = {
    id: '1',
    userUid: 'u1',
    authorName: 'লেখক',
    title: 'শিরোনাম',
    kind: 'গল্প',
    target: 'library',
    body: 'মূল লেখা',
    status: 'draft',
    createdAtMs: 1,
    updatedAtMs: 1,
  };
  const list: WriterSubmissionRecord[] = [
    base,
    { ...base, id: '2', status: 'pending' },
    { ...base, id: '3', status: 'approved' },
    { ...base, id: '4', status: 'rejected' },
  ];
  assert.equal(filterSubmissionsByStatus(list, 'all').length, 4);
  assert.equal(filterSubmissionsByStatus(list, 'draft').length, 1);
  assert.equal(filterSubmissionsByStatus(list, 'pending')[0].id, '2');
  assert.equal(filterSubmissionsByStatus(list, 'approved')[0].id, '3');
  assert.equal(filterSubmissionsByStatus(list, 'rejected')[0].id, '4');
});

test('normalizeWriterDraft trims fields, builds excerpt fallback, and strips unsafe cover URLs', () => {
  const clean = normalizeWriterDraft({
    title: '  নতুন কবিতা  ',
    target: 'library',
    body: '  ভোরের আলো মেঘের ফাঁকে নেমে আসে ধীরে ধীরে।  ',
    coverUrl: 'javascript:alert(1)',
  });
  assert.equal(clean.title, 'নতুন কবিতা');
  assert.equal(clean.kind, 'গল্প');
  assert.equal(clean.category, 'গল্প');
  assert.equal(clean.excerpt, 'ভোরের আলো মেঘের ফাঁকে নেমে আসে ধীরে ধীরে।');
  assert.equal(clean.coverUrl, '');

  const withHttps = normalizeWriterDraft({
    title: 'প্রচ্ছদসহ গল্প',
    kind: 'উপন্যাস',
    category: 'সাহিত্য',
    target: 'magazine',
    excerpt: 'সংক্ষিপ্ত সারাংশ',
    body: 'মূল লেখা এখানে।',
    coverUrl: 'https://example.com/cover.jpg',
  });
  assert.equal(withHttps.coverUrl, 'https://example.com/cover.jpg');
  assert.equal(withHttps.excerpt, 'সংক্ষিপ্ত সারাংশ');
});
