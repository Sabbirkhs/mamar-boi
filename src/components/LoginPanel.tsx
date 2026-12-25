import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Truck,
  User as UserIcon,
  X,
  BookOpen,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../lib/firebase';
import { classifyLoginIdentifier } from '../lib/authErrors';

interface LoginPanelProps {
  variant?: 'account' | 'admin' | 'modal';
  currentEmail?: string | null;
  sbEmail?: string | null;
  onGoogleSignIn: () => void | Promise<unknown>;
  onGoogleSignOut?: () => void | Promise<unknown>;
  onClose?: () => void;
  // Optional email/password account auth (backed by Supabase Email/Password)
  enableEmailAuth?: boolean;
  emailMode?: 'login' | 'signup';
  onEmailModeChange?: (mode: 'login' | 'signup') => void;
  emailValue?: string;
  onEmailChange?: (v: string) => void;
  passwordValue?: string;
  onPasswordChange?: (v: string) => void;
  nameValue?: string;
  onNameChange?: (v: string) => void;
  onEmailSubmit?: (e: React.FormEvent) => void;
  busy?: boolean;
  googleBusy?: boolean;
  errorMsg?: string;
  noticeMsg?: string;
  suggestPopupHelp?: boolean;
  suggestDomainHelp?: boolean;
  onClearError?: () => void;
}

const GoogleGMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.94H1.29v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4.01-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.29 6.6l4.01 3.1C6.24 6.87 8.88 4.76 12 4.76z"
    />
  </svg>
);

