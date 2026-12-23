import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Gift, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';
import { Logo } from '../components/Logo';
import { ProfileRenderer } from '../components/ProfileRenderer';
import { SAMPLE_PROFILES } from '../data/sampleProfiles';
import { supabase } from '../lib/supabase';

export const AuthPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { signIn, signUp, signInDemo, resetPassword, isDemoMode } = useAuth();
  const { t, locale } = useI18n();
  const isAr = locale === 'ar';

  const refCode = params.get('ref') || '';
  const authPreview = { ...SAMPLE_PROFILES[isAr ? 0 : 2], locale };

  const [mode, setMode] = useState<'signin' | 'signup'>(
    params.get('mode') === 'signup' ? 'signup' : 'signin'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [callbackHandled, setCallbackHandled] = useState(false);

  useEffect(() => {
    if (!supabase || callbackHandled) return;
    const authClient = supabase;
    const code = params.get('code');
    const tokenHash = params.get('token_hash');
    const type = params.get('type');
    const hash = typeof window !== 'undefined' ? new URLSearchParams(window.location.hash.replace(/^#/, '')) : null;
    const hashError = hash?.get('error_description');
    if (hashError) {
      setError(hashError);
      setCallbackHandled(true);
      return;
    }
    const hashAccessToken = hash?.get('access_token');
    const hashRefreshToken = hash?.get('refresh_token');
    if (hashAccessToken && hashRefreshToken) {
      setCallbackHandled(true);
      setSubmitting(true);
      void authClient.auth.setSession({ access_token: hashAccessToken, refresh_token: hashRefreshToken })
        .then(async ({ error }) => {
          if (error) {
            setError(isAr ? 'تعذر إكمال تأكيد البريد.' : 'Could not complete email confirmation.');
            return;
          }
          await authClient.auth.refreshSession();
          setInfo(isAr ? 'تم تأكيد البريد بنجاح.' : 'Email confirmed successfully.');
          afterAuthRedirect();
        })
        .finally(() => setSubmitting(false));
      return;
    }
    if (code) {
      setCallbackHandled(true);
      setSubmitting(true);
      void authClient.auth.exchangeCodeForSession(code)
        .then(async ({ error }) => {
          if (error) {
            setError(isAr ? 'تعذر تأكيد البريد. حاول فتح رابط التأكيد مرة أخرى.' : 'Could not confirm your email. Please open the confirmation link again.');
            return;
          }
          const refreshed = await authClient.auth.refreshSession();
          if (refreshed.error) {
            setError(isAr ? 'تم التأكيد لكن تعذر تحديث الجلسة. سجّل الدخول مرة أخرى.' : 'Email was confirmed but the session could not be refreshed. Please sign in again.');
            return;
          }
          setInfo(isAr ? 'تم تأكيد البريد بنجاح.' : 'Email confirmed successfully.');
          afterAuthRedirect();
        })
        .finally(() => setSubmitting(false));
      return;
    }
    if (tokenHash) {
      setCallbackHandled(true);
      setSubmitting(true);
      void authClient.auth.verifyOtp({ token_hash: tokenHash, type: type === 'signup' ? 'signup' : 'email' })
        .then(async ({ error }) => {
          if (error) {
            setError(isAr ? 'تعذر تأكيد البريد.' : 'Could not confirm your email.');
            return;
          }
          await authClient.auth.refreshSession();
          setInfo(isAr ? 'تم تأكيد البريد بنجاح.' : 'Email confirmed successfully.');
          afterAuthRedirect();
        })
        .finally(() => setSubmitting(false));
    }
  }, [callbackHandled, isAr, params]);

  const afterAuthRedirect = () => {
    if (refCode) navigate(`/redeem?code=${encodeURIComponent(refCode)}`);
    else navigate('/dashboard');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.includes('@')) {
      setError(isAr ? 'أدخل بريد إلكتروني صحيح يحتوي على @' : 'Please enter a valid email address containing @');
      return;
    }
    if (password.length < 6) {
      setError(isAr ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' : 'Password must be at least 6 characters');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await signUp(email, password, fullName);
        if (res.error) {
          setError(res.error);
        } else if (!isDemoMode && res.needsConfirmation) {
          setInfo(
            isAr
              ? 'افتح بريدك الإلكتروني واضغط على رابط تأكيد البريد، ثم سجّل دخولك.'
              : 'Open your email and confirm your email address, then sign in.'
          );
          setMode('signin');
        } else if (!isDemoMode) {
          afterAuthRedirect();
        } else {
          afterAuthRedirect();
        }
      } else {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
        else afterAuthRedirect();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="hero-surface flex min-h-[calc(100vh-5rem)] items-center justify-center px-4 py-8 sm:px-6">
      <div className="grid w-full max-w-6xl items-stretch gap-5 lg:grid-cols-2">
        <section className="relative hidden min-h-[680px] flex-col justify-between overflow-hidden rounded-[2rem] border border-white/10 p-8 lg:flex xl:p-10">
          <div className="relative z-10">
            <p className="text-sm font-medium text-emerald-200">{t.heroBadge}</p>
            <h2 className="mt-4 max-w-lg text-3xl font-semibold leading-tight text-white xl:text-4xl">
              {t.heroTitle1}{' '}
              <span className="text-emerald-300">{t.heroTitleHighlight}</span>{' '}
              {t.heroTitle2}
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">{t.heroSubtitle}</p>
          </div>

          <div className="relative z-10 mx-auto w-full max-w-[330px] overflow-hidden rounded-[2rem] border-[7px] border-[#19251f] bg-white shadow-[0_32px_80px_rgba(0,0,0,0.5)]">
            <div className="mx-auto my-2 h-3 w-20 rounded-full bg-slate-900" />
            <div className="h-[390px] overflow-y-auto">
              <ProfileRenderer page={authPreview} compact />
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
            <span className="text-sm font-semibold text-slate-200">{isAr ? 'سيرتي' : 'Siraty'}</span>
            <span dir="ltr">siraty.app</span>
          </div>
        </section>

        <div className="glass-surface w-full self-center rounded-3xl p-7 sm:p-8 lg:p-9">
          <div className="mb-6 flex flex-col items-center text-center">
            <Logo className="mb-4" />
            <h1 className="text-2xl font-semibold text-slate-900">
              {mode === 'signin' ? t.authTitleSignIn : t.authTitleSignUp}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">{t.authSubtitle}</p>
          </div>

        {refCode && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-900/10 bg-emerald-50/70 p-3 text-xs font-semibold text-emerald-900">
            <Gift className="h-4 w-4 shrink-0" />
            <span>
              {isAr
                ? `بعد الدخول سيتم تحويلك فورًا لتفعيل الكود ${refCode}`
                : `After login you'll redeem code ${refCode}`}
            </span>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="full-name" className="mb-1.5 block text-xs font-bold text-slate-700">
                {t.fullNameLabel}
              </label>
              <input
                id="full-name"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={isAr ? 'مثال: أحمد حسن' : 'e.g. Ahmed Hassan'}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-bold text-slate-700">
              {t.emailLabel}
            </label>
            <input
              id="email"
              type="email"
              required
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-bold text-slate-700">
              {t.passwordLabel}
            </label>
            <input
              id="password"
              type="password"
              required
              dir="ltr"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          {mode === 'signin' && (
            <button
              type="button"
              onClick={async () => {
                setError(null);
                setInfo(null);
                if (!email.includes('@')) {
                  setError(isAr ? 'أدخل بريدك الإلكتروني أولًا' : 'Enter your email address first');
                  return;
                }
                const result = await resetPassword(email);
                if (result.error) setError(result.error);
                else setInfo(isAr ? 'إذا كان الحساب موجودًا، فسيصلك رابط إعادة تعيين كلمة المرور' : 'If this account exists, a password reset link will be sent');
              }}
              className="mt-2 block text-xs font-bold text-slate-600 hover:text-emerald-700"
            >
              {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
            </button>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{mode === 'signin' ? t.signInBtn : t.signUpBtn}</span>
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200/80" />
          <span className="text-xs font-semibold text-slate-400">{isAr ? 'أو' : 'OR'}</span>
          <div className="h-px flex-1 bg-slate-200/80" />
        </div>

        <div className="space-y-2.5">
          {isDemoMode && (
            <button
              type="button"
              onClick={() => {
                signInDemo(false);
                afterAuthRedirect();
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs sm:text-sm font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>{t.demoInstantBtn}</span>
            </button>
          )}

          {isDemoMode && (
            <button
              type="button"
              onClick={() => {
                signInDemo(true);
                navigate('/admin');
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-xs font-semibold text-white transition-colors hover:bg-slate-800 sm:text-sm"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{isAr ? 'دخول تجريبي كـ Admin (لوحة التحكم الكاملة)' : 'Demo Admin Access'}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
            setError(null);
          }}
          className="mt-5 block w-full text-center text-xs font-bold text-slate-600 hover:text-emerald-700"
        >
          {mode === 'signin' ? t.switchToSignUp : t.switchToSignIn}
        </button>
        </div>
      </div>
    </main>
  );
};
