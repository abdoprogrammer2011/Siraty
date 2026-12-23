import React, { useState } from 'react';
import QRCode from 'qrcode';
import { Download, Smartphone, X } from 'lucide-react';
import { SiratyPage } from '../types/siraty';
import { buildProfileUrl } from '../lib/supabase';
import { createGoogleWalletSaveLink } from '../lib/googleWallet';
import { downloadPkpass, requestAppleWalletPass } from '../lib/appleWallet';
import { downloadVCard } from '../lib/cardGenerator';

interface WalletPassModalProps {
  open: boolean;
  page: SiratyPage;
  isAr: boolean;
  onClose: () => void;
  onTrackEvent?: (event: 'wallet_google' | 'wallet_apple' | 'qr' | 'vcard', meta?: { provider?: 'google' | 'apple' }) => void;
}

export const WalletPassModal: React.FC<WalletPassModalProps> = ({ open, page, isAr, onClose, onTrackEvent }) => {
  const [provider, setProvider] = useState<'google' | 'apple'>('google');
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [saveQr, setSaveQr] = useState('');
  if (!open) return null;
  const downloadPayload = async () => {
    const url = buildProfileUrl(page.username);
    const qr = await QRCode.toDataURL(url, { width: 600, margin: 1 });
    const payload = {
      format: 'siraty-wallet-preview-v1',
      organization: 'Siraty',
      name: page.display_name,
      headline: page.headline,
      url,
      qrDataUrl: qr,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(blob);
    anchor.download = `siraty-wallet-${page.username}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
  };
  const addToGoogleWallet = async () => {
    setWalletLoading(true);
    setWalletError('');
    try {
      const result = await createGoogleWalletSaveLink(page.id, buildProfileUrl(page.username));
      setSaveQr(await QRCode.toDataURL(result.saveUrl, { width: 360, margin: 2 }));
      onTrackEvent?.('wallet_google', { provider: 'google' });
      const opened = window.open(result.saveUrl, '_blank', 'noopener,noreferrer');
      if (!opened) setWalletError(isAr ? 'المتصفح منع فتح النافذة. استخدم رمز QR أدناه.' : 'The browser blocked the window. Use the QR code below.');
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : (isAr ? 'تعذر تجهيز بطاقة المحفظة.' : 'Could not prepare wallet card.'));
    } finally {
      setWalletLoading(false);
    }
  };
  const addToAppleWallet = async () => {
    setWalletLoading(true);
    setWalletError('');
    try {
      const result = await requestAppleWalletPass(page.id, buildProfileUrl(page.username));
      downloadPkpass(result.pkpassBase64, result.fileName);
      onTrackEvent?.('wallet_apple', { provider: 'apple' });
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : (isAr ? 'بطاقة Apple Wallet غير متاحة حاليًا.' : 'Apple Wallet pass is unavailable.'));
    } finally {
      setWalletLoading(false);
    }
  };
  const showProfileQr = async () => {
    setSaveQr(await QRCode.toDataURL(buildProfileUrl(page.username), { width: 360, margin: 2 }));
    onTrackEvent?.('qr');
  };
  const downloadCard = () => {
    downloadVCard(page);
    onTrackEvent?.('vcard');
  };
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 p-4">
      <section role="dialog" aria-modal="true" dir={isAr ? 'rtl' : 'ltr'} className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-violet-700">Wallet · Pro</p>
            <h2 className="text-xl font-bold">{isAr ? 'كارت المحفظة الرقمية' : 'Digital wallet card'}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-5 rounded-3xl bg-slate-950 p-5 text-white">
          <Smartphone className="h-6 w-6 text-emerald-400" />
          <p className="mt-8 text-lg font-bold">{page.display_name}</p>
          <p className="text-sm text-slate-300">{page.headline}</p>
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-600">
          {isAr
            ? 'جهّز بطاقة محفظتك الرقمية واحتفظ بنسخة بياناتها ورمز QR للوصول السريع.'
            : 'Prepare your digital wallet card and keep its data and QR code for quick access.'}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setProvider('google'); setWalletError(''); setSaveQr(''); }} aria-pressed={provider === 'google'} className={`min-h-12 rounded-xl border text-sm font-bold ${provider === 'google' ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-700'}`}>
            <span className="block">Google Wallet</span><span className="block text-[10px] font-medium">{isAr ? 'فتح بطاقة Google' : 'Open Google pass'}</span>
          </button>
          <button type="button" onClick={() => { setProvider('apple'); setWalletError(''); setSaveQr(''); }} aria-pressed={provider === 'apple'} className={`min-h-12 rounded-xl border text-sm font-bold ${provider === 'apple' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-700'}`}>
            <span className="block">Apple Wallet</span><span className="block text-[10px] font-medium">{isAr ? 'تنزيل بطاقة Apple' : 'Download Apple pass'}</span>
          </button>
        </div>
        <button type="button" onClick={() => void downloadPayload()} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-bold text-white">
          <Download className="h-4 w-4" /> {isAr ? 'تنزيل قالب بيانات المحفظة' : 'Download wallet data template'}
        </button>
        {provider === 'google' ? (
          <button type="button" onClick={() => void addToGoogleWallet()} disabled={walletLoading} className="mt-2 min-h-11 w-full rounded-xl bg-emerald-700 text-sm font-bold text-white disabled:opacity-60">
            {walletLoading ? (isAr ? 'جارٍ التجهيز...' : 'Preparing...') : (isAr ? 'إضافة إلى Google Wallet' : 'Add to Google Wallet')}
          </button>
        ) : (
          <button type="button" onClick={() => void addToAppleWallet()} disabled={walletLoading} className="mt-2 min-h-11 w-full rounded-xl bg-slate-900 text-sm font-bold text-white disabled:opacity-60">
            {walletLoading ? (isAr ? 'جارٍ التجهيز...' : 'Preparing...') : (isAr ? 'تنزيل لـ Apple Wallet' : 'Download for Apple Wallet')}
          </button>
        )}
        <p className="mt-3 text-xs leading-5 text-slate-500">
          {provider === 'google'
            ? (isAr ? 'أضف كارتك الرقمي للوصول السريع.' : 'Add your digital card for quick access.')
            : (isAr ? 'احفظ كارتك الرقمي للوصول السريع.' : 'Save your digital card for quick access.')}
        </p>
        {walletError && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{walletError}</p>}
        {saveQr && (
          <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-center">
            <img src={saveQr} alt="Google Wallet save QR" className="mx-auto h-48 w-48" />
            <p className="text-xs text-slate-500">{isAr ? 'امسح لفتح بطاقة المحفظة' : 'Scan to open wallet card'}</p>
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void showProfileQr()} className="min-h-11 rounded-xl border border-slate-300 text-sm font-bold">{isAr ? 'عرض QR' : 'Show QR'}</button>
          <button type="button" onClick={downloadCard} className="min-h-11 rounded-xl border border-slate-300 text-sm font-bold">{isAr ? 'تنزيل جهة الاتصال' : 'Download vCard'}</button>
        </div>
      </section>
    </div>
  );
};