export const LoginPanel: React.FC<LoginPanelProps> = ({
  variant = 'account',
  currentEmail,
  sbEmail,
  onGoogleSignIn,
  onGoogleSignOut,
  onClose,
  enableEmailAuth = false,
  emailMode = 'login',
  onEmailModeChange,
  emailValue = '',
  onEmailChange,
  passwordValue = '',
  onPasswordChange,
  nameValue = '',
  onNameChange,
  onEmailSubmit,
  busy = false,
  googleBusy = false,
  errorMsg = '',
  noticeMsg = '',
  suggestPopupHelp = false,
  suggestDomainHelp = false,
  onClearError,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [phoneNotice, setPhoneNotice] = useState(false);

  const isAdminGate = variant === 'admin';
  const wrongAccountSignedIn = isAdminGate && Boolean(currentEmail);
  const sbAdminSignedIn =
    isAdminGate &&
    !currentEmail &&
    Boolean(sbEmail && sbEmail.trim().toLowerCase() === ADMIN_EMAIL);
  const identifierType = classifyLoginIdentifier(emailValue);
  const isPhoneTyped = identifierType === 'phone';
  const anyBusy = busy || googleBusy;
  const currentHost =
    typeof window !== 'undefined' ? window.location.hostname : '';

  const handleFormSubmit = (e: React.FormEvent) => {
    if (isPhoneTyped) {
      e.preventDefault();
      setPhoneNotice(true);
      return;
    }
    setPhoneNotice(false);
    onEmailSubmit?.(e);
  };

  return (
    <div className="mx-auto w-full max-w-[460px] relative">
      <div className="rounded-3xl border border-[var(--dp-border)] bg-white dark:bg-[#11192e] shadow-[0_20px_55px_-24px_rgba(16,26,54,0.28)] overflow-hidden">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="লগইন উইন্ডো বন্ধ করুন"
            className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full border border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)] flex items-center justify-center cursor-pointer transition"
          >
            <X className="w-4 h-4 text-[var(--dp-heading)]" />
          </button>
        )}

        {/* Top Crisp E-Commerce Brand Band (Rokomari-inspired) */}
        <div className="px-6 pt-7 pb-5 text-center border-b border-[var(--dp-border)]/70 bg-gradient-to-b from-[#fbf7ee] to-white dark:from-[#16213e] dark:to-[#11192e] space-y-2.5">
          <img
            src="/mamar-boi-logo.jpg"
            alt="MAMAR BOI"
            className="w-14 h-14 mx-auto rounded-full object-cover border-2 border-[#dfb15b] bg-white shadow-md"
          />
          <div className="space-y-1">
            <h2 className="font-serif-bn text-xl sm:text-2xl font-bold text-[#101a36] dark:text-white">
              {isAdminGate
                ? wrongAccountSignedIn
                  ? 'ভিন্ন অ্যাকাউন্টে লগইন করা আছে'
                  : 'অ্যাডমিন লগইন'
                : emailMode === 'signup' && enableEmailAuth
                ? 'মামার বই-এ নতুন অ্যাকাউন্ট'
                : 'মামার বই-এ লগইন করুন'}
            </h2>
            <p className="text-xs text-[#5f6678] dark:text-slate-300 leading-relaxed max-w-sm mx-auto">
              {isAdminGate
                ? wrongAccountSignedIn
                  ? `আপনি বর্তমানে ${currentEmail} অ্যাকাউন্টে আছেন। অ্যাডমিন প্যানেল খুলতে ${ADMIN_EMAIL} দিয়ে লগইন করুন।`
                  : sbAdminSignedIn
                  ? `আপনি ইমেইল অ্যাকাউন্ট (${sbEmail}) দিয়ে লগইন আছেন। লাইভ অ্যাডমিন প্যানেল ও ডাটাবেস নিয়ন্ত্রণের জন্য নিচের Google বাটনে এক ক্লিকে লগইন করুন।`
                  : `অনুমোদিত অ্যাডমিন অ্যাকাউন্ট (${ADMIN_EMAIL}) দিয়ে প্রবেশ করুন — সাথে সাথেই অ্যাডমিন প্যানেল খুলে যাবে।`
                : 'দ্রুত অর্ডার, ই-বুক ডাউনলোড এবং পছন্দের বই সংরক্ষণ করতে লগইন করুন।'}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7 space-y-4">
          {/* Login / Sign-up Mode Tabs (Rokomari-style) */}
          {enableEmailAuth && onEmailSubmit && !isAdminGate && (
            <div className="grid grid-cols-2 border-b border-[var(--dp-border)]">
              <button
                type="button"
                onClick={() => {
                  setPhoneNotice(false);
                  onClearError?.();
                  onEmailModeChange?.('login');
                }}
                className={`pb-2.5 text-sm font-bold border-b-2 cursor-pointer transition ${
                  emailMode === 'login'
                    ? 'border-[#b8893a] text-[#101a36] dark:text-white'
                    : 'border-transparent text-[#6f7789] hover:text-[#101a36] dark:hover:text-white'
                }`}
              >
                লগইন
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhoneNotice(false);
                  onClearError?.();
                  onEmailModeChange?.('signup');
                }}
                className={`pb-2.5 text-sm font-bold border-b-2 cursor-pointer transition ${
                  emailMode === 'signup'
                    ? 'border-[#b8893a] text-[#101a36] dark:text-white'
                    : 'border-transparent text-[#6f7789] hover:text-[#101a36] dark:hover:text-white'
                }`}
              >
                নতুন অ্যাকাউন্ট
              </button>
            </div>
          )}

          {/* Success Notice */}
          {noticeMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{noticeMsg}</span>
            </div>
          )}

          {/* Clear Actionable Error Message */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs space-y-2">
              <div className="flex items-start gap-2 font-semibold leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {suggestDomainHelp && currentHost && (
                <div className="text-[11px] bg-white/80 dark:bg-black/25 rounded-lg px-2.5 py-1.5 font-mono text-[#101a36] dark:text-slate-200 break-all">
                  বর্তমান ডোমেইন: {currentHost}
                </div>
              )}
              {suggestPopupHelp && (
                <div className="text-[11px] text-red-700/90 dark:text-red-200/90 leading-relaxed">
                  টিপস: Facebook/Messenger অ্যাপের ভেতর থেকে খুললে Google পপআপ কাজ নাও করতে পারে। সরাসরি Chrome বা Safari ব্রাউজারে খুলুন।
                </div>
              )}
            </div>
          )}

          {/* Rokomari-Style Visible Email / Phone Form */}
          {enableEmailAuth && onEmailSubmit && !isAdminGate && (
            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              {emailMode === 'signup' && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1a1f2e] dark:text-slate-200">
                    আপনার পূর্ণ নাম
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#7b8394] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      required
                      type="text"
                      placeholder="যেমন: আবদুর রহমান"
                      value={nameValue}
                      onChange={(e) => onNameChange?.(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#d6d0c2] dark:border-slate-700 bg-[#fbfaf7] dark:bg-[#0c1324] text-sm text-[#101a36] dark:text-white focus:outline-none focus:border-[#b8893a] focus:ring-2 focus:ring-[#b8893a]/20"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#1a1f2e] dark:text-slate-200">
                  ইমেইল বা মোবাইল নাম্বার
                </label>
                <div className="relative">
                  {isPhoneTyped ? (
                    <Phone className="w-4 h-4 text-[#b8893a] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  ) : (
                    <Mail className="w-4 h-4 text-[#7b8394] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  )}
                  <input
                    required
                    type="text"
                    inputMode="email"
                    autoComplete="username"
                    placeholder="01XXXXXXXXX অথবা email@example.com"
                    value={emailValue}
                    onChange={(e) => {
                      setPhoneNotice(false);
                      onEmailChange?.(e.target.value);
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#d6d0c2] dark:border-slate-700 bg-[#fbfaf7] dark:bg-[#0c1324] text-sm text-[#101a36] dark:text-white focus:outline-none focus:border-[#b8893a] focus:ring-2 focus:ring-[#b8893a]/20"
                  />
                </div>
              </div>

              {/* Honest Bengali guidance when user enters a BD phone number */}
              {(isPhoneTyped || phoneNotice) && (
                <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-900 dark:text-amber-200 text-xs leading-relaxed space-y-1">
                  <div className="font-bold">মোবাইল নাম্বার (OTP) লগইন বর্তমানে চালু নেই</div>
                  <p className="text-[11px] opacity-90">
                    SMS ভেরিফিকেশন সেবা যুক্ত না থাকায় সরাসরি নাম্বার দিয়ে OTP লগইন করা যাচ্ছে না। দ্রুত লগইন করতে নিচের <strong>Google</strong> বাটন অথবা আপনার <strong>ইমেইল ও পাসওয়ার্ড</strong> ব্যবহার করুন। লগইনের পর প্রোফাইলে মোবাইল নাম্বার সেভ করে রাখতে পারবেন।
                  </p>
                </div>
              )}

              {!isPhoneTyped && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1a1f2e] dark:text-slate-200">
                    পাসওয়ার্ড
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#7b8394] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        emailMode === 'signup' ? 'new-password' : 'current-password'
                      }
                      placeholder="আপনার পাসওয়ার্ড লিখুন"
                      value={passwordValue}
                      onChange={(e) => onPasswordChange?.(e.target.value)}
                      className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-[#d6d0c2] dark:border-slate-700 bg-[#fbfaf7] dark:bg-[#0c1324] text-sm text-[#101a36] dark:text-white focus:outline-none focus:border-[#b8893a] focus:ring-2 focus:ring-[#b8893a]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="পাসওয়ার্ড দেখুন বা লুকান"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#7b8394] hover:text-[#101a36] dark:hover:text-white cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {!isPhoneTyped && (
                <button
                  type="submit"
                  disabled={anyBusy}
                  className="btn-3d-gold w-full py-3 rounded-xl text-white text-sm font-bold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {busy
                      ? 'যাচাই হচ্ছে...'
                      : emailMode === 'login'
                      ? 'লগইন করুন'
                      : 'অ্যাকাউন্ট তৈরি করুন'}
                  </span>
                </button>
              )}
            </form>
          )}

          {/* Divider */}
          {enableEmailAuth && onEmailSubmit && !isAdminGate && (
            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-[var(--dp-border)]" />
              <span className="px-3 text-xs font-semibold text-[#6f7789]">
                অথবা
              </span>
              <div className="flex-1 border-t border-[var(--dp-border)]" />
            </div>
          )}

          {/* Google Sign-In Button (Primary on Admin, Equal Prominent on Account) */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={anyBusy}
              onClick={() => {
                onClearError?.();
                onGoogleSignIn();
              }}
              className="w-full py-3 px-4 rounded-xl border border-[#d0d5dd] dark:border-slate-600 hover:border-[#b8893a] bg-white dark:bg-[#192440] text-[#101a36] dark:text-white font-bold text-sm inline-flex items-center justify-center gap-3 shadow-sm hover:shadow transition cursor-pointer disabled:opacity-60"
            >
              {googleBusy ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#b8893a]" />
              ) : (
                <GoogleGMark />
              )}
              <span>
                {googleBusy
                  ? 'Google লগইন চালু হচ্ছে...'
                  : isAdminGate
                  ? wrongAccountSignedIn
                    ? `${ADMIN_EMAIL} দিয়ে পুনরায় লগইন`
                    : 'Google দিয়ে অ্যাডমিন লগইন'
                  : 'Google দিয়ে লগইন করুন'}
              </span>
            </button>

            {wrongAccountSignedIn && onGoogleSignOut && (
              <button
                type="button"
                onClick={() => onGoogleSignOut()}
                className="w-full py-2.5 px-4 rounded-xl border border-[var(--dp-border)] text-xs font-semibold text-[#5f6678] dark:text-slate-300 hover:bg-[var(--dp-surface-alt)] cursor-pointer transition"
              >
                বর্তমান অ্যাকাউন্ট থেকে লগআউট করুন
              </button>
            )}
          </div>

          {isAdminGate && (
            <div className="p-3 rounded-xl bg-[#fbf7ee] dark:bg-[#0c1324] border border-[var(--dp-border)] text-[11px] text-[#5f6678] dark:text-slate-300 leading-relaxed space-y-1.5">
              <div>
                অ্যাডমিন প্যানেলে প্রবেশ ও ডাটাবেস সেভ করার জন্য অবশ্যই <strong>{ADMIN_EMAIL}</strong> Google অ্যাকাউন্ট দিয়ে লগইন করতে হবে।
              </div>
              {sbAdminSignedIn && (
                <div className="text-amber-800 dark:text-amber-300 font-semibold">
                  ইমেইল/পাসওয়ার্ড দিয়ে লগইন থাকলে অ্যাডমিন সেভ পারমিশন পাওয়া যায় না — উপরের Google বাটনে ক্লিক করুন।
                </div>
              )}
            </div>
          )}

          {/* Rokomari-style Trust Row */}
          <div className="pt-3 border-t border-[var(--dp-border)]/70 grid grid-cols-3 gap-2 text-[10px] text-[#5f6678] dark:text-slate-400 text-center">
            <div className="flex flex-col items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>নিরাপদ লগইন</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <Truck className="w-4 h-4 text-[#b8893a]" />
              <span>ক্যাশ অন ডেলিভারি</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>ই-বুক আনলক</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
