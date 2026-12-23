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
  const { signIn, signUp, signInWithGoogle, signInDemo, resetPassword, isDemoMode } = useAuth();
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
  type VerificationStatus = 'normal' | 'verifying' | 'verification_failed' | 'unverified_blocked';
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>(
    params.get('verification') === 'required' ? 'unverified_blocked' : 'normal'
  );
  const [verificationErrorCode, setVerificationErrorCode] = useState('');
  const [verificationErrorMessage, setVerificationErrorMessage] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const resendConfirmation = async () => {
    if (!supabase || !email.trim() || resendCooldown > 0) return;
    setResendCooldown(60);
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
    if (error) {
      setVerificationErrorCode(error.code || 'resend_failed');
      setVerificationErrorMessage(error.message);
    } else {
      setInfo(isAr ? 'تم إرسال رابط تأكيد جديد.' : 'A new confirmation email was sent.');
    }
  };

  useEffect(() => {
    if (!supabase || callbackHandled) return;
    const authClient = supabase;
    const code = params.get('code');
    const tokenHash = params.get('token_hash');
    const type = params.get('type');
    const hash = typeof window !== 'undefined' ? new URLSearchParams(window.location.hash.replace(/^#/, '')) : null;
    const hashError = hash?.get('error_description');
    if (hashError) {
      setVerificationStatus('verification_failed');
      setVerificationErrorCode(hash?.get('error_code') || 'verification_failed');
      setVerificationErrorMessage(hashError);
      setCallbackHandled(true);
      return;
    }
    if (params.get('error') || params.get('error_code')) {
      setVerificationStatus('verification_failed');
      setVerificationErrorCode(params.get('error_code') || params.get('error') || 'verification_failed');
      setVerificationErrorMessage(params.get('error_description') || params.get('error') || '');
      setCallbackHandled(true);
      void authClient.auth.signOut({ scope: 'local' });
      return;
    }
    if (code || tokenHash || (hash?.get('access_token') && hash?.get('refresh_token'))) {
      setVerificationStatus('verifying');
    }
    const hashAccessToken = hash?.get('access_token');
    const hashRefreshToken = hash?.get('refresh_token');
    if (hashAccessToken && hashRefreshToken) {
      setCallbackHandled(true);
      setSubmitting(true);
      void authClient.auth.setSession({ access_token: hashAccessToken, refresh_token: hashRefreshToken })
        .then(async ({ error }) => {
          if (error) {
            setVerificationStatus('verification_failed');
            setVerificationErrorCode(error.code || 'verification_failed');
            setVerificationErrorMessage(error.message);
            return;
          }
          const refreshed = await authClient.auth.refreshSession();
          if (refreshed.error || !refreshed.data.user?.email_confirmed_at) {
            await authClient.auth.signOut({ scope: 'local' });
            setVerificationStatus(refreshed.error ? 'verification_failed' : 'unverified_blocked');
            if (refreshed.error) {
              setVerificationErrorCode(refreshed.error.code || 'session_refresh_failed');
              setVerificationErrorMessage(refreshed.error.message);
            }
            return;
          }
          setInfo(isAr ? 'تم تأكيد البريد بنجاح.' : 'Email confirmed successfully.');
          setVerificationStatus('normal');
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
            setVerificationStatus('verification_failed');
            setVerificationErrorCode(error.code || 'verification_failed');
            setVerificationErrorMessage(error.message);
            return;
          }
          const refreshed = await authClient.auth.refreshSession();
          if (refreshed.error) {
            setVerificationStatus('verification_failed');
            setVerificationErrorCode(refreshed.error.code || 'session_refresh_failed');
            setVerificationErrorMessage(refreshed.error.message);
            return;
          }
          if (!refreshed.data.user?.email_confirmed_at) {
            await authClient.auth.signOut({ scope: 'local' });
            setVerificationStatus('unverified_blocked');
            return;
          }
          setInfo(isAr ? 'تم تأكيد البريد بنجاح.' : 'Email confirmed successfully.');
          setVerificationStatus('normal');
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
            setVerificationStatus('verification_failed');
            setVerificationErrorCode(error.code || 'verification_failed');
            setVerificationErrorMessage(error.message);
            return;
          }
          const refreshed = await authClient.auth.refreshSession();
          if (refreshed.error || !refreshed.data.user?.email_confirmed_at) {
            await authClient.auth.signOut({ scope: 'local' });
            setVerificationStatus('unverified_blocked');
            return;
          }
          setInfo(isAr ? 'تم تأكيد البريد بنجاح.' : 'Email confirmed successfully.');
          setVerificationStatus('normal');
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

  if (verificationStatus === 'verifying') {
    return (
      <main className="grid min-h-[70vh] place-items-center p-6 text-center">
        <div role="status" className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-emerald-700" />
          <h1 className="mt-4 text-xl font-bold">{isAr ? 'جارٍ تأكيد البريد...' : 'Confirming email...'}</h1>
        </div>
      </main>
    );
  }
  if (verificationStatus === 'verification_failed') {
    return (
      <main className="grid min-h-[70vh] place-items-center p-6">
        <section role="alert" dir={isAr ? 'rtl' : 'ltr'} className="w-full max-w-md rounded-3xl border border-red-200 bg-white p-7 text-center shadow-sm">
          <h1 className="text-xl font-bold text-red-800">{isAr ? 'تعذر تأكيد البريد' : 'Email confirmation failed'}</h1>
          <p dir="ltr" className="mt-3 rounded-lg bg-red-50 p-3 text-xs font-mono text-red-800">{verificationErrorCode}</p>
          {verificationErrorMessage && <p className="mt-2 text-sm text-slate-600">{verificationErrorMessage}</p>}
          <button type="button" onClick={() => void resendConfirmation()} disabled={resendCooldown > 0 || !email.trim()} className="mt-5 min-h-11 w-full rounded-xl bg-emerald-700 text-sm font-bold text-white disabled:opacity-60">
            {resendCooldown > 0 ? `${isAr ? 'إعادة المحاولة خلال' : 'Retry in'} ${resendCooldown}s` : (isAr ? 'إعادة إرسال تأكيد البريد' : 'Resend confirmation email')}
          </button>
          {!email.trim() && <p className="mt-2 text-xs text-slate-500">{isAr ? 'اكتب بريدك في صفحة التسجيل أولًا.' : 'Enter your email on the sign-up page first.'}</p>}
        </section>
      </main>
    );
  }
  if (verificationStatus === 'unverified_blocked') {
    return (
      <main className="grid min-h-[70vh] place-items-center p-6">
        <section dir={isAr ? 'rtl' : 'ltr'} className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">{isAr ? 'البريد غير مؤكد' : 'Email not confirmed'}</h1>
          <p className="mt-2 text-sm text-slate-600">{isAr ? 'افتح بريدك واضغط رابط التأكيد قبل الدخول.' : 'Open your email and confirm it before continuing.'}</p>
          <button type="button" onClick={() => void resendConfirmation()} disabled={resendCooldown > 0 || !email.trim()} className="mt-5 min-h-11 w-full rounded-xl bg-emerald-700 text-sm font-bold text-white disabled:opacity-60">
            {resendCooldown > 0 ? `${isAr ? 'إعادة المحاولة خلال' : 'Retry in'} ${resendCooldown}s` : (isAr ? 'إعادة إرسال تأكيد البريد' : 'Resend confirmation email')}
          </button>
        </section>
      </main>
    );
  }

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

        <button
          type="button"
          disabled={submitting}
          onClick={async () => {
            setError(null);
            setInfo(null);
            setSubmitting(true);
            const result = await signInWithGoogle();
            if (result.error) {
              setError(result.error);
              setSubmitting(false);
            }
          }}
          className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path fill="#4285F4" d="M21.35 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.24a4.48 4.48 0 0 1-1.94 2.94v3h3.14c1.84-1.69 2.91-4.18 2.91-7.77z"/>
            <path fill="#34A853" d="M12 22c2.63 0 4.84-.87 6.44-2.35l-3.14-3c-.87.58-1.98.93-3.3.93-2.54 0-4.69-1.71-5.46-4.01H3.3v3.09A10 10 0 0 0 12 22z"/>
            <path fill="#FBBC05" d="M6.54 13.57A6 6 0 0 1 6.22 12c0-.55.11-1.08.32-1.57V7.34H3.3A10 10 0 0 0 2 12c0 1.61.38 3.14 1.3 4.66l3.24-3.09z"/>
            <path fill="#EA4335" d="M12 6.43c1.43 0 2.71.49 3.72 1.46l2.79-2.79A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.7 5.34l3.24 3.09C7.31 8.14 9.46 6.43 12 6.43z"/>
          </svg>
          <span>{mode === 'signup' ? (isAr ? 'إنشاء حساب بـ Google' : 'Sign up with Google') : (isAr ? 'تسجيل الدخول بـ Google' : 'Sign in with Google')}</span>
        </button>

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
