import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserAccount } from '../types/siraty';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthContextValue {
  user: UserAccount | null;
  loading: boolean;
  isDemoMode: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signInDemo: (asAdmin?: boolean) => void;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  refreshAccount: () => Promise<void>;
  setLocalUserPatch: (patch: Partial<UserAccount>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const DEMO_USER_KEY = 'siraty_demo_user';
export const LOCAL_ACCOUNTS_KEY = 'siraty_accounts_v1';

export function readLocalAccounts(): UserAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  const seeded: UserAccount[] = [
    {
      id: 'local-admin-user',
      email: 'abdelrahman@siraty.app',
      full_name: 'Abdelrahman Mohamed Sayed Hassan',
      role: 'admin',
      plan: 'pro',
      pro_lifetime: true,
      preferred_locale: 'ar',
      ai_parses_used: 12,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(),
    },
    {
      id: 'local-demo-user',
      email: 'demo@siraty.app',
      full_name: 'أحمد حسن',
      role: 'user',
      plan: 'free',
      pro_lifetime: false,
      preferred_locale: 'ar',
      ai_parses_used: 2,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString(),
    },
    {
      id: 'local-user-salma',
      email: 'salma@studio.eg',
      full_name: 'سلمى نبيل',
      role: 'user',
      plan: 'free',
      pro_lifetime: false,
      preferred_locale: 'ar',
      ai_parses_used: 1,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(),
    },
    {
      id: 'local-user-karim',
      email: 'karim@growthlab.io',
      full_name: 'Karim El-Sayed',
      role: 'user',
      plan: 'pro',
      pro_lifetime: false,
      preferred_locale: 'en',
      ai_parses_used: 4,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    },
  ];
  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(seeded));
  return seeded;
}

export function writeLocalAccounts(list: UserAccount[]) {
  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(list));
}

