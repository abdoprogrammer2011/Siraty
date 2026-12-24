import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  FileText,
  MousePointerClick,
  Pencil,
  Plus,
  Link2,
  QrCode,
  ShoppingBag,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';
import { PageEventSummary, PageType, SiratyPage, UpgradeRequestRecord } from '../types/siraty';
import {
  createNewPage,
  deletePage,
  duplicatePage,
  get7DayAnalytics,
  listUserPages,
  listOwnerLeads,
  listUserUpgradeRequests,
  submitUpgradeRequest,
  uploadUpgradeReceipt,
} from '../lib/dataService';
import { buildProfileUrl } from '../lib/supabase';
const ShareCardModal = lazy(() => import('../components/ShareCardModal').then((module) => ({ default: module.ShareCardModal })));
const NfcWriterModal = lazy(() => import('../components/NfcWriterModal').then((module) => ({ default: module.NfcWriterModal })));
const PrintStudioModal = lazy(() => import('../components/PrintStudioModal').then((module) => ({ default: module.PrintStudioModal })));
const WalletPassModal = lazy(() => import('../components/WalletPassModal').then((module) => ({ default: module.WalletPassModal })));

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const isAr = locale === 'ar';
  const navigate = useNavigate();

  const [pages, setPages] = useState<SiratyPage[]>([]);
  const [chart, setChart] = useState<PageEventSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<SiratyPage | null>(null);
  const [nfcTarget, setNfcTarget] = useState<SiratyPage | null>(null);
  const [printTarget, setPrintTarget] = useState<SiratyPage | null>(null);
  const [walletTarget, setWalletTarget] = useState<SiratyPage | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [createTypeOpen, setCreateTypeOpen] = useState(false);
  const [creatingPage, setCreatingPage] = useState(false);
  const [createPageError, setCreatePageError] = useState<string | null>(null);

  // Upgrade modal state
  const [planCycle, setPlanCycle] = useState<'monthly' | 'annual'>('annual');
  const [payMethod, setPayMethod] = useState<'instapay' | 'vodafone_cash'>('instapay');
  const [refNumber, setRefNumber] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [upgradeDone, setUpgradeDone] = useState(false);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [submittingUpgrade, setSubmittingUpgrade] = useState(false);
  const [upgradeRequests, setUpgradeRequests] = useState<UpgradeRequestRecord[]>([]);
  const [monthlyLeadsCount, setMonthlyLeadsCount] = useState(0);
  const [maintenanceSaving, setMaintenanceSaving] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await listUserPages(user.id, locale);
      setPages(list);
      const leads = await listOwnerLeads(user.id, list.map((page) => page.id));
      const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
      setMonthlyLeadsCount(leads.filter((lead) => new Date(lead.created_at).getTime() >= monthAgo).length);
      const summary = await get7DayAnalytics(
        list.map((p) => p.id),
        locale
      );
      setChart(summary);
    } finally {
      setLoading(false);
    }
  }, [user, locale]);

  useEffect(() => {
    loadAll();
    if (user) {
      void listUserUpgradeRequests(user.id).then(setUpgradeRequests).catch(() => undefined);
    }
  }, [loadAll]);

  const handleCreate = () => {
    setCreatePageError(null);
    setCreateTypeOpen(true);
  };

  const handleCreatePage = async (pageType: PageType) => {
    if (!user) return;
    setCreatingPage(true);
    setCreatePageError(null);
    try {
      const created = await createNewPage(user.id, locale, pageType);
      setCreateTypeOpen(false);
      navigate(`/builder/${created.id}`);
    } catch (error) {
      setCreatePageError(error instanceof Error ? error.message : isAr ? 'تعذر إنشاء الصفحة.' : 'Could not create the page.');
      setCreatingPage(false);
    }
  };

  const handleDuplicate = async (page: SiratyPage) => {
    if (!user) return;
    await duplicatePage(page, user.id);
    await loadAll();
  };

  const handleDelete = async (page: SiratyPage) => {
    const ok = window.confirm(
      isAr ? `هل أنت متأكد من حذف "${page.display_name}"؟` : `Delete "${page.display_name}"?`
    );
    if (!ok) return;
    await deletePage(page.id);
    await loadAll();
  };

  const handleCopy = async (page: SiratyPage) => {
    await navigator.clipboard.writeText(buildProfileUrl(page.username));
    setCopiedId(page.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleUpgradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !refNumber.trim() || !receiptFile) return;
    setUpgradeError(null);
    setSubmittingUpgrade(true);
    try {
      const receiptPath = await uploadUpgradeReceipt(receiptFile, user.id);
      const idempotencyKey = crypto.randomUUID();
      await submitUpgradeRequest({
        user_id: user.id,
        plan_cycle: planCycle,
        payment_method: payMethod,
        reference_number: refNumber.trim(),
        amount_egp: planCycle === 'monthly' ? 79 : 699,
        receipt_path: receiptPath,
        idempotency_key: idempotencyKey,
      });
      setUpgradeDone(true);
      if (user) setUpgradeRequests(await listUserUpgradeRequests(user.id));
    } catch (error) {
      setUpgradeError(error instanceof Error ? error.message : isAr ? 'تعذر إرسال الطلب.' : 'Could not submit the request.');
    } finally {
      setSubmittingUpgrade(false);
    }
  };

  const totalViews = pages.reduce((acc, p) => acc + (p.views_count || 0), 0);
  const totalClicks = pages.reduce((acc, p) => acc + (p.clicks_count || 0), 0);
  const ctr = totalViews > 0 ? Math.round((totalClicks / totalViews) * 100) : 0;
  const maxBar = Math.max(10, ...chart.map((d) => Math.max(d.views, d.clicks)));

  const proSource = (() => {
    if (user?.plan !== 'pro') return null;
    if (user.pro_lifetime) {
      return user.referred_by_code
        ? { label: isAr ? 'Pro مدى الحياة · كود Referral' : 'Lifetime Pro · Referral', tone: 'bg-violet-50 text-violet-800 border-violet-200' }
        : { label: isAr ? 'Pro مدى الحياة · إدارة المنصة' : 'Lifetime Pro · Platform admin', tone: 'bg-amber-50 text-amber-800 border-amber-200' };
    }
    return {
      label: isAr ? 'اشتراك Pro نشط' : 'Active Pro subscription',
      tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  })();

  return (
    <main className="dashboard-metal dashboard-canvas min-h-[calc(100dvh-4.5rem)] px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="dashboard-content mx-auto min-w-0 max-w-7xl">
      {/* Header */}
      <div className="dashboard-header mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">{t.dashTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {t.dashWelcome}، <strong className="text-slate-900">{user?.full_name}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user && (
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(user.id);
                setCopiedId('my-uid');
                setTimeout(() => setCopiedId(null), 1600);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/70 px-3 text-[11px] font-mono font-medium text-slate-600 transition-colors hover:bg-white"
              title={isAr ? 'انسخ User ID الخاص بك' : 'Copy your User ID'}
            >
              {copiedId === 'my-uid' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span dir="ltr">ID: {user.id.slice(0, 10)}</span>
            </button>
          )}

          <Link
            to="/redeem"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/70 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-white"
          >
            <span>{isAr ? 'تفعيل كود Pro' : 'Redeem Code'}</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setUpgradeDone(false);
              setRefNumber('');
              setUpgradeOpen(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/70 px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-white"
          >
            <Crown className="h-4 w-4 text-emerald-800" aria-hidden="true" />
            <span>
              {proSource
                ? proSource.label
                : t.upgradeProBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCreate}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.newPageBtn}</span>
          </button>
          <Link
            to="/dashboard/leads"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/70 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-white"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>{isAr ? 'رسائل العملاء' : 'Leads'}</span>
          </Link>
          {pages.some((page) => page.page_type === 'store') && (
            <Link
              to="/dashboard/orders"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/70 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-white"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>{isAr ? 'طلبات المتجر' : 'Store orders'}</span>
            </Link>
          )}
        </div>
      </div>

      {upgradeRequests.length > 0 && (
        <section className="dashboard-panel mb-8 rounded-3xl p-5" aria-labelledby="upgrade-status-title">
          <h2 id="upgrade-status-title" className="text-sm font-bold text-slate-900">
            {isAr ? 'حالة طلبات الترقية' : 'Upgrade request status'}
          </h2>
          <div className="mt-3 grid gap-2">
            {upgradeRequests.slice(0, 3).map((request) => (
              <div key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 p-3">
                <div>
                  <p className="text-xs font-semibold text-slate-700">
                    {request.plan_cycle === 'annual' ? (isAr ? 'سنوي' : 'Annual') : (isAr ? 'شهري' : 'Monthly')} · {request.amount_egp} {isAr ? 'ج.م' : 'EGP'}
                  </p>
                  {request.status === 'rejected' && request.notes && (
                    <p className="mt-1 text-xs text-red-700">{request.notes}</p>
                  )}
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  request.status === 'approved'
                    ? 'bg-emerald-100 text-emerald-800'
                    : request.status === 'rejected'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-800'
                }`}>
                  {request.status === 'approved'
                    ? (isAr ? 'تمت الموافقة' : 'Approved')
                    : request.status === 'rejected'
                      ? (isAr ? 'مرفوض' : 'Rejected')
                      : (isAr ? 'قيد المراجعة' : 'Pending')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mb-8 grid gap-3 sm:grid-cols-3" aria-label={isAr ? 'ملخص الشهر' : 'Monthly summary'}>
        <div className="dashboard-panel min-w-0 rounded-3xl p-4">
          <p className="text-xs font-bold text-slate-500">{isAr ? 'الروابط الأعلى نقرًا' : 'Top clicked link'}</p>
          <p className="mt-2 break-words font-bold text-slate-900">{pages.flatMap((page) => page.links).sort((a,b) => (b.clicks || 0) - (a.clicks || 0))[0]?.label || (isAr ? 'لا توجد بيانات بعد' : 'No data yet')}</p>
        </div>
        <div className="dashboard-panel rounded-3xl p-4">
          <p className="text-xs font-bold text-slate-500">{isAr ? 'الـ Leads خلال 30 يومًا' : 'Leads in 30 days'}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{monthlyLeadsCount}</p>
        </div>
        <div className="dashboard-panel rounded-3xl p-4">
          <p className="text-xs font-bold text-slate-500">{isAr ? 'حالة الترقية' : 'Upgrade status'}</p>
          <p className="mt-2 font-bold text-slate-900">{upgradeRequests[0]?.status || (isAr ? 'لا يوجد طلب' : 'No request')}</p>
        </div>
      </section>

      {proSource && (
        <section className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border px-4 py-3 ${proSource.tone}`} aria-label={isAr ? 'حالة اشتراك Pro' : 'Pro subscription status'}>
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5" aria-hidden="true" />
            <div>
              <p className="text-sm font-extrabold">{proSource.label}</p>
              {user?.pro_expires_at && !user.pro_lifetime && (
                <p className="mt-0.5 text-[11px] opacity-80" dir="ltr">
                  {isAr ? 'ينتهي في' : 'Expires'}: {new Date(user.pro_expires_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                </p>
              )}
              {user?.referred_by_code && (
                <p className="mt-0.5 text-[11px] opacity-80" dir="ltr">
                  Referral: {user.referred_by_code}
                </p>
              )}
            </div>
          </div>
          <span className="rounded-full border border-current/20 bg-white/70 px-3 py-1 text-[11px] font-bold">
            {isAr ? 'مفعّل' : 'Active'}
          </span>
        </section>
      )}

      {/* KPI Row */}
      <section className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={isAr ? 'إحصائيات الصفحة' : 'Profile statistics'}>
        {[
          { label: t.totalViews, value: totalViews.toLocaleString(), icon: Eye },
          { label: t.totalClicks, value: totalClicks.toLocaleString(), icon: MousePointerClick },
          { label: t.clickRate, value: `${ctr}%`, icon: BarChart3 },
          { label: t.totalPages, value: String(pages.length), icon: FileText },
        ].map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className={`dashboard-panel rounded-3xl p-5 ${index === 0 ? 'dashboard-feature-stat' : ''}`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-medium ${index === 0 ? 'text-white/75' : 'text-slate-600'}`}>{stat.label}</span>
                <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${
                  index === 0 ? 'border-white/15 bg-white/10 text-white/85' : 'border-slate-200/70 bg-white/70 text-slate-500'
                }`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className={`mt-3 text-3xl font-semibold tabular-nums ${index === 0 ? 'text-white' : 'text-slate-900'}`}>{stat.value}</p>
            </div>
          );
        })}
      </section>

      {/* 7-Day Trend Chart */}
      <section className="dashboard-panel mb-8 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 className="text-base font-extrabold text-slate-900">{t.analyticsTitle}</h2>
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-700" />
              {t.viewsLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
              {t.clicksLabel}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-44 pt-2">
          {chart.map((item) => (
            <div key={item.day} className="flex flex-col items-center h-full justify-end gap-2">
              <div className="flex items-end justify-center gap-1 w-full h-32">
                <div
                  className="w-2.5 rounded-t-md bg-emerald-700 sm:w-4"
                  style={{ height: `${Math.max(6, (item.views / maxBar) * 100)}%` }}
                  title={`${t.viewsLabel}: ${item.views}`}
                />
                <div
                  className="w-2.5 rounded-t-md bg-slate-400 sm:w-4"
                  style={{ height: `${Math.max(4, (item.clicks / maxBar) * 100)}%` }}
                  title={`${t.clicksLabel}: ${item.clicks}`}
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-500 truncate max-w-full">{item.day}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Pages Grid */}
      <section>
        <h2 className="text-lg font-extrabold text-slate-900 mb-4">{t.yourPages}</h2>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2].map((i) => (
              <div key={i} className="glass-surface h-52 rounded-2xl" />
            ))}
          </div>
        ) : pages.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300/80 bg-white/75 p-8 text-center sm:p-12">
            <FileText className="mx-auto h-10 w-10 text-slate-400 mb-3" />
            <p className="text-base font-bold text-slate-800">
              {isAr ? 'لسه معملتش أي صفحة' : "You haven't created any page yet"}
            </p>
            <button
              type="button"
              onClick={handleCreate}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-900"
            >
              <Plus className="h-4 w-4" />
              {t.newPageBtn}
            </button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {pages.map((page) => (
              <article
                key={page.id}
                className="dashboard-panel flex min-w-0 flex-col rounded-3xl p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {page.avatar_url ? (
                      <img
                        src={page.avatar_url}
                        alt={page.display_name}
                        className="h-12 w-12 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-lg font-extrabold text-emerald-700">
                        {page.display_name.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-extrabold text-slate-900">{page.display_name}</h3>
                      <p dir="ltr" className="truncate text-xs font-mono text-emerald-700">
                        /{page.username}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      page.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {page.is_published ? t.published : t.draft}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-4 text-xs font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" /> {page.views_count}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MousePointerClick className="h-3.5 w-3.5" /> {page.clicks_count}
                  </span>
                  <span className="ms-auto rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 uppercase">
                    {page.page_type === 'store'
                      ? (isAr ? 'متجر' : 'Store')
                      : page.mode === 'both' ? 'Bio + CV' : page.mode}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2">
                  <Link
                    to={`/builder/${page.id}`}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-950 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{t.editBtn}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShareTarget(page)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>{t.shareBtn}</span>
                  </button>
                </div>

                <div className="mt-3 grid gap-2 rounded-xl border border-slate-200 p-3">
                  <label className="text-xs font-bold text-slate-700">
                    {isAr ? 'وجهة كارت NFC الديناميكي' : 'Dynamic NFC destination'}
                    <select
                      value={page.nfc_destination || 'bio'}
                      onChange={async (event) => {
                        const { savePage } = await import('../lib/dataService');
                        const saved = await savePage({ ...page, nfc_destination: event.target.value as SiratyPage['nfc_destination'] });
                        setPages((current) => current.map((item) => item.id === saved.id ? saved : item));
                      }}
                      className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                    >
                      <option value="bio">{isAr ? 'البايو' : 'Bio'}</option>
                      <option value="cv">{isAr ? 'السيرة' : 'CV'}</option>
                      <option value="whatsapp">{isAr ? 'واتساب مباشر' : 'Direct WhatsApp'}</option>
                      <option value="office">{isAr ? 'موقع المكتب' : 'Office website'}</option>
                    </select>
                  </label>
                  {page.nfc_destination === 'office' && (
                    <input
                      type="url"
                      defaultValue={page.nfc_destination_url || ''}
                      onBlur={async (event) => {
                        const { savePage } = await import('../lib/dataService');
                        const saved = await savePage({ ...page, nfc_destination_url: event.target.value });
                        setPages((current) => current.map((item) => item.id === saved.id ? saved : item));
                      }}
                      placeholder="https://..."
                      className="h-9 rounded-lg border border-slate-200 px-3 text-xs"
                    />
                  )}
                  <label className="flex items-center justify-between gap-3 text-xs font-bold text-slate-700">
                    {isAr ? 'وضع الصيانة' : 'Maintenance mode'}
                    <input
                      type="checkbox"
                      checked={Boolean(page.maintenance)}
                      onChange={async (event) => {
                        setMaintenanceSaving(true);
                        try {
                          const { savePage } = await import('../lib/dataService');
                          const saved = await savePage({ ...page, maintenance: event.target.checked });
                          setPages((current) => current.map((item) => item.id === saved.id ? saved : item));
                        } finally {
                          setMaintenanceSaving(false);
                        }
                      }}
                      className="h-4 w-4 accent-emerald-700"
                      disabled={maintenanceSaving}
                    />
                  </label>
                  {page.maintenance && (
                    <input
                      type="text"
                      defaultValue={page.maintenance_message || ''}
                      onBlur={async (event) => {
                        const { savePage } = await import('../lib/dataService');
                        const saved = await savePage({ ...page, maintenance_message: event.target.value });
                        setPages((current) => current.map((item) => item.id === saved.id ? saved : item));
                      }}
                      placeholder={isAr ? 'رسالة الصيانة...' : 'Maintenance message...'}
                      className="h-9 rounded-lg border border-slate-200 px-3 text-xs"
                    />
                  )}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const { downloadPageBackup } = await import('../lib/pageExport');
                    downloadPageBackup(page);
                  }}
                  className="mt-2 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isAr ? 'تنزيل نسخة JSON' : 'Download JSON backup'}</span>
                </button>

                {user?.plan === 'pro' ? (
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    <button type="button" onClick={() => setNfcTarget(page)} className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-violet-300 bg-violet-50 text-[11px] font-bold text-violet-800"><Smartphone className="h-3.5 w-3.5" /> NFC</button>
                    <button type="button" onClick={() => setWalletTarget(page)} className="h-10 rounded-xl border border-slate-300 bg-white text-[11px] font-bold text-slate-700">Wallet</button>
                    <button type="button" onClick={() => setPrintTarget(page)} className="h-10 rounded-xl border border-slate-300 bg-white text-[11px] font-bold text-slate-700">{isAr ? 'طباعة' : 'Print'}</button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setUpgradeOpen(true)}
                    className="mt-2 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500"
                  >
                    <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isAr ? 'NFC متاح في Pro' : 'NFC available in Pro'}</span>
                  </button>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopy(page)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      {copiedId === page.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedId === page.id ? t.copied : t.copyLink}</span>
                    </button>
                    <a
                      href={`/${page.username}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDuplicate(page)}
                      className="rounded-lg px-2 py-1 font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      {t.duplicateBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(page)}
                      aria-label={t.deleteBtn}
                      className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {shareTarget && (
        <Suspense fallback={null}>
          <ShareCardModal page={shareTarget} open onClose={() => setShareTarget(null)} />
        </Suspense>
      )}

      {nfcTarget && (
        <Suspense fallback={null}>
          <NfcWriterModal
            open
            page={nfcTarget}
            isAr={isAr}
            onClose={() => setNfcTarget(null)}
            onOpenQr={() => {
              setShareTarget(nfcTarget);
              setNfcTarget(null);
            }}
            onDownloadVCard={async () => {
              const { downloadVCard } = await import('../lib/cardGenerator');
              downloadVCard(nfcTarget);
            }}
            onTrackEvent={(event, meta) => {
              window.dispatchEvent(new CustomEvent('siraty:nfc', { detail: { event, mode: meta.mode } }));
            }}
          />
        </Suspense>
      )}

      {printTarget && (
        <Suspense fallback={null}><PrintStudioModal open page={printTarget} isAr={isAr} onClose={() => setPrintTarget(null)} /></Suspense>
      )}
      {walletTarget && (
        <Suspense fallback={null}>
          <WalletPassModal
            open
            page={walletTarget}
            isAr={isAr}
            onClose={() => setWalletTarget(null)}
            onTrackEvent={(event, meta) => {
              window.dispatchEvent(new CustomEvent('siraty:wallet', { detail: { event, provider: meta?.provider } }));
            }}
          />
        </Suspense>
      )}

      {createTypeOpen && (
        <div
          className="modal-viewport-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !creatingPage) setCreateTypeOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-page-title"
            className="w-full max-w-xl rounded-3xl border border-white/50 bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="create-page-title" className="text-xl font-bold text-slate-950">
                  {isAr ? 'إيه نوع صفحتك الجديدة؟' : 'What kind of page do you need?'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {isAr ? 'اختار النوع، وتقدر تعدّل المحتوى والشكل بعد كده.' : 'Choose a starting point. You can edit its content and design later.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateTypeOpen(false)}
                disabled={creatingPage}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void handleCreatePage('personal')}
                disabled={creatingPage}
                className="group min-h-40 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-start transition-colors hover:border-emerald-500 hover:bg-emerald-50 disabled:opacity-60"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-emerald-800 shadow-sm">
                  <Link2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="mt-3 block font-bold text-slate-950">{isAr ? 'صفحة شخصية' : 'Personal page'}</span>
                <span className="mt-1 block text-xs leading-5 text-slate-600">
                  {isAr ? 'بايو، روابط، بطاقة تواصل وسيرة ذاتية.' : 'Bio, links, contact card, and portfolio.'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleCreatePage('store')}
                disabled={creatingPage}
                className="group min-h-40 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-start transition-colors hover:border-violet-500 hover:bg-violet-50 disabled:opacity-60"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-violet-800 shadow-sm">
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="mt-3 block font-bold text-slate-950">{isAr ? 'متجر إلكتروني' : 'Online store'}</span>
                <span className="mt-1 block text-xs leading-5 text-slate-600">
                  {isAr ? 'اعرض المنتجات والأسعار واستقبل الطلبات وأدِرها من حسابك.' : 'Show products and prices, receive orders, and manage them from your account.'}
                </span>
              </button>
            </div>
            {creatingPage && (
              <p className="mt-4 text-sm text-slate-600" role="status">{isAr ? 'جارٍ تجهيز صفحتك…' : 'Creating your page…'}</p>
            )}
            {createPageError && <p className="mt-4 text-sm text-red-700" role="alert">{createPageError}</p>}
          </section>
        </div>
      )}

      {/* Pro Upgrade Modal (InstaPay / Vodafone Cash ready for Egypt!) */}
      {upgradeOpen && (
        <div
          className="modal-viewport-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setUpgradeOpen(false)}
        >
          <div
            className="modal-viewport-panel glass-flyout flyout-enter w-full max-w-md overflow-y-auto rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-emerald-800" />
                <h2 className="text-lg font-extrabold text-slate-900">
                  {isAr ? 'الترقية إلى سيرتي Pro' : 'Upgrade to Siraty Pro'}
                </h2>
              </div>
              <button type="button" onClick={() => setUpgradeOpen(false)} className="rounded-lg p-1.5 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            {upgradeDone ? (
              <div className="py-6 text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <Check className="h-6 w-6" />
                </div>
                <p className="text-base font-extrabold text-slate-900">
                  {isAr ? 'تم تسجيل طلب الترقية بنجاح' : 'Upgrade request submitted'}
                </p>
                <p className="text-xs text-slate-600">
                  {isAr
                    ? 'تم استلام طلبك وسيتم مراجعته.'
                    : 'Your request has been submitted for review.'}
                </p>
                <button
                  type="button"
                  onClick={() => setUpgradeOpen(false)}
                  className="mt-2 inline-flex h-10 items-center rounded-xl bg-emerald-800 px-5 text-sm font-semibold text-white"
                >
                  {isAr ? 'إغلاق' : 'Close'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleUpgradeSubmit} className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPlanCycle('monthly')}
                    className={`rounded-xl border p-3 text-center font-bold ${
                      planCycle === 'monthly' ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-slate-200'
                    }`}
                  >
                    <span className="block text-xs text-slate-500">{t.monthly}</span>
                    <span className="text-lg">79 ج.م</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanCycle('annual')}
                    className={`rounded-xl border p-3 text-center font-bold ${
                      planCycle === 'annual' ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-slate-200'
                    }`}
                  >
                    <span className="block text-xs text-emerald-600">{t.annual}</span>
                    <span className="text-lg">699 ج.م</span>
                  </button>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    {isAr ? 'طريقة التحويل' : 'Payment Method'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPayMethod('instapay')}
                      className={`h-10 rounded-xl border text-xs font-bold ${
                        payMethod === 'instapay' ? 'border-violet-600 bg-violet-50 text-violet-800' : 'border-slate-200'
                      }`}
                    >
                      InstaPay
                    </button>
                    <button
                      type="button"
                      disabled
                      className="h-10 rounded-xl border border-slate-200 bg-slate-100 text-xs font-bold text-slate-400"
                    >
                      Vodafone Cash · {isAr ? 'قريبًا' : 'Coming soon'}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
                  {payMethod === 'instapay' ? (
                    <div className="space-y-2">
                      <p>
                        {isAr ? 'حوّل المبلغ إلى: ' : 'Send to: '}
                        <strong dir="ltr" className="font-mono text-slate-900">01024389927</strong>
                        <span className="mx-1">أو</span>
                        <strong dir="ltr" className="font-mono text-slate-900">abdelrahman-ellathy@instapay</strong>
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const amount = planCycle === 'monthly' ? 79 : 699;
                          const link = `https://ipn.eg/S/abdelrahman-ellathy/instapay?amount=${amount}`;
                          window.open(link, '_blank', 'noopener,noreferrer');
                        }}
                        className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 text-xs font-bold text-white"
                      >
                        {isAr ? `اضغط لفتح InstaPay ودفع ${planCycle === 'monthly' ? '79 ج.م شهريًا' : '699 ج.م سنويًا'}` : `Open InstaPay to pay ${planCycle === 'monthly' ? 'EGP 79 monthly' : 'EGP 699 annually'}`}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <p>
                      {isAr ? 'حوّل المبلغ إلى رقم: ' : 'Send to number: '}
                      <strong dir="ltr" className="font-mono text-slate-900">0100 000 0000</strong>
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="ref-num" className="mb-1.5 block text-xs font-bold text-slate-700">
                    {isAr ? 'رقم العملية أو حساب المحوّل منه' : 'Transaction Reference / Sender Handle'}
                  </label>
                  <input
                    id="ref-num"
                    type="text"
                    required
                    value={refNumber}
                    onChange={(e) => setRefNumber(e.target.value)}
                    placeholder={isAr ? 'مثال: TRX-98431 أو username@instapay' : 'e.g. TRX-98431'}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="upgrade-receipt" className="mb-1.5 block text-xs font-bold text-slate-700">
                    {isAr ? 'إيصال الدفع (JPG أو PNG أو PDF حتى 5 MB)' : 'Payment receipt (JPG, PNG or PDF up to 5 MB)'}
                  </label>
                  <input
                    id="upgrade-receipt"
                    type="file"
                    accept="image/jpeg,image/png,application/pdf"
                    required
                    onChange={(event) => setReceiptFile(event.target.files?.[0] ?? null)}
                    className="block min-h-11 w-full rounded-xl border border-slate-300 bg-white p-2 text-xs"
                  />
                </div>
                {upgradeError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-700">{upgradeError}</p>}

                <button
                  type="submit"
                  disabled={!receiptFile || !refNumber.trim() || submittingUpgrade}
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-emerald-600 text-sm font-extrabold text-white hover:bg-emerald-700"
                >
                  {submittingUpgrade
                    ? (isAr ? 'جارٍ الإرسال...' : 'Submitting...')
                    : (isAr ? 'تأكيد إرسال طلب الترقية' : 'Submit Upgrade Request')}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
      </div>
    </main>
  );
};
