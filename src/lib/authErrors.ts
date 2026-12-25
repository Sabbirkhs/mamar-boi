export interface MappedAuthError {
  code: string;
  message: string;
  suggestPopupHelp: boolean;
  suggestDomainHelp: boolean;
}

export function mapAuthErrorToBengali(err: unknown): MappedAuthError {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const lower = `${rawCode} ${rawMessage}`.toLowerCase();

  if (rawCode === 'auth/popup-blocked' || lower.includes('popup-blocked')) {
    return {
      code: rawCode || 'auth/popup-blocked',
      message:
        'আপনার ব্রাউজার লগইন পপআপটি ব্লক করেছে। ব্রাউজারে পপআপ অনুমতি (Allow popups) দিয়ে আবার চেষ্টা করুন অথবা নিচে Chrome/Safari ব্রাউজারে খুলুন।',
      suggestPopupHelp: true,
      suggestDomainHelp: false,
    };
  }

  if (
    rawCode === 'auth/popup-closed-by-user' ||
    lower.includes('popup-closed-by-user')
  ) {
    return {
      code: rawCode || 'auth/popup-closed-by-user',
      message:
        'লগইন সম্পন্ন হওয়ার আগেই পপআপ উইন্ডো বন্ধ করা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
      suggestPopupHelp: false,
      suggestDomainHelp: false,
    };
  }

  if (
    rawCode === 'auth/cancelled-popup-request' ||
    lower.includes('cancelled-popup-request')
  ) {
    return {
      code: rawCode || 'auth/cancelled-popup-request',
      message: 'আগের লগইন অনুরোধ বাতিল হয়েছে। অনুগ্রহ করে এক বার ক্লিক করে অপেক্ষা করুন।',
      suggestPopupHelp: false,
      suggestDomainHelp: false,
    };
  }

  if (
    rawCode === 'auth/unauthorized-domain' ||
    lower.includes('unauthorized-domain')
  ) {
    return {
      code: rawCode || 'auth/unauthorized-domain',
      message:
        'এই ওয়েব ঠিকানাটি (domain) Firebase Authorized Domains-এ যুক্ত নেই। তাই Google লগইন বন্ধ হয়েছে। Firebase Console → Authentication → Settings → Authorized domains-এ এই ডোমেইনটি যুক্ত করুন।',
      suggestPopupHelp: false,
      suggestDomainHelp: true,
    };
  }

  if (
    rawCode === 'auth/operation-not-allowed' ||
    lower.includes('operation-not-allowed')
  ) {
    return {
      code: rawCode || 'auth/operation-not-allowed',
      message:
        'Google সাইন-ইন বর্তমানে চালু নেই। Firebase Console → Authentication → Sign-in method থেকে Google চালু করুন।',
      suggestPopupHelp: false,
      suggestDomainHelp: false,
    };
  }

  if (
    rawCode === 'auth/network-request-failed' ||
    lower.includes('network-request-failed')
  ) {
    return {
      code: rawCode || 'auth/network-request-failed',
      message: 'ইন্টারনেট সংযোগে সমস্যা হয়েছে। সংযোগ চেক করে আবার চেষ্টা করুন।',
      suggestPopupHelp: false,
      suggestDomainHelp: false,
    };
  }

  if (
    rawCode === 'auth/web-storage-unsupported' ||
    lower.includes('web-storage-unsupported') ||
    lower.includes('third-party')
  ) {
    return {
      code: rawCode || 'auth/web-storage-unsupported',
      message:
        'এই ব্রাউজারে কুকি বা স্টোরেজ বন্ধ থাকায় লগইন হয়নি। সরাসরি Chrome বা Safari ব্রাউজারে পেজটি খুলে চেষ্টা করুন।',
      suggestPopupHelp: true,
      suggestDomainHelp: false,
    };
  }

  if (rawCode === 'auth/user-disabled') {
    return {
      code: rawCode,
      message: 'এই অ্যাকাউন্টটি সাময়িকভাবে নিষ্ক্রিয় করা হয়েছে।',
      suggestPopupHelp: false,
      suggestDomainHelp: false,
    };
  }

  return {
    code: rawCode || 'unknown',
    message: rawMessage
      ? `লগইন করা যায়নি (${rawCode || 'error'}): ${rawMessage}`
      : 'লগইন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন বা ব্রাউজার পরিবর্তন করে দেখুন।',
    suggestPopupHelp: true,
    suggestDomainHelp: false,
  };
}

export type LoginIdentifierType = 'empty' | 'email' | 'phone' | 'invalid';

export function normalizeBdPhone(raw: string): string {
  const digits = (raw || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+8801')) return digits.slice(3);
  if (digits.startsWith('8801')) return digits.slice(2);
  return digits;
}

export function classifyLoginIdentifier(raw: string): LoginIdentifierType {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'empty';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) return 'email';
  const normalized = normalizeBdPhone(trimmed);
  if (/^01[3-9]\d{8}$/.test(normalized)) return 'phone';
  return 'invalid';
}

export function mapSupabaseAuthErrorToBengali(rawMessage: string): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();

  if (!msg) {
    return 'লগইন করা যায়নি। অনুগ্রহ করে ইমেইল ও পাসওয়ার্ড চেক করে আবার চেষ্টা করুন।';
  }
  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। আগে অ্যাকাউন্ট না খুলে থাকলে "নতুন অ্যাকাউন্ট" ট্যাবে যান অথবা "Google দিয়ে লগইন" করুন।';
  }
  if (lower.includes('email not confirmed') || lower.includes('email_not_confirmed')) {
    return 'আপনার ইমেইলটি এখনো ভেরিফাই করা হয়নি। ইমেইলের Inbox বা Spam ফোল্ডারে পাঠানো কনফার্মেশন লিংকে ক্লিক করে তারপর লগইন করুন।';
  }
  if (
    lower.includes('user already registered') ||
    lower.includes('already exists') ||
    lower.includes('email_exists')
  ) {
    return 'এই ইমেইল দিয়ে আগেই একটি অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে "লগইন" ট্যাবে গিয়ে লগইন করুন।';
  }
  if (lower.includes('password should be at least') || lower.includes('weak_password')) {
    return 'পাসওয়ার্ডটি কমপক্ষে ৬ অক্ষরের হতে হবে।';
  }
  if (lower.includes('invalid format') || lower.includes('unable to validate email')) {
    return 'সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@gmail.com)।';
  }
  if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) {
    return 'অল্প সময়ে অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'এই লগইন পদ্ধতিটি বর্তমানে চালু নেই। অনুগ্রহ করে Google বাটন অথবা ইমেইল ও পাসওয়ার্ড ব্যবহার করুন।';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'ইন্টারনেট সংযোগে সমস্যা হয়েছে। সংযোগ চেক করে আবার চেষ্টা করুন।';
  }
  if (lower.includes('signups not allowed')) {
    return 'নতুন অ্যাকাউন্ট তৈরি সাময়িকভাবে বন্ধ আছে। Google দিয়ে লগইন করে দেখুন।';
  }
  return msg;
}