function upsertLocalAccount(account: UserAccount) {
  const list = readLocalAccounts();
  const idx = list.findIndex((a) => a.id === account.id);
  if (idx >= 0) list[idx] = { ...list[idx], ...account };
  else list.unshift(account);
  writeLocalAccounts(list);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSupabaseAccount = async (
    userId: string,
    email: string,
    fallbackName: string,
    authConfirmed = false
  ) => {
    if (!supabase) return;
    if (!authConfirmed) {
      setUser(null);
      return;
    }
    const { data } = await supabase
      .from('accounts')
      .select('id, email, full_name, role, is_verified, email_verified_at, plan, pro_lifetime, pro_expires_at, referred_by_code, preferred_locale, ai_parses_used, created_at')
      .eq('id', userId)
      .maybeSingle();
    if (data?.plan === 'pro' && !data.pro_lifetime && data.pro_expires_at) {
      const expires = new Date(data.pro_expires_at);
      if (!Number.isNaN(expires.getTime()) && expires.getTime() < Date.now()) {
        await supabase
          .from('accounts')
          .update({ plan: 'free', pro_expires_at: null })
          .eq('id', userId);
        data.plan = 'free';
        data.pro_expires_at = null;
      }
    }

    if (data) {
      setUser({
        id: data.id,
        email: data.email || email,
        full_name: data.full_name || fallbackName,
        role: data.role === 'admin' ? 'admin' : 'user',
        is_verified: authConfirmed || Boolean(data.is_verified),
        email_verified_at: data.email_verified_at,
        plan: data.plan === 'pro' ? 'pro' : 'free',
        pro_lifetime: Boolean(data.pro_lifetime),
        pro_expires_at: data.pro_expires_at,
        referred_by_code: data.referred_by_code,
        preferred_locale: data.preferred_locale === 'en' ? 'en' : 'ar',
        ai_parses_used: data.ai_parses_used ?? 0,
        created_at: data.created_at,
      });
    } else {
      setUser({
        id: userId,
        email,
        full_name: fallbackName,
        role: 'user',
        is_verified: authConfirmed,
        plan: 'free',
        pro_lifetime: false,
        preferred_locale: 'ar',
        ai_parses_used: 0,
      });
    }
  };

  useEffect(() => {
    if (supabase && isSupabaseConfigured) {
      supabase.auth.getSession().then(async ({ data }) => {
        const sessionUser = data.session?.user;
        if (sessionUser) {
          await loadSupabaseAccount(
            sessionUser.id,
            sessionUser.email || '',
            (sessionUser.user_metadata?.full_name as string) || sessionUser.email?.split('@')[0] || 'User',
            Boolean(sessionUser.email_confirmed_at)
          );
        }
        setLoading(false);
      });

      const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
        const sessionUser = session?.user;
        if (sessionUser) {
          await loadSupabaseAccount(
            sessionUser.id,
            sessionUser.email || '',
            (sessionUser.user_metadata?.full_name as string) || sessionUser.email?.split('@')[0] || 'User',
            Boolean(sessionUser.email_confirmed_at)
          );
        } else {
          setUser(null);
        }
        setLoading(false);
      });

      return () => {
        listener.subscription.unsubscribe();
      };
    }

    if (!import.meta.env.DEV) {
      setLoading(false);
      return;
    }

    const raw = localStorage.getItem(DEMO_USER_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as UserAccount;
        const latest = readLocalAccounts().find((a) => a.id === parsed.id);
        setUser(latest || parsed);
      } catch {
        localStorage.removeItem(DEMO_USER_KEY);
      }
    }
    setLoading(false);
  }, []);

  const signIn = async (email: string, password: string) => {
    if (supabase && isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        const message = `${error.message} ${error.code || ''}`.toLowerCase();
        if (message.includes('email not confirmed') || message.includes('email_not_confirmed') || message.includes('not confirmed')) {
          return {
            error: typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ar')
              ? 'افتح بريدك الإلكتروني واضغط على رابط تأكيد البريد لإكمال تسجيل الدخول'
              : 'Open your email and confirm your email address to complete sign-in',
          };
        }
        return { error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' };
      }
      if (!data.user?.email_confirmed_at) {
        await supabase.auth.signOut({ scope: 'local' });
        setUser(null);
        return { error: 'EMAIL_NOT_CONFIRMED' };
      }
      return {};
    }

    if (!import.meta.env.DEV) {
      return { error: 'Authentication is not configured for this deployment.' };
    }

    const existing = readLocalAccounts().find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
    const localUser: UserAccount = existing || {
      id: `local-${Date.now()}`,
      email: email.trim(),
      full_name: email.split('@')[0] || 'User',
      role: 'user',
      plan: 'free',
      pro_lifetime: false,
      preferred_locale: 'ar',
      ai_parses_used: 0,
      created_at: new Date().toISOString(),
    };
    upsertLocalAccount(localUser);
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(localUser));
    setUser(localUser);
    return {};
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    if (supabase && isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${window.location.origin}/auth`,
        },
      });
      if (error) return { error: 'تعذر إنشاء الحساب حاليًا. تحقق من بياناتك وحاول مرة أخرى' };
      return { needsConfirmation: !data.session };
    }

    if (!import.meta.env.DEV) {
      return { error: 'Authentication is not configured for this deployment.' };
    }

    const demoUser: UserAccount = {
      id: `local-${Date.now()}`,
      email: email.trim(),
      full_name: fullName || email.split('@')[0] || 'مستخدم سيرتي',
      role: 'user',
      plan: 'free',
      pro_lifetime: false,
      preferred_locale: 'ar',
      ai_parses_used: 0,
      created_at: new Date().toISOString(),
    };
    upsertLocalAccount(demoUser);
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
    setUser(demoUser);
    return {};
  };

  const signInWithGoogle = async () => {
    if (!supabase || !isSupabaseConfigured) {
      return { error: 'Google sign-in is unavailable in offline mode' };
    }
    const redirectTo = `${window.location.origin}/auth`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) {
      const isAr = typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ar');
      return { error: isAr ? 'تعذر تسجيل الدخول باستخدام Google' : 'Could not sign in with Google' };
    }
    return {};
  };

  const signInDemo = (asAdmin = false) => {
    if (!import.meta.env.DEV || isSupabaseConfigured) {
      throw new Error('Demo authentication is only available without Supabase in development.');
    }

    const accounts = readLocalAccounts();
    const picked = asAdmin
      ? accounts.find((a) => a.role === 'admin') || accounts[0]
      : accounts.find((a) => a.id === 'local-demo-user') || accounts[1] || accounts[0];
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(picked));
    setUser(picked);
  };

  const signOut = async () => {
    if (supabase && isSupabaseConfigured) {
      await supabase.auth.signOut({ scope: 'global' });
    }
    localStorage.removeItem(DEMO_USER_KEY);
    setUser(null);
  };

  const resetPassword = async (email: string) => {
    if (supabase && isSupabaseConfigured) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth`,
      });
      if (error) return { error: 'تعذر إرسال رابط إعادة التعيين حاليًا' };
      return {};
    }
    return { error: 'إعادة تعيين كلمة المرور غير متاحة في وضع المعاينة' };
  };

  const refreshAccount = async () => {
    if (!user) return;
    if (supabase && isSupabaseConfigured) {
      const { data } = await supabase.auth.getSession();
      const sessionUser = data.session?.user;
      await loadSupabaseAccount(
        user.id,
        user.email,
        user.full_name,
        Boolean(sessionUser?.email_confirmed_at)
      );
    } else {
      const latest = readLocalAccounts().find((a) => a.id === user.id);
      if (latest) {
        setUser(latest);
        localStorage.setItem(DEMO_USER_KEY, JSON.stringify(latest));
      }
    }
  };

  const setLocalUserPatch = (patch: Partial<UserAccount>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (!isSupabaseConfigured) {
        upsertLocalAccount(next);
        localStorage.setItem(DEMO_USER_KEY, JSON.stringify(next));
      }
      return next;
    });
  };

  return React.createElement(
    AuthContext.Provider,
    {
      value: {
        user,
        loading,
        isDemoMode: import.meta.env.DEV && !isSupabaseConfigured,
        signIn,
        signUp,
        signInWithGoogle,
        signInDemo,
        signOut,
        resetPassword,
        refreshAccount,
        setLocalUserPatch,
      },
    },
    children
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
