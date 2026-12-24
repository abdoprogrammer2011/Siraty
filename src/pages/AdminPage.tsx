import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Gift,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';
import {
  adminCreateReferralCode,
  adminDeleteReferralCode,
  adminListAllAccounts,
  adminListAllPages,
  adminGetReceiptUrl,
  adminListAbuseReports,
  adminListReferralCodes,
  adminListUpgradeRequests,
  adminUpdateAbuseReportStatus,
  adminResolveUpgradeRequest,
  adminTogglePageBan,
  adminUpdateAccount,
} from '../lib/dataService';
import { buildProfileUrl } from '../lib/supabase';
import { AbuseReportRecord, ReferralCode, SiratyPage, UpgradeRequestRecord, UserAccount } from '../types/siraty';

type AdminTab = 'users' | 'pages' | 'referrals' | 'upgrades' | 'reports';

export const AdminPage: React.FC = () => {
  const { user, refreshAccount } = useAuth();
  const { locale } = useI18n();
  const isAr = locale === 'ar';

  const [tab, setTab] = useState<AdminTab>('users');
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [pages, setPages] = useState<SiratyPage[]>([]);
  const [referrals, setReferrals] = useState<ReferralCode[]>([]);
  const [upgrades, setUpgrades] = useState<UpgradeRequestRecord[]>([]);
  const [reports, setReports] = useState<AbuseReportRecord[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [receiptUrls, setReceiptUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Ban modal
  const [banTarget, setBanTarget] = useState<SiratyPage | null>(null);
  const [banReason, setBanReason] = useState('');

  // Referral creator state
  const [refUserId, setRefUserId] = useState('');
  const [refEmail, setRefEmail] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [creatingRef, setCreatingRef] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [accs, pgs, refs, upgs, abuseReports] = await Promise.all([
        adminListAllAccounts(),
        adminListAllPages(),
        adminListReferralCodes(),
        adminListUpgradeRequests(),
        adminListAbuseReports(),
      ]);
      setAccounts(accs);
      setPages(pgs);
      setReferrals(refs);
      setUpgrades(upgs);
      setReports(abuseReports);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : isAr ? 'تعذر تحميل بيانات الإشراف.' : 'Could not load moderation data.');
    } finally {
      setLoading(false);
    }
  }, [isAr]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAll();
    }
  }, [user, loadAll]);

  const accountMap = useMemo(() => {
    const m = new Map<string, UserAccount>();
    accounts.forEach((a) => m.set(a.id, a));
    return m;
  }, [accounts]);

  const pagesPerUser = useMemo(() => {
    const m = new Map<string, number>();
    pages.forEach((p) => m.set(p.user_id, (m.get(p.user_id) || 0) + 1));
    return m;
  }, [pages]);

  const copyText = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1600);
  };

  if (!user || user.role !== 'admin') {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center px-4 py-16 text-center">
        <div className="rounded-3xl border border-red-200 bg-white p-8 shadow-lg">
          <ShieldAlert className="mx-auto mb-3 h-12 w-12 text-red-500" />
          <h1 className="text-xl font-extrabold text-slate-900">
            {isAr ? 'هذه الصفحة مخصصة للأدمن فقط' : 'Admin Access Required'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {isAr
              ? 'حسابك الحالي لا يملك صلاحية الأدمن. تواصل مع مسؤول المنصة.'
              : 'Your account does not have admin access. Contact your platform administrator.'}
          </p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex h-10 items-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white"
          >
            {isAr ? 'العودة للوحة التحكم' : 'Back to Dashboard'}
          </Link>
        </div>
      </main>
    );
  }

  const q = query.trim().toLowerCase();
  const filteredAccounts = accounts.filter(
    (a) =>
      !q ||
      a.email.toLowerCase().includes(q) ||
      a.full_name.toLowerCase().includes(q) ||
      a.id.toLowerCase().includes(q)
  );
  const filteredPages = pages.filter((p) => {
    const owner = accountMap.get(p.user_id);
    return (
      !q ||
      p.username.toLowerCase().includes(q) ||
      p.display_name.toLowerCase().includes(q) ||
      (owner?.email || '').toLowerCase().includes(q)
    );
  });

  const bannedCount = pages.filter((p) => p.is_banned).length;
  const proCount = accounts.filter((a) => a.plan === 'pro').length;
  const pendingUpgrades = upgrades.filter((u) => u.status === 'pending').length;
  const pendingReports = reports.filter((report) => report.status === 'pending' || report.status === 'reviewing').length;

  const createReceiptLink = async (request: UpgradeRequestRecord) => {
    if (!request.receipt_path || !request.receipt_path.startsWith(`${request.user_id}/`)) {
      setLoadError(isAr ? 'مسار الإيصال غير صالح.' : 'The receipt path is invalid.');
      return;
    }
    try {
      setLoadError(null);
      const signedUrl = await adminGetReceiptUrl(request.receipt_path);
      setReceiptUrls((current) => ({ ...current, [request.id]: signedUrl }));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : isAr ? 'تعذر إنشاء رابط الإيصال.' : 'Could not create receipt link.');
    }
  };

  const resolveReport = async (report: AbuseReportRecord, status: AbuseReportRecord['status']) => {
    try {
      setLoadError(null);
      await adminUpdateAbuseReportStatus(report.id, status);
      setReports((current) => current.map((item) => item.id === report.id ? { ...item, status } : item));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : isAr ? 'تعذر تحديث البلاغ.' : 'Could not update report.');
    }
  };

  const handleConfirmBan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!banTarget) return;
    await adminTogglePageBan(banTarget.id, true, banReason);
    setBanTarget(null);
    setBanReason('');
    await loadAll();
  };

  const handleUnban = async (page: SiratyPage) => {
    await adminTogglePageBan(page.id, false);
    await loadAll();
  };

  const handleCreateReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingRef(true);
    try {
      await adminCreateReferralCode({
        adminId: user.id,
        boundUserId: refUserId,
        boundEmail: refEmail,
        notes: refNotes,
      });
      setRefUserId('');
      setRefEmail('');
      setRefNotes('');
      await loadAll();
    } finally {
      setCreatingRef(false);
    }
  };

  const buildReferralLink = (code: string) => {
    const origin = buildProfileUrl('x').replace(/\/x$/, '');
    return `${origin}/redeem?code=${encodeURIComponent(code)}`;
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-6 text-white shadow-xl">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              {isAr ? 'لوحة تحكم الأدمن • Siraty Admin' : 'Siraty Admin Panel'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              {isAr
                ? 'مراقبة الحسابات، حظر الروابط المخالفة، وإصدار روابط Referral Pro مدى الحياة.'
                : 'Manage accounts, ban violating links, and issue single-use lifetime Pro referral links.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 transition-colors"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{isAr ? 'تحديث البيانات' : 'Refresh'}</span>
        </button>
      </div>

      {/* KPI Row */}
      <section className="mb-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: isAr ? 'المستخدمون المسجلون' : 'Registered Users', val: accounts.length, icon: Users, tone: 'bg-sky-100 text-sky-700' },
          { label: isAr ? 'إجمالي الصفحات واللينكات' : 'Total Pages', val: pages.length, icon: Link2, tone: 'bg-emerald-100 text-emerald-700' },
          { label: isAr ? 'حسابات Pro' : 'Pro Accounts', val: proCount, icon: Crown, tone: 'bg-amber-100 text-amber-700' },
          { label: isAr ? 'لينكات محظورة' : 'Banned Links', val: bannedCount, icon: Ban, tone: 'bg-red-100 text-red-700' },
          { label: isAr ? 'طلبات ترقية معلّقة' : 'Pending Upgrades', val: pendingUpgrades, icon: Gift, tone: 'bg-violet-100 text-violet-700' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500">{k.label}</span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${k.tone}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{k.val}</p>
            </div>
          );
        })}
      </section>

      {/* Tabs + Search */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
          {(
            [
              ['users', isAr ? `الحسابات (${accounts.length})` : `Users (${accounts.length})`, Users],
              ['pages', isAr ? `الصفحات واللينكات (${pages.length})` : `Links (${pages.length})`, Link2],
              ['referrals', isAr ? `Referral Pro (${referrals.length})` : `Referrals (${referrals.length})`, KeyRound],
              ['upgrades', isAr ? `الترقيات (${pendingUpgrades})` : `Upgrades (${pendingUpgrades})`, Crown],
              ['reports', isAr ? `البلاغات (${pendingReports})` : `Reports (${pendingReports})`, ShieldAlert],
            ] as Array<[AdminTab, string, React.FC<{ className?: string }>]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition-colors ${
                tab === id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {loadError && (
          <div role="alert" className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <span>{loadError}</span>
            <button type="button" onClick={() => setLoadError(null)} className="font-bold" aria-label={isAr ? 'إغلاق التنبيه' : 'Dismiss error'}>×</button>
          </div>
        )}

        {(tab === 'users' || tab === 'pages') && (
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو الإيميل أو الرابط...' : 'Search name, email, handle...'}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white ps-9 pe-3 text-xs font-medium focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'المستخدم' : 'User'}</th>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">User ID</th>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'الباقة' : 'Plan'}</th>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'الدور' : 'Role'}</th>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'الصفحات' : 'Pages'}</th>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAccounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-extrabold text-slate-900">{acc.full_name}</p>
                    <p dir="ltr" className="text-[11px] font-mono text-slate-500">{acc.email}</p>
                    {acc.referred_by_code && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">
                        <KeyRound className="h-2.5 w-2.5" /> {acc.referred_by_code}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => copyText(acc.id, `uid-${acc.id}`)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] text-slate-700 hover:bg-slate-100"
                      title={acc.id}
                    >
                      <span dir="ltr">{acc.id.slice(0, 12)}...</span>
                      {copiedId === `uid-${acc.id}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    {acc.plan === 'pro' ? (
                      <div className="flex flex-col items-start gap-1">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800">
                          <Crown className="h-3 w-3" />
                          {acc.pro_lifetime
                            ? acc.referred_by_code
                              ? (isAr ? 'Pro مدى الحياة · Referral' : 'Lifetime Pro · Referral')
                              : (isAr ? 'Pro مدى الحياة · مشرف' : 'Lifetime Pro · Admin')
                            : (isAr ? 'اشتراك Pro نشط' : 'Active Pro subscription')}
                        </span>
                        {acc.pro_expires_at && !acc.pro_lifetime && (
                          <span dir="ltr" className="text-[10px] text-slate-500">
                            {new Date(acc.pro_expires_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                        Free
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                        acc.role === 'admin' ? 'bg-slate-900 text-amber-300' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {acc.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-700">{pagesPerUser.get(acc.id) || 0}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const grant = acc.plan !== 'pro';
                          await adminUpdateAccount(acc.id, {
                            plan: grant ? 'pro' : 'free',
                            pro_lifetime: grant,
                            pro_expires_at: null,
                          });
                          await loadAll();
                          if (acc.id === user.id) await refreshAccount();
                        }}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                          acc.plan === 'pro'
                            ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            : 'bg-amber-500 text-white hover:bg-amber-600'
                        }`}
                      >
                        {acc.plan === 'pro' ? (isAr ? 'إلغاء Pro' : 'Revoke Pro') : isAr ? 'منح Pro مدى الحياة' : 'Grant Lifetime Pro'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRefUserId(acc.id);
                          setRefEmail(acc.email);
                          setRefNotes(isAr ? `مخصص لحساب ${acc.full_name}` : `Bound to ${acc.full_name}`);
                          setTab('referrals');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-[11px] font-bold text-violet-800 hover:bg-violet-100"
                      >
                        <KeyRound className="h-3 w-3" />
                        <span>{isAr ? 'إنشاء Referral' : 'New Referral'}</span>
                      </button>

                      {acc.id !== user.id && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminUpdateAccount(acc.id, { role: acc.role === 'admin' ? 'user' : 'admin' });
                            await loadAll();
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                        >
                          {acc.role === 'admin' ? (isAr ? 'إزالة Admin' : 'Remove Admin') : isAr ? 'ترقية Admin' : 'Make Admin'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* PAGES & LINKS TAB (WITH BAN / UNBAN) */}
      {tab === 'pages' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'الصفحة / الرابط' : 'Page / Link'}</th>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'المالك' : 'Owner'}</th>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'المشاهدات / الضغطات' : 'Views / Clicks'}</th>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'الحالة' : 'Status'}</th>
                <th scope="col" className="px-4 py-3 text-start font-extrabold">{isAr ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPages.map((pg) => {
                const owner = accountMap.get(pg.user_id);
                return (
                  <tr key={pg.id} className={`${pg.is_banned ? 'bg-red-50/40' : 'hover:bg-slate-50/70'}`}>
                    <td className="px-4 py-3">
                      <p className="font-extrabold text-slate-900">{pg.display_name}</p>
                      <a
                        href={`/${pg.username}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-emerald-700 hover:underline"
                      >
                        /{pg.username} <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{owner?.full_name || '—'}</p>
                      <p dir="ltr" className="text-[11px] font-mono text-slate-500">{owner?.email || pg.user_id.slice(0, 10)}</p>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-700">
                      {pg.views_count} / {pg.clicks_count}
                    </td>
                    <td className="px-4 py-3">
                      {pg.is_banned ? (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-extrabold text-red-700">
                            <Ban className="h-3 w-3" /> {isAr ? 'محظور (Banned)' : 'Banned'}
                          </span>
                          {pg.ban_reason && (
                            <p className="mt-1 text-[10px] text-red-600 max-w-[180px] truncate">{pg.ban_reason}</p>
                          )}
                        </div>
                      ) : pg.is_published ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          {isAr ? 'نشط' : 'Live'}
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                          {isAr ? 'مسودة' : 'Draft'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {pg.is_banned ? (
                          <button
                            type="button"
                            onClick={() => handleUnban(pg)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{isAr ? 'فك الحظر' : 'Unban'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setBanTarget(pg);
                              setBanReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-700"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            <span>{isAr ? 'حظر الرابط' : 'Ban Link'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ADMIN REFERRAL CODES TAB (Single-Use, Account-Bound, Lifetime Pro) */}
      {tab === 'referrals' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateReferral}
            className="lg:col-span-4 rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-5 shadow-sm space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr ? 'إنشاء رابط Referral Pro مدى الحياة' : 'Generate Lifetime Pro Referral'}
                </h2>
                <p className="text-[11px] text-slate-600">
                  {isAr ? 'يُستخدم مرة واحدة فقط ومربوط بحساب واحد.' : 'Strictly single-use & locked to one account ID.'}
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="ref-uid" className="mb-1 block text-xs font-bold text-slate-700">
                {isAr ? 'ربط بـ User ID محدد (اختياري أو اختر من الحسابات)' : 'Bind to User ID (optional)'}
              </label>
              <input
                id="ref-uid"
                type="text"
                dir="ltr"
                value={refUserId}
                onChange={(e) => setRefUserId(e.target.value)}
                placeholder="uuid..."
                className="h-9 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-mono"
              />
            </div>

            <div>
              <label htmlFor="ref-email" className="mb-1 block text-xs font-bold text-slate-700">
                {isAr ? 'ربط بإيميل محدد (اختياري)' : 'Bind to Email (optional)'}
              </label>
              <input
                id="ref-email"
                type="email"
                dir="ltr"
                value={refEmail}
                onChange={(e) => setRefEmail(e.target.value)}
                placeholder="user@example.com"
                className="h-9 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-mono"
              />
              <p className="mt-1 text-[10px] text-slate-500">
                {isAr
                  ? 'لو سيبته فاضي، الكود هيتقفل أوتوماتيك على ID أول حساب يفعّله ومحدش تاني يقدر يستخدمه أبدًا.'
                  : 'If left blank, it locks permanently to the exact User ID of the first account that redeems it.'}
              </p>
            </div>

            <div>
              <label htmlFor="ref-notes" className="mb-1 block text-xs font-bold text-slate-700">
                {isAr ? 'ملاحظة (مثلاً اسم الشخص)' : 'Notes'}
              </label>
              <input
                id="ref-notes"
                type="text"
                value={refNotes}
                onChange={(e) => setRefNotes(e.target.value)}
                placeholder={isAr ? 'هدية لكريم / شريك...' : 'VIP gift for partner...'}
                className="h-9 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={creatingRef}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 text-xs font-extrabold text-white shadow hover:bg-violet-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>{isAr ? 'توليد رابط Referral فريد' : 'Generate Unique Referral Link'}</span>
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {referrals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                {isAr ? 'لم يتم إنشاء أي روابط Referral بعد.' : 'No referral codes generated yet.'}
              </div>
            ) : (
              referrals.map((ref) => {
                const link = buildReferralLink(ref.code);
                return (
                  <div
                    key={ref.id}
                    className={`rounded-2xl border p-4 shadow-sm ${
                      ref.is_used ? 'border-slate-200 bg-slate-50' : 'border-violet-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span dir="ltr" className="font-mono text-sm font-extrabold text-slate-900">
                            {ref.code}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              ref.is_used ? 'bg-slate-200 text-slate-700' : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {ref.is_used
                              ? isAr ? 'مُستخدم (منتهي الصلاحية)' : 'USED (EXPIRED)'
                              : isAr ? 'جاهز للاستخدام مرة واحدة' : 'SINGLE-USE ACTIVE'}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <Crown className="h-2.5 w-2.5" /> {isAr ? 'Pro مدى الحياة' : 'Lifetime Pro'}
                          </span>
                        </div>

                        {ref.notes && <p className="mt-1 text-xs font-medium text-slate-600">{ref.notes}</p>}

                        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
                          {ref.bound_user_id && (
                            <span dir="ltr" className="font-mono">
                              Bound ID: <strong className="text-slate-700">{ref.bound_user_id}</strong>
                            </span>
                          )}
                          {ref.bound_email && (
                            <span dir="ltr" className="font-mono">
                              Email: <strong className="text-slate-700">{ref.bound_email}</strong>
                            </span>
                          )}
                          {ref.is_used && ref.used_by_user_id && (
                            <span dir="ltr" className="font-mono text-emerald-700">
                              Claimed by: <strong>{ref.used_by_user_id}</strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!ref.is_used && (
                          <button
                            type="button"
                            onClick={() => copyText(link, ref.id)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800"
                          >
                            {copiedId === ref.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>{copiedId === ref.id ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الرابط' : 'Copy Link'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await adminDeleteReferralCode(ref.id);
                            await loadAll();
                          }}
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          aria-label="Delete referral"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {!ref.is_used && (
                      <div dir="ltr" className="mt-3 overflow-x-auto rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] font-mono text-slate-600">
                        {link}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* UPGRADE REQUESTS TAB */}
      {tab === 'upgrades' && (
        <div className="space-y-3">
          {upgrades.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              {isAr ? 'لا توجد طلبات ترقية حاليًا.' : 'No upgrade requests yet.'}
            </div>
          ) : (
            upgrades.map((req) => {
              const reqOwner = accountMap.get(req.user_id);
              return (
                <div key={req.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">
                      {reqOwner?.full_name || req.user_id}{' '}
                      <span className="text-xs font-semibold text-emerald-700">({req.amount_egp} ج.م • {req.plan_cycle})</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {req.payment_method.toUpperCase()} — Ref:{' '}
                      <strong dir="ltr" className="font-mono text-slate-900">{req.reference_number}</strong>
                    </p>
                    {req.receipt_path && (
                      <div className="mt-2">
                        {receiptUrls[req.id] ? (
                          <a
                            href={receiptUrls[req.id]}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            {isAr ? 'فتح الإيصال (رابط مؤقت)' : 'Open receipt (temporary link)'}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void createReceiptLink(req)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            {isAr ? 'إنشاء رابط إيصال مؤقت' : 'Create temporary receipt link'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {req.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminResolveUpgradeRequest(req.id, 'approved', req.user_id, req.plan_cycle);
                            await loadAll();
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isAr ? 'موافقة وتفعيل Pro' : 'Approve'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminResolveUpgradeRequest(req.id, 'rejected', req.user_id, req.plan_cycle);
                            await loadAll();
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>{isAr ? 'رفض' : 'Reject'}</span>
                        </button>
                      </>
                    ) : (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          req.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {req.status}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500" role="status">
              {isAr ? 'جارٍ تحميل البلاغات...' : 'Loading reports...'}
            </div>
          ) : reports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              {isAr ? 'لا توجد بلاغات حاليًا.' : 'No abuse reports yet.'}
            </div>
          ) : reports.map((report) => (
            <article key={report.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900">
                    {report.reason}
                    {report.page_username && (
                      <span className="ms-2 text-xs font-medium text-slate-500" dir="ltr">/{report.page_username}</span>
                    )}
                  </p>
                  {report.details && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{report.details}</p>}
                  <p className="mt-2 text-xs text-slate-500">
                    {report.reporter_email || (isAr ? 'بلاغ بدون بريد' : 'Anonymous report')}
                    {' · '}
                    {new Date(report.created_at).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{report.status}</span>
                  {report.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => void resolveReport(report, 'reviewing')} className="min-h-9 rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800">
                        {isAr ? 'قيد المراجعة' : 'Review'}
                      </button>
                      <button type="button" onClick={() => void resolveReport(report, 'resolved')} className="min-h-9 rounded-lg bg-emerald-700 px-3 text-xs font-bold text-white">
                        {isAr ? 'تمت المعالجة' : 'Resolve'}
                      </button>
                      <button type="button" onClick={() => void resolveReport(report, 'dismissed')} className="min-h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700">
                        {isAr ? 'تجاهل' : 'Dismiss'}
                      </button>
                    </>
                  )}
                  {report.status === 'reviewing' && (
                    <button type="button" onClick={() => void resolveReport(report, 'resolved')} className="min-h-9 rounded-lg bg-emerald-700 px-3 text-xs font-bold text-white">
                      {isAr ? 'تمت المعالجة' : 'Resolve'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* BAN MODAL */}
      {banTarget && (
        <div
          className="modal-viewport-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setBanTarget(null)}
        >
          <form
            onSubmit={handleConfirmBan}
            onClick={(e) => e.stopPropagation()}
            className="modal-viewport-panel w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 text-red-600">
                <Ban className="h-5 w-5" />
                <h2 className="text-base font-extrabold text-slate-900">
                  {isAr ? `حظر الرابط /${banTarget.username}` : `Ban /${banTarget.username}`}
                </h2>
              </div>
              <button type="button" onClick={() => setBanTarget(null)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {isAr
                ? 'سيتم إيقاف الصفحة فورًا ولن يظهر محتواها لأي زائر حتى يتم فك الحظر.'
                : 'This public page will immediately stop showing its content until unbanned.'}
            </p>
            <div>
              <label htmlFor="ban-reason" className="mb-1 block text-xs font-bold text-slate-700">
                {isAr ? 'سبب الحظر' : 'Ban Reason'}
              </label>
              <textarea
                id="ban-reason"
                required
                rows={3}
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder={isAr ? 'مخالفة شروط الاستخدام / روابط احتيالية...' : 'Terms violation / spam links...'}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-red-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="h-10 rounded-xl border border-slate-300 px-4 text-xs font-bold text-slate-700"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="h-10 rounded-xl bg-red-600 px-4 text-xs font-extrabold text-white hover:bg-red-700"
              >
                {isAr ? 'تأكيد الحظر' : 'Confirm Ban'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
