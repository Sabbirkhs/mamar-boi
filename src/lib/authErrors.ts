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
