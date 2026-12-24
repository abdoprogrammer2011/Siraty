import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  MessageCircle,
  QrCode,
  Share2,
  X,
} from 'lucide-react';
import { Locale, SiratyPage } from '../types/siraty';
import { useI18n } from '../lib/i18n';
import { buildProfileUrl } from '../lib/supabase';
import {
  ShareCardFormat,
  downloadQrPng,
  downloadQrSvg,
  generateWhatsAppCardDataUrl,
  triggerDownload,
} from '../lib/cardGenerator';
import { recordPageEvent } from '../lib/dataService';

interface ShareCardPanelProps {
  page: SiratyPage;
  locale?: Locale;
  compact?: boolean;
}

export const ShareCardPanel: React.FC<ShareCardPanelProps> = ({ page, locale, compact = false }) => {
  const { locale: appLocale } = useI18n();
  const isAr = (locale ?? appLocale) === 'ar';
  const profileUrl = buildProfileUrl(page.username);

  const [format, setFormat] = useState<ShareCardFormat>('landscape');
  const [cardDataUrl, setCardDataUrl] = useState<string>('');
  const [qrPreview, setQrPreview] = useState<string>('');
  const [cardError, setCardError] = useState(false);
  const [qrError, setQrError] = useState(false);
  const [qrColor, setQrColor] = useState<string>('#0f172a');
  const [generating, setGenerating] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [copiedImg, setCopiedImg] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setQrError(false);
    QRCode.toDataURL(profileUrl, {
      width: 480,
      margin: 2,
      color: { dark: qrColor, light: '#ffffff' },
    }).then((url) => {
      if (active) setQrPreview(url);
    }).catch((error: unknown) => {
      if (active) setQrError(true);
      console.error('Unable to generate profile QR code', error);
    });
    return () => {
      active = false;
    };
  }, [profileUrl, qrColor]);

  useEffect(() => {
    let active = true;
    setGenerating(true);
    setCardError(false);
    generateWhatsAppCardDataUrl(page, format)
      .then((url) => {
        if (active) setCardDataUrl(url);
      })
      .catch((error: unknown) => {
        if (active) setCardError(true);
        console.error('Unable to generate WhatsApp share card', error);
      })
      .finally(() => {
        if (active) setGenerating(false);
      });
    return () => {
      active = false;
    };
  }, [page, format]);

  const copyLink = async () => {
    await navigator.clipboard.writeText(profileUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleDownloadCard = () => {
    if (!cardDataUrl) return;
    triggerDownload(cardDataUrl, `siraty-whatsapp-${format}-${page.username}.png`);
    void recordPageEvent(page.id, 'card_download', format).catch((error: unknown) => {
      console.error('Unable to record share-card download', error);
    });
  };

  const handleCopyCardImage = async () => {
    if (!cardDataUrl) return;
    try {
      const blob = await (await fetch(cardDataUrl)).blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 2000);
    } catch {
      handleDownloadCard();
    }
  };

  const handleShareCardImage = async () => {
    if (!cardDataUrl) return;
    try {
      const response = await fetch(cardDataUrl);
      const blob = await response.blob();
      const file = new File([blob], `siraty-${page.username}.png`, { type: 'image/png' });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({
          title: page.display_name,
          text: isAr ? 'صفحتك على سيرتي' : 'My Siraty profile',
          files: [file],
        });
        void recordPageEvent(page.id, 'card_download', format).catch(() => undefined);
        return;
      }
      handleDownloadCard();
    } catch {
      handleDownloadCard();
    }
  };

  const whatsappShareText = isAr
    ? `شوف صفحتي على سيرتي (روابطي + CV + البورتفوليو):\n${profileUrl}`
    : `Check out my Siraty page (Bio, CV & Portfolio):\n${profileUrl}`;

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(whatsappShareText)}`;

  return (
    <div className="share-card-panel min-w-0 space-y-5">
      {/* Shareable URL */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <label className="block text-xs font-bold text-slate-600 mb-2">
          {isAr ? 'رابط صفحتك المباشر' : 'Your Direct Share Link'}
        </label>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <input
            type="text"
            readOnly
            dir="ltr"
            value={profileUrl}
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-mono text-slate-800"
          />
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            {copiedUrl ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            <span>{copiedUrl ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
          </button>
          <a
            href={`/${page.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            <ExternalLink className="h-4 w-4" />
            <span>{isAr ? 'فتح' : 'Open'}</span>
          </a>
        </div>

        <a
          href={whatsappShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span>{isAr ? 'مشاركة الرابط فورًا على واتساب' : 'Share Link on WhatsApp'}</span>
        </a>
      </div>

      {/* WhatsApp Share Card Generator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <ImageIcon className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>{isAr ? 'صورة واتساب جاهزة للشير' : 'WhatsApp Share Card Image'}</span>
          </h3>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            {(
              [
                ['square', isAr ? 'مربع' : 'Square'],
                ['story', isAr ? 'ستوري' : 'Status'],
                ['landscape', isAr ? 'واتساب 1.91:1' : 'WhatsApp 1.91:1'],
              ] as Array<[ShareCardFormat, string]>
            ).map(([fmt, label]) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`min-h-10 rounded-lg px-2.5 py-2 transition-colors ${
                  format === fmt ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-center rounded-xl bg-slate-100 p-3 min-h-[220px] items-center">
          {generating ? (
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-emerald-600 border-t-transparent" />
          ) : cardDataUrl ? (
            <img
              src={cardDataUrl}
              alt={isAr ? 'معاينة بطاقة المشاركة على واتساب' : 'WhatsApp share card preview'}
              className={`rounded-xl shadow-lg object-contain ${
                format === 'story' ? 'max-h-80' : format === 'landscape' ? 'max-h-56 w-full' : 'max-h-72'
              }`}
            />
          ) : cardError ? (
            <p className="text-sm text-red-700" role="alert">
              {isAr ? 'تعذر إنشاء بطاقة المشاركة' : 'Unable to create the share card'}
            </p>
          ) : null}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleShareCardImage}
            disabled={!cardDataUrl || generating}
            className="col-span-2 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>{isAr ? 'مشاركة الصورة مباشرة' : 'Share image directly'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCard}
            disabled={!cardDataUrl || generating}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{isAr ? 'تحميل الصورة PNG' : 'Download PNG'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyCardImage}
            disabled={!cardDataUrl || generating}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            {copiedImg ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            <span>{copiedImg ? (isAr ? 'اتنسخت!' : 'Copied!') : isAr ? 'نسخ الصورة' : 'Copy Image'}</span>
          </button>
        </div>
      </div>

      {/* Standalone QR Code */}
      <div className={`rounded-2xl border border-slate-200 bg-white p-4 ${compact ? '' : 'flex flex-col sm:flex-row items-center gap-4'}`}>
        <div className="flex flex-col items-center shrink-0">
          {qrPreview && !qrError ? (
            <img
              src={qrPreview}
              alt={`QR code for ${page.username}`}
              className="h-32 w-32 rounded-xl border border-slate-200 p-1 bg-white"
            />
          ) : qrError ? (
            <p className="max-w-32 text-center text-xs text-red-700" role="alert">
              {isAr ? 'تعذر إنشاء رمز QR' : 'Unable to create the QR code'}
            </p>
          ) : null}
        </div>
        <div className="min-w-0 flex-1 space-y-3 mt-3 sm:mt-0 w-full">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <QrCode className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>{isAr ? 'QR Code جاهز للطباعة' : 'Print-Ready QR Code'}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr ? 'حطه على كارت الشغل أو البروشور أو المحل.' : 'Add it to business cards, flyers, or your desk.'}
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">{isAr ? 'اللون:' : 'Color:'}</span>
            {['#0f172a', '#059669', '#0284c7', '#7c3aed', '#e11d48'].map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                onClick={() => setQrColor(c)}
                className={`h-10 w-10 shrink-0 rounded-full border-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                  qrColor === c ? 'border-slate-900 scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                downloadQrPng(page, qrColor);
                void recordPageEvent(page.id, 'qr_download', 'png').catch((error: unknown) => {
                  console.error('Unable to record QR download', error);
                });
              }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>PNG (HD)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                downloadQrSvg(page, qrColor);
                void recordPageEvent(page.id, 'qr_download', 'svg').catch((error: unknown) => {
                  console.error('Unable to record QR download', error);
                });
              }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>SVG (Vector)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ShareCardModalProps {
  page: SiratyPage | null;
  locale?: Locale;
  open: boolean;
  onClose: () => void;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({ page, locale, open, onClose }) => {
  const { locale: appLocale } = useI18n();
  const displayLocale = locale ?? appLocale;
  if (!open || !page) return null;
  return createPortal(
    <div
      className="modal-viewport-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      dir={displayLocale === 'ar' ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="modal-viewport-panel w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            {displayLocale === 'ar' ? `مشاركة صفحة ${page.display_name}` : `Share ${page.display_name}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={displayLocale === 'ar' ? 'إغلاق' : 'Close'}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <ShareCardPanel page={page} locale={displayLocale} />
      </div>
    </div>,
    document.body,
  );
};
