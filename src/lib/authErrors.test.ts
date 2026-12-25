import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyLoginIdentifier,
  mapAuthErrorToBengali,
  mapSupabaseAuthErrorToBengali,
  normalizeBdPhone,
} from './authErrors';

test('mapAuthErrorToBengali translates popup-blocked and unauthorized-domain clearly', () => {
  const blocked = mapAuthErrorToBengali({ code: 'auth/popup-blocked', message: 'Blocked' });
  assert.equal(blocked.suggestPopupHelp, true);
  assert.equal(blocked.suggestDomainHelp, false);
  assert.match(blocked.message, /পপআপ/);

  const unauth = mapAuthErrorToBengali({ code: 'auth/unauthorized-domain', message: 'bad domain' });
  assert.equal(unauth.suggestDomainHelp, true);
  assert.match(unauth.message, /Authorized Domains/i);

  const closed = mapAuthErrorToBengali({ code: 'auth/popup-closed-by-user' });
  assert.equal(closed.code, 'auth/popup-closed-by-user');
  assert.match(closed.message, /বন্ধ/);
});

test('mapSupabaseAuthErrorToBengali maps common Supabase auth errors to Bengali', () => {
  assert.match(mapSupabaseAuthErrorToBengali('Invalid login credentials'), /সঠিক নয়/);
  assert.match(mapSupabaseAuthErrorToBengali('Email not confirmed'), /ভেরিফাই/);
  assert.match(mapSupabaseAuthErrorToBengali('User already registered'), /আগেই/);
  assert.match(mapSupabaseAuthErrorToBengali('Password should be at least 6 characters'), /৬ অক্ষরের/);
  assert.match(mapSupabaseAuthErrorToBengali('Unsupported provider: provider is not enabled'), /চালু নেই/);
  assert.match(mapSupabaseAuthErrorToBengali('Failed to fetch'), /ইন্টারনেট/);
});

test('classifyLoginIdentifier detects email, BD phone numbers, empty, and invalid inputs', () => {
  assert.equal(classifyLoginIdentifier(''), 'empty');
  assert.equal(classifyLoginIdentifier('sabibirahmed9@gmail.com'), 'email');
  assert.equal(classifyLoginIdentifier('01712345678'), 'phone');
  assert.equal(classifyLoginIdentifier('+8801812-345678'), 'phone');
  assert.equal(classifyLoginIdentifier('8801912345678'), 'phone');
  assert.equal(classifyLoginIdentifier('not-an-email'), 'invalid');
  assert.equal(normalizeBdPhone('+8801812-345678'), '01812345678');
});
