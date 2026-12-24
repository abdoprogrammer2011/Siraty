import React, { useState } from 'react';
import { Check, Copy, Database, Terminal, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { isSupabaseConfigured } from '../lib/supabase';

interface SupabaseSetupModalProps {
  open: boolean;
  onClose: () => void;
}

export const SupabaseSetupModal: React.FC<SupabaseSetupModalProps> = ({ open, onClose }) => {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const envSnippet = `VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_SITE_URL=http://localhost:5173`;

  const edgeCmd = `supabase functions deploy parse-cv
supabase secrets set GEMINI_API_KEY=your_gemini_key`;

  const copy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div
      className="modal-viewport-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supabase-setup-title"
      onClick={onClose}
    >
      <div
        className="modal-viewport-panel w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Database className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="supabase-setup-title" className="text-lg font-extrabold text-slate-900">
                {isAr ? 'ربط مشروع Supabase الحقيقي' : 'Connect Your Supabase Project'}
              </h2>
              <p className="text-xs font-medium text-slate-500">
                {isSupabaseConfigured
                  ? isAr
                    ? '✅ المشروع متصل حاليًا بـ Supabase.'
                    : '✅ Currently connected to Supabase.'
                  : isAr
                  ? 'حاليًا بتجرب المنصة في الوضع المحلي. اربط مشروعك في 3 خطوات:'
                  : 'Currently running in local preview mode. Connect in 3 quick steps:'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ol className="space-y-4 text-sm text-slate-700">
          <li className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="font-bold text-slate-900 mb-1">
              {isAr ? '1. شغّل ملف قاعدة البيانات SQL' : '1. Run the SQL Schema'}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isAr
                ? 'افتح Supabase Dashboard → SQL Editor، والصق محتوى الملف supabase/schema.sql وشغّله. ده هيعمل الجداول وRLS وStorage Bucket تلقائيًا.'
                : 'Open Supabase Dashboard → SQL Editor, paste the contents of supabase/schema.sql and run it. It creates all tables, RLS policies, RPC functions, and the Storage bucket.'}
            </p>
          </li>

          <li className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="font-bold text-slate-900">
                {isAr ? '2. أضف المفاتيح في ملف .env' : '2. Add keys to .env'}
              </p>
              <button
                type="button"
                onClick={() => copy(envSnippet, 'env')}
                className="inline-flex items-center gap-1 rounded-md bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copiedId === 'env' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'env' ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
              </button>
            </div>
            <pre dir="ltr" className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-emerald-300 font-mono">
              {envSnippet}
            </pre>
          </li>

          <li className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="font-bold text-slate-900 flex items-center gap-1.5">
                <Terminal className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>{isAr ? '3. انشر دالة الذكاء الاصطناعي (Gemini)' : '3. Deploy AI Edge Function (Gemini)'}</span>
              </p>
              <button
                type="button"
                onClick={() => copy(edgeCmd, 'edge')}
                className="inline-flex items-center gap-1 rounded-md bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copiedId === 'edge' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'edge' ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
              </button>
            </div>
            <pre dir="ltr" className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-sky-300 font-mono">
              {edgeCmd}
            </pre>
          </li>
        </ol>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-lg bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-700"
          >
            {isAr ? 'تمام، فهمت' : 'Got it'}
          </button>
        </div>
      </div>
    </div>
  );
};
