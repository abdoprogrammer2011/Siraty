import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Crown, Gift, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';
import { redeemReferralCode } from '../lib/dataService';

export const RedeemPage: React.FC = () => {
  const [params] = useSearchParams();
  const { user, refreshAccount } = useAuth();
  const { locale } = useI18n();
  const isAr = locale === 'ar';

  const [code, setCode] = useState(params.get('code') || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successCode, setSuccessCode] = useState<string | null>(null);

  const errorMessage = (codeErr?: string) => {
    switch (codeErr) {
      case 'AUTH_REQUIRED':
        return isAr ? 'سجّل دخول بحسابك الأول لتفعيل الكود.' : 'Please sign in first to redeem this code.';
      case 'CODE_NOT_FOUND':
        return isAr ? 'كود الـ Referral غير صحيح أو غير موجود.' : 'Referral code not found.';
      case 'CODE_ALREADY_USED':
        return isAr
          ? 'هذا الكود تم استخدامه من قبل ولا يمكن استخدامه مرة أخرى.'
          : 'This referral code has already been redeemed and cannot be reused.';
      case 'CODE_BOUND_TO_OTHER_ACCOUNT':
        return isAr
          ? 'هذا الكود مربوط بـ User ID لحساب آخر ولا يمكن تفعيله على حسابك.'
          : 'This referral code is strictly locked to a different account ID.';
      default:
        return codeErr || (isAr ? 'تعذر تفعيل الكود.' : 'Could not redeem code.');
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessCode(null);
    setSubmitting(true);
    try {
      const res = await redeemReferralCode(code, user);
      if (!res.ok) {
        setError(errorMessage(res.error));
      } else {
        await refreshAccount();
        setSuccessCode(res.code || code.toUpperCase());
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="hero-surface flex min-h-[calc(100vh-12rem)] items-center justify-center px-4 py-14">
      <div className="w-full max-w-md rounded-3xl border border-violet-200 bg-white p-7 sm:p-8 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-500/25">
            <Gift className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isAr ? 'تفعيل كود Pro مدى الحياة' : 'Redeem Lifetime Pro Code'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {isAr
              ? 'أدخل رابط أو كود الـ Referral الصادر من الأدمن. كل كود مربوط بحساب واحد ويُستخدم مرة واحدة فقط.'
              : 'Enter your single-use admin referral code. It locks permanently to your account ID upon redemption.'}
          </p>
        </div>

        {successCode ? (
          <div className="space-y-4 text-center">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
              <p className="text-base font-extrabold text-emerald-900">
                {isAr ? 'مبروك! تم تفعيل سيرتي Pro مدى الحياة 🎉' : 'Congrats! Lifetime Pro Activated 🎉'}
              </p>
              <p dir="ltr" className="mt-1 font-mono text-xs font-bold text-emerald-700">
                {successCode}
              </p>
            </div>
            <Link
              to="/dashboard"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-extrabold text-white hover:bg-emerald-700"
            >
              <Crown className="h-4 w-4" />
              <span>{isAr ? 'الانتقال إلى لوحة التحكم' : 'Go to Dashboard'}</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleRedeem} className="space-y-4">
            {!user && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900 space-y-2">
                <p>{isAr ? 'سجّل دخول أو أنشئ حسابك أولًا لربط الكود بـ ID حسابك:' : 'Sign in or create an account first to bind the code to your ID:'}</p>
                <Link
                  to={`/auth?mode=signup&ref=${encodeURIComponent(code)}`}
                  className="inline-flex h-8 items-center rounded-lg bg-slate-900 px-3 text-xs font-bold text-white"
                >
                  {isAr ? 'تسجيل الدخول / إنشاء حساب' : 'Sign In / Sign Up'}
                </Link>
              </div>
            )}

            {user && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <p className="font-bold text-slate-800">{user.full_name}</p>
                <p dir="ltr" className="font-mono text-[11px] text-slate-500">ID: {user.id}</p>
              </div>
            )}

            <div>
              <label htmlFor="redeem-code" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <KeyRound className="h-3.5 w-3.5 text-violet-600" />
                <span>{isAr ? 'كود الـ Referral' : 'Referral Code'}</span>
              </label>
              <input
                id="redeem-code"
                type="text"
                dir="ltr"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="SIRATY-PRO-XXXX-XXXX"
                className="h-12 w-full rounded-xl border border-slate-300 px-4 text-center font-mono text-sm font-extrabold uppercase tracking-wider text-slate-900 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200"
              />
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !user}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-sm font-extrabold text-white shadow-md hover:from-violet-700 hover:to-fuchsia-700 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
              <span>{isAr ? 'تفعيل صلاحيات Pro مدى الحياة' : 'Activate Lifetime Pro'}</span>
            </button>
          </form>
        )}
      </div>
    </main>
  );
};
