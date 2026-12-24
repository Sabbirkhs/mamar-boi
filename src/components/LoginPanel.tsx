import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../lib/firebase';

interface LoginPanelProps {
  variant?: 'account' | 'admin' | 'modal';
  currentEmail?: string | null;
  onGoogleSignIn: () => void | Promise<unknown>;
  onGoogleSignOut?: () => void | Promise<unknown>;
  onClose?: () => void;
  // Optional email/password legacy account support (used in AccountAndWriter)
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
  errorMsg?: string;
  noticeMsg?: string;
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
  errorMsg = '',
  noticeMsg = '',
}) => {
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isAdminGate = variant === 'admin';
  const wrongAccountSignedIn = isAdminGate && Boolean(currentEmail);

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-[var(--dp-border)] bg-[var(--dp-surface)] shadow-[0_24px_65px_-28px_rgba(16,26,54,0.38)] grid grid-cols-1 lg:grid-cols-12">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="লগইন উইন্ডো বন্ধ করুন"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full border border-[var(--dp-border)] bg-[var(--dp-surface)]/90 hover:border-[var(--dp-accent)] flex items-center justify-center cursor-pointer transition shadow-sm"
        >
          <X className="w-4 h-4 text-[var(--dp-heading)]" />
        </button>
      )}

      {/* Left Royal Library Sanctuary Visual Panel */}
      <div className="relative lg:col-span-5 min-h-[220px] lg:min-h-[440px] bg-[#0e1730] text-[#fbf7ee] p-7 sm:p-9 flex flex-col justify-between overflow-hidden">
        <img
          src="/hero-library-sanctuary.jpg"
          alt="মামার বই লাইব্রেরি"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0b1329]/95 via-[#101a36]/88 to-[#2a1f10]/78" />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src="/mamar-boi-logo.jpg"
            alt="MAMAR BOI"
            className="w-11 h-11 rounded-full object-cover border-2 border-[#dfb15b] bg-white shadow-lg"
          />
          <div>
            <div className="font-serif-bn font-bold text-xl text-white leading-tight">
              মামার বই
            </div>
            <div className="text-[10px] font-semibold tracking-[0.18em] text-[#f0c775] uppercase">
              MAMAR BOI
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-4 my-6 lg:my-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#f0c775] uppercase">
            {isAdminGate ? <ShieldCheck className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
            <span>{isAdminGate ? 'Admin Access' : 'Digital Reading Sanctuary'}</span>
          </div>
          <h2 className="font-serif-bn text-2xl sm:text-3xl font-bold leading-snug text-white">
            {isAdminGate
              ? 'মামার বই অ্যাডমিন স্টুডিও'
              : 'আপনার বই, ই-বুক ও পাঠের ভুবনে স্বাগতম'}
          </h2>
          <p className="text-xs sm:text-sm text-[#fbf7ee]/92 leading-relaxed">
            {isAdminGate
              ? `অনুমোদিত অ্যাডমিন অ্যাকাউন্ট (${ADMIN_EMAIL}) দিয়ে লগইন করলেই সরাসরি অ্যাডমিন প্যানেল চালু হবে।`
              : 'এক ক্লিকে লগইন করে অর্ডার ট্র্যাক করুন, কেনা ই-বুক ডাউনলোড করুন, প্রিয় বই সেভ করুন এবং নিজের লেখা প্রকাশ করুন।'}
          </p>
        </div>

        <div className="relative z-10 hidden lg:flex flex-col gap-2 text-xs text-[#fbf7ee]/85 border-t border-white/15 pt-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#f0c775] shrink-0" />
            <span>{isAdminGate ? 'বই, জনপ্রিয় ট্যাগ ও নির্বাচিত সংস্করণ নিয়ন্ত্রণ' : 'তাৎক্ষণিক ই-বুক ডাউনলোড ও অনলাইন পাঠ'}</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#f0c775] shrink-0" />
            <span>{isAdminGate ? 'অর্ডার কনফার্ম করলে স্বয়ংক্রিয় ডাউনলোড আনলক' : 'নিরাপদ Google সাইন-ইন ও ক্লাউড সিঙ্ক'}</span>
          </div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#f0c775] shrink-0" />
            <span>{isAdminGate ? 'প্রতিষ্ঠাতা প্রোফাইল ও সম্পূর্ণ লাইব্রেরি ব্যবস্থাপনা' : 'হার্ডকপি অর্ডারে ক্যাশ অন ডেলিভারি সুবিধা'}</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-6 bg-[var(--dp-surface)]">
        <div className="space-y-1.5">
          <h3 className="font-serif-bn text-2xl sm:text-3xl font-bold text-[var(--dp-heading)]">
            {isAdminGate
              ? wrongAccountSignedIn
                ? 'ভিন্ন অ্যাকাউন্টে লগইন করা আছে'
                : 'অ্যাডমিন লগইন'
              : showEmailForm
              ? emailMode === 'login'
                ? 'ইমেইল দিয়ে লগইন'
                : 'নতুন অ্যাকাউন্ট তৈরি করুন'
              : 'অ্যাকাউন্টে প্রবেশ করুন'}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--dp-muted)] leading-relaxed">
            {isAdminGate
              ? wrongAccountSignedIn
                ? `আপনি বর্তমানে ${currentEmail} অ্যাকাউন্টে আছেন। অ্যাডমিন প্যানেল খুলতে ${ADMIN_EMAIL} দিয়ে লগইন করুন।`
                : 'নিরাপদ Google অ্যাকাউন্ট দিয়ে প্রবেশ করুন — সাথে সাথেই অ্যাডমিন প্যানেল খুলে যাবে।'
              : 'সবচেয়ে দ্রুত ও নিরাপদ উপায়ে প্রবেশ করতে Google লগইন ব্যবহার করুন।'}
          </p>
        </div>

        {noticeMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{noticeMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-red-500/12 border border-red-500/30 text-red-600 dark:text-red-300 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Primary Google Sign-In CTA */}
        <div className="space-y-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => onGoogleSignIn()}
            className="w-full py-3.5 px-5 rounded-2xl border-2 border-[var(--dp-border)] hover:border-[var(--dp-accent)] bg-white dark:bg-[#16203a] text-[#101a36] dark:text-white font-bold text-sm inline-flex items-center justify-center gap-3 shadow-sm hover:shadow-md transition cursor-pointer disabled:opacity-60"
          >
            <GoogleGMark />
            <span>
              {isAdminGate
                ? wrongAccountSignedIn
                  ? `${ADMIN_EMAIL} দিয়ে পুনরায় লগইন করুন`
                  : 'Google দিয়ে অ্যাডমিন লগইন'
                : 'Google দিয়ে লগইন করুন'}
            </span>
          </button>

          {wrongAccountSignedIn && onGoogleSignOut && (
            <button
              type="button"
              onClick={() => onGoogleSignOut()}
              className="w-full py-2.5 px-4 rounded-xl border border-[var(--dp-border)] text-xs font-semibold text-[var(--dp-muted)] hover:text-[var(--dp-heading)] hover:bg-[var(--dp-surface-alt)] cursor-pointer transition"
            >
              বর্তমান অ্যাকাউন্ট থেকে লগআউট করুন
            </button>
          )}
        </div>

        {/* Optional Email / Password Form (for legacy MAMAR BOI accounts) */}
        {enableEmailAuth && onEmailSubmit && (
          <div className="space-y-4">
            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-[var(--dp-border)]" />
              <button
                type="button"
                onClick={() => setShowEmailForm((v) => !v)}
                className="px-3 text-xs font-semibold text-[var(--dp-muted)] hover:text-[var(--dp-accent-dark)] cursor-pointer whitespace-nowrap"
              >
                {showEmailForm ? 'ইমেইল ফর্ম লুকান' : 'অথবা ইমেইল ও পাসওয়ার্ড দিয়ে লগইন →'}
              </button>
              <div className="flex-1 border-t border-[var(--dp-border)]" />
            </div>

            {showEmailForm && (
              <form onSubmit={onEmailSubmit} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--dp-surface-alt)] border border-[var(--dp-border)]">
                  <button
                    type="button"
                    onClick={() => onEmailModeChange?.('login')}
                    className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
                      emailMode === 'login'
                        ? 'bg-[var(--dp-navy)] text-[#fbf7ee] shadow-sm'
                        : 'text-[var(--dp-muted)] hover:text-[var(--dp-heading)]'
                    }`}
                  >
                    আগের অ্যাকাউন্ট লগইন
                  </button>
                  <button
                    type="button"
                    onClick={() => onEmailModeChange?.('signup')}
                    className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
                      emailMode === 'signup'
                        ? 'bg-[var(--dp-navy)] text-[#fbf7ee] shadow-sm'
                        : 'text-[var(--dp-muted)] hover:text-[var(--dp-heading)]'
                    }`}
                  >
                    নতুন অ্যাকাউন্ট
                  </button>
                </div>

                {emailMode === 'signup' && (
                  <label className="block relative">
                    <UserIcon className="w-4 h-4 text-[var(--dp-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      required
                      type="text"
                      placeholder="আপনার পূর্ণ নাম"
                      value={nameValue}
                      onChange={(e) => onNameChange?.(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm focus:outline-none focus:border-[var(--dp-accent)]"
                    />
                  </label>
                )}

                <label className="block relative">
                  <Mail className="w-4 h-4 text-[var(--dp-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    required
                    type="email"
                    placeholder="আপনার ইমেইল ঠিকানা"
                    value={emailValue}
                    onChange={(e) => onEmailChange?.(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm focus:outline-none focus:border-[var(--dp-accent)]"
                  />
                </label>

                <label className="block relative">
                  <Lock className="w-4 h-4 text-[var(--dp-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    placeholder="পাসওয়ার্ড"
                    value={passwordValue}
                    onChange={(e) => onPasswordChange?.(e.target.value)}
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm focus:outline-none focus:border-[var(--dp-accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="পাসওয়ার্ড দেখুন বা লুকান"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--dp-muted)] hover:text-[var(--dp-heading)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-3d-gold w-full py-3 rounded-xl text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {busy
                    ? 'অপেক্ষা করুন...'
                    : emailMode === 'login'
                    ? 'ইমেইল দিয়ে প্রবেশ করুন'
                    : 'নতুন অ্যাকাউন্ট তৈরি করুন'}
                </button>
              </form>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-[var(--dp-border)]/70 text-[11px] text-[var(--dp-muted)] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>আপনার তথ্য সম্পূর্ণ নিরাপদ ও সুরক্ষিত থাকে।</span>
        </div>
      </div>
    </div>
  );
};
