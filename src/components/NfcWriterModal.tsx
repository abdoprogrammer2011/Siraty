import React, { useMemo, useState } from 'react';
import { Check, Copy, QrCode, Smartphone, X } from 'lucide-react';
import { useNfcWriter } from '../hooks/useNfcWriter';
import { buildNfcTargetUrl, NfcPageMode, validateNfcUrl } from '../lib/nfc';
import { SiratyPage } from '../types/siraty';

interface NfcWriterModalProps {
  open: boolean;
  page: SiratyPage;
  isAr: boolean;
  onClose: () => void;
  onOpenQr: () => void;
  onDownloadVCard: () => void | Promise<void>;
  onTrackEvent: (event: 'nfc_write_success' | 'nfc_write_error', meta: { mode: NfcPageMode }) => void;
}

export const NfcWriterModal: React.FC<NfcWriterModalProps> = ({
  open,
  page,
  isAr,
  onClose,
  onOpenQr,
  onDownloadVCard,
  onTrackEvent,
}) => {
  const [mode, setMode] = useState<NfcPageMode>('hybrid');
  const [copied, setCopied] = useState(false);
  const writer = useNfcWriter();
  const targetUrl = useMemo(() => {
    try {
      return validateNfcUrl(buildNfcTargetUrl(page.username, mode));
    } catch {
      return '';
    }
  }, [mode, page.username]);
  const dir = isAr ? 'rtl' : 'ltr';

  if (!open) return null;

  const copyLink = async () => {
    if (!targetUrl) return;
    await navigator.clipboard.writeText(targetUrl);
    setCopied(true);
  };

  const startWrite = async () => {
    if (!targetUrl) return;
    const ok = await writer.writeUrl(targetUrl, isAr);
    onTrackEvent(ok ? 'nfc_write_success' : 'nfc_write_error', { mode });
  };

  return (
    <div className="modal-viewport-overlay fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="nfc-title" dir={dir} className="modal-viewport-panel w-full max-w-lg overflow-y-auto rounded-3xl border border-white/50 bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">NFC · Pro</p>
            <h2 id="nfc-title" className="mt-1 text-xl font-bold text-slate-950">{isAr ? 'كتابة بطاقة NFC' : 'Write an NFC card'}</h2>
          </div>
          <button type="button" onClick={onClose} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100" aria-label={isAr ? 'إغلاق' : 'Close'}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-bold text-slate-800">{isAr ? 'اختر الوجهة' : 'Choose destination'}</legend>
          <div className="grid grid-cols-3 gap-2">
            {([
              ['bio', isAr ? 'البايو' : 'Bio'],
              ['cv', isAr ? 'السيرة' : 'CV'],
              ['hybrid', isAr ? 'مركبة' : 'Hybrid'],
            ] as const).map(([value, label]) => (
              <button key={value} type="button" onClick={() => setMode(value)} aria-pressed={mode === value} className={`min-h-11 rounded-xl border text-sm font-bold ${mode === value ? 'border-emerald-700 bg-emerald-800 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="mt-4 block text-xs font-bold text-slate-700">
          {isAr ? 'الرابط الذي سيُكتب' : 'Link to write'}
          <input readOnly value={targetUrl} dir="ltr" className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700" />
        </label>

        {!writer.supported || writer.state === 'unsupported' ? (
          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-bold text-amber-950">{isAr ? 'كتابة NFC غير متاحة في هذا المتصفح' : 'NFC writing is unavailable in this browser'}</p>
            <p className="mt-2 text-xs leading-5 text-amber-900">
              {isAr
                ? 'تعمل الكتابة غالبًا على Android Chrome عبر HTTPS. iPhone يقرأ بطاقة مكتوبة مسبقًا، ويمكن استخدام QR أو تطبيقات خاصة للكتابة.'
                : 'Writing works mainly on Android Chrome over HTTPS. iPhones can read pre-written URL tags and may use QR or NFC writing apps.'}
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <button type="button" onClick={() => void copyLink()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-3 text-xs font-bold text-slate-800">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ الرابط' : 'Copy link')}
              </button>
              <button type="button" onClick={onOpenQr} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-3 text-xs font-bold text-slate-800">
                <QrCode className="h-4 w-4" /> {isAr ? 'فتح QR' : 'Open QR'}
              </button>
              <button type="button" onClick={() => void onDownloadVCard()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-3 text-xs font-bold text-slate-800">
                <Smartphone className="h-4 w-4" /> vCard
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <button type="button" onClick={() => void startWrite()} disabled={['requesting_permission', 'waiting_for_tap', 'writing'].includes(writer.state)} className="min-h-12 w-full rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white disabled:opacity-60">
              {writer.state === 'requesting_permission'
                ? (isAr ? 'طلب الإذن...' : 'Requesting permission...')
                : writer.state === 'waiting_for_tap'
                  ? (isAr ? 'قرّب البطاقة من الهاتف...' : 'Hold the card near the phone...')
                  : writer.state === 'writing'
                    ? (isAr ? 'جارٍ الكتابة...' : 'Writing...')
                    : (isAr ? 'ابدأ الكتابة على البطاقة' : 'Start writing to card')}
            </button>
            {writer.state === 'waiting_for_tap' && (
              <button type="button" onClick={writer.cancel} className="min-h-11 w-full rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700">
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            )}
            {writer.state === 'success' && (
              <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800">
                {isAr ? 'تمت الكتابة بنجاح. جرّب تقريب الهاتف من البطاقة.' : 'Written successfully. Try tapping the card with the phone.'}
              </p>
            )}
            {writer.state === 'error' && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{writer.error}</p>}
          </div>
        )}

        <p className="mt-4 text-[11px] leading-5 text-slate-500">
          {isAr
            ? 'لن يتم قفل البطاقة للقراءة فقط افتراضيًا؛ يمكنك تغيير وجهتها لاحقًا.'
            : 'The card is not locked as read-only by default, so you can change its destination later.'}
        </p>
      </section>
    </div>
  );
};
