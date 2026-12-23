import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, ExternalLink, MessageCircle, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';
import { listOwnerLeads, listUserPages, updateOwnerLeadStatus } from '../lib/dataService';
import { LeadRecord, SiratyPage } from '../types/siraty';

type StatusFilter = 'all' | LeadRecord['status'];

const csvCell = (value: string): string => {
  const mustNeutralize =
    /^[\t\r]/.test(value) ||
    /^['=+\-@]/.test(value) ||
    /^\s*[=+\-@]/.test(value);
  const safe = mustNeutralize ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const LeadsPage: React.FC = () => {
  const { user } = useAuth();
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const [pages, setPages] = useState<SiratyPage[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [pageId, setPageId] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const ownerPages = await listUserPages(user.id, locale);
      setPages(ownerPages);
      setLeads(await listOwnerLeads(user.id, ownerPages.map((page) => page.id)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : isAr ? 'تعذر تحميل الرسائل.' : 'Could not load messages.');
    } finally {
      setLoading(false);
    }
  }, [isAr, locale, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => leads.filter((lead) => (status === 'all' || lead.status === status) && (pageId === 'all' || lead.page_id === pageId)),
    [leads, pageId, status]
  );
  const pageNames = useMemo(() => new Map(pages.map((page) => [page.id, page.username])), [pages]);

  const exportCsv = () => {
    const header = isAr
      ? ['الاسم', 'البريد', 'الهاتف', 'الرسالة', 'الحالة', 'الصفحة', 'التاريخ']
      : ['Name', 'Email', 'Phone', 'Message', 'Status', 'Page', 'Created at'];
    const rows = filtered.map((lead) => [
      lead.name,
      lead.email || '',
      lead.phone || '',
      lead.message,
      lead.status,
      pageNames.get(lead.page_id) || '',
      lead.created_at,
    ]);
    const content = `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'siraty-leads.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const updateStatus = async (lead: LeadRecord, next: LeadRecord['status']) => {
    if (!user) return;
    setError(null);
    try {
      await updateOwnerLeadStatus(user.id, lead.id, pages.map((page) => page.id), next);
      setLeads((current) => current.map((item) => item.id === lead.id ? { ...item, status: next } : item));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : isAr ? 'تعذر تحديث الحالة.' : 'Could not update status.');
    }
  };

  const statusLabel = (value: StatusFilter) => ({
    all: isAr ? 'كل الحالات' : 'All statuses',
    new: isAr ? 'جديد' : 'New',
    contacted: isAr ? 'تم التواصل' : 'Contacted',
    archived: isAr ? 'مؤرشف' : 'Archived',
  })[value];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8" dir={isAr ? 'rtl' : 'ltr'}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/dashboard" className="mb-3 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-950">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {isAr ? 'لوحة التحكم' : 'Dashboard'}
          </Link>
          <h1 className="text-2xl font-bold text-slate-950">{isAr ? 'رسائل العملاء' : 'Leads'}</h1>
          <p className="mt-1 text-sm text-slate-600">{isAr ? 'الرسائل الواردة لصفحاتك فقط.' : 'Messages for your pages only.'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void load()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {isAr ? 'تحديث' : 'Refresh'}
          </button>
          <button type="button" onClick={exportCsv} disabled={!filtered.length} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white disabled:opacity-50">
            <Download className="h-4 w-4" aria-hidden="true" />
            {isAr ? 'تصدير CSV' : 'Export CSV'}
          </button>
        </div>
      </header>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">
          {isAr ? 'الحالة' : 'Status'}
          <select value={status} onChange={(event) => setStatus(event.target.value as StatusFilter)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
            {(['all', 'new', 'contacted', 'archived'] as StatusFilter[]).map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">
          {isAr ? 'الصفحة' : 'Page'}
          <select value={pageId} onChange={(event) => setPageId(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
            <option value="all">{isAr ? 'كل صفحاتي' : 'All my pages'}</option>
            {pages.map((page) => <option key={page.id} value={page.id}>{page.username}</option>)}
          </select>
        </label>
      </div>

      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500" role="status">{isAr ? 'جارٍ تحميل الرسائل...' : 'Loading messages...'}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">{isAr ? 'لا توجد رسائل بهذه التصفية حتى الآن.' : 'No messages match these filters yet.'}</div>
      ) : (
        <div className="space-y-3">
          {filtered.map((lead) => {
            const reply = isAr
              ? `أهلًا ${lead.name}، شكرًا لتواصلك. وصلتني رسالتك وسأرد عليك قريبًا.`
              : `Hi ${lead.name}, thanks for reaching out. I received your message and will get back to you soon.`;
            const whatsappHref = lead.phone ? `https://wa.me/${lead.phone.replace(/\D/g, '')}?text=${encodeURIComponent(reply)}` : '';
            return (
              <article key={lead.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-bold text-slate-900">{lead.name}</h2>
                    <p className="mt-1 text-xs text-slate-500">{pageNames.get(lead.page_id)} · {new Date(lead.created_at).toLocaleString(isAr ? 'ar-EG' : 'en-US')}</p>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{lead.message}</p>
                    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      {lead.email && <a className="underline" href={`mailto:${lead.email}`}>{lead.email}</a>}
                      {lead.phone && <a className="underline" dir="ltr" href={`tel:${lead.phone}`}>{lead.phone}</a>}
                    </p>
                  </div>
                  <select aria-label={isAr ? 'حالة الرسالة' : 'Lead status'} value={lead.status} onChange={(event) => void updateStatus(lead, event.target.value as LeadRecord['status'])} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold">
                    {(['new', 'contacted', 'archived'] as const).map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
                  </select>
                </div>
                {whatsappHref && (
                  <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white">
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    {isAr ? 'رد عبر واتساب' : 'Reply on WhatsApp'}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
