import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Download, Image as ImageIcon, Smartphone, X } from 'lucide-react';
import { SiratyPage } from '../types/siraty';
import { buildProfileUrl } from '../lib/supabase';
import { createGoogleWalletSaveLink } from '../lib/googleWallet';
import { downloadVCard } from '../lib/cardGenerator';
import {
  getWalletPassSettings,
  markWalletPassSynced,
  saveWalletPassSettings,
  syncWalletPassForPage,
} from '../lib/dataService';
import type { WalletPassSettings } from '../lib/dataService';

const WALLET_COLOR_PRESETS = ['#020617', '#0F766E', '#6D28D9', '#B45309'];

const publicHttpsUrl = (value: string) => {
  try {
    return new URL(value).protocol === 'https:' ? value : '';
  } catch {
    return '';
  }
};

const previewTextColor = (hex: string) => {
  const linearChannel = (start: number) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * linearChannel(1) + 0.7152 * linearChannel(3) + 0.0722 * linearChannel(5);
  return luminance > 0.179 ? '#111827' : '#FFFFFF';
};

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
  const [walletNotice, setWalletNotice] = useState('');
  const [walletSyncing, setWalletSyncing] = useState(false);
  const [saveQr, setSaveQr] = useState('');
  const [walletSettings, setWalletSettings] = useState<WalletPassSettings>(() => getWalletPassSettings(page.id));
  const [hexDraft, setHexDraft] = useState(walletSettings.walletBgColor);
  const [previewAvatarFailed, setPreviewAvatarFailed] = useState(false);
  const walletSyncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const savedSettings = getWalletPassSettings(page.id);
    setWalletSettings(savedSettings);
    setHexDraft(savedSettings.walletBgColor);
  }, [page.id]);

  useEffect(() => setPreviewAvatarFailed(false), [page.avatar_url]);

  useEffect(() => () => {
    if (walletSyncTimer.current) clearTimeout(walletSyncTimer.current);
  }, []);

  const updateWalletSettings = (next: WalletPassSettings) => {
    if (
      next.walletBgColor === walletSettings.walletBgColor &&
      next.walletShowAvatar === walletSettings.walletShowAvatar &&
      next.walletShowHeroImage === walletSettings.walletShowHeroImage
    ) return;
    try {
      saveWalletPassSettings(page.id, next);
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : (isAr ? 'تعذر حفظ إعدادات البطاقة.' : 'Could not save card settings.'));
      return;
    }
    setWalletSettings(next);
    setWalletError('');
    setWalletNotice('');
    if (walletSyncTimer.current) clearTimeout(walletSyncTimer.current);
    if (!page.is_published || page.is_banned || page.noindex || page.maintenance) return;
    walletSyncTimer.current = setTimeout(() => {
      setWalletSyncing(true);
      void syncWalletPassForPage(page, next)
        .then((result) => {
          if (result?.avatarFallback || result?.logoFallback) {
            setWalletNotice(isAr
              ? 'تعذر استخدام إحدى صور البطاقة؛ تم تحديثها بالشعار الافتراضي.'
              : result.message || 'Google Wallet rejected a card image; the pass was updated with a fallback.');
          }
        })
        .catch((error) => {
          setWalletError(error instanceof Error ? error.message : (isAr ? 'تعذر تحديث البطاقة.' : 'Could not update the card.'));
        })
        .finally(() => setWalletSyncing(false));
    }, 500);
  };

  const closeModal = () => {
    if (walletSyncTimer.current) clearTimeout(walletSyncTimer.current);
    walletSyncTimer.current = null;
    onClose();
  };

  const avatarPreviewUrl = publicHttpsUrl(page.avatar_url);
  const customHexIsValid = /^#[0-9A-Fa-f]{6}$/.test(hexDraft);
  const previewColor = previewTextColor(walletSettings.walletBgColor);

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
    if (walletSyncTimer.current) clearTimeout(walletSyncTimer.current);
    walletSyncTimer.current = null;
    setWalletLoading(true);
    setWalletError('');
    setWalletNotice('');
    try {
      const result = await createGoogleWalletSaveLink(page.id, walletSettings);
      markWalletPassSynced(page, walletSettings);
      setSaveQr(await QRCode.toDataURL(buildProfileUrl(page.username), { width: 360, margin: 2 }));
      if (result.avatarFallback || result.logoFallback) {
        setWalletNotice(isAr
          ? 'تعذر استخدام إحدى صور البطاقة؛ تم حفظها بالشعار الافتراضي.'
          : result.message || 'Google Wallet rejected a card image; the pass was saved with a fallback.');
      }
      onTrackEvent?.('wallet_google', { provider: 'google' });
      const opened = window.open(result.saveUrl, '_blank', 'noopener,noreferrer');
      if (!opened) setWalletError(isAr ? 'المتصفح منع فتح النافذة. استخدم رمز QR أدناه.' : 'The browser blocked the window. Use the QR code below.');
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : (isAr ? 'تعذر تجهيز بطاقة المحفظة.' : 'Could not prepare wallet card.'));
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
  return createPortal(
    <div className="modal-viewport-overlay fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70">
      <section role="dialog" aria-modal="true" dir={isAr ? 'rtl' : 'ltr'} className="modal-viewport-panel w-full max-w-lg overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-violet-700">Wallet · Pro</p>
            <h2 className="text-xl font-bold">{isAr ? 'كارت المحفظة الرقمية' : 'Digital wallet card'}</h2>
          </div>
          <button type="button" onClick={closeModal} aria-label={isAr ? 'إغلاق' : 'Close'} className="rounded-full p-2 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-5 min-w-0 overflow-hidden rounded-3xl p-5" style={{ backgroundColor: walletSettings.walletBgColor, color: previewColor }}>
          <div className="flex min-w-0 flex-1 flex-col items-start">
            <div className="flex w-full min-w-0 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <Smartphone className="h-5 w-5 shrink-0 opacity-80" aria-hidden="true" />
                <span className="truncate text-sm font-semibold">Siraty Card</span>
              </div>
              {walletSettings.walletShowAvatar && avatarPreviewUrl && !previewAvatarFailed ? (
                <img
                  src={avatarPreviewUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewAvatarFailed(true)}
                  className="h-12 w-12 shrink-0 rounded-full border border-white/40 object-cover"
                />
              ) : (
                <img src="/siraty-wallet-logo.svg" alt="" className="h-12 w-12 shrink-0 rounded-full" />
              )}
            </div>
            {walletSettings.walletShowHeroImage && walletSettings.walletShowAvatar && avatarPreviewUrl && !previewAvatarFailed && (
              <img
                src={avatarPreviewUrl}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setPreviewAvatarFailed(true)}
                className="mt-4 h-10 w-full rounded-xl object-cover"
              />
            )}
            <p className="mt-5 max-w-full break-words text-lg font-bold">{page.display_name}</p>
            <p className="max-w-full break-words text-sm opacity-75">{page.headline}</p>
          </div>
        </div>
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold text-slate-800">{isAr ? 'لون خلفية البطاقة' : 'Card background color'}</legend>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {WALLET_COLOR_PRESETS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`${isAr ? 'لون جاهز' : 'Preset color'} ${color}`}
                aria-pressed={walletSettings.walletBgColor === color}
                onClick={() => {
                  setHexDraft(color);
                  updateWalletSettings({ ...walletSettings, walletBgColor: color });
                }}
                className={`min-h-11 rounded-xl border px-2 text-xs font-medium text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${walletSettings.walletBgColor === color ? 'border-slate-900' : 'border-slate-200'}`}
              >
                <span className="me-1 inline-block h-4 w-4 rounded-full border border-black/10 align-middle" style={{ backgroundColor: color }} />
                {color}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <label htmlFor="wallet-custom-color" className="sr-only">{isAr ? 'اختيار لون مخصص' : 'Choose custom color'}</label>
            <input
              id="wallet-custom-color"
              type="color"
              value={walletSettings.walletBgColor}
              aria-label={isAr ? 'اختيار لون مخصص' : 'Choose custom color'}
              onChange={(event) => {
                const color = event.target.value.toUpperCase();
                setHexDraft(color);
                updateWalletSettings({ ...walletSettings, walletBgColor: color });
              }}
              className="h-11 w-14 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
            />
            <label htmlFor="wallet-custom-hex" className="text-sm text-slate-700">{isAr ? 'رمز اللون' : 'Hex color'}</label>
            <input
              id="wallet-custom-hex"
              type="text"
              dir="ltr"
              inputMode="text"
              maxLength={7}
              value={hexDraft}
              aria-invalid={!customHexIsValid}
              onChange={(event) => {
                const value = event.target.value;
                setHexDraft(value);
                if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
                  updateWalletSettings({ ...walletSettings, walletBgColor: value.toUpperCase() });
                }
              }}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-sm text-slate-900"
            />
          </div>
          {!customHexIsValid && <p className="mt-1 text-xs text-red-700">{isAr ? 'أدخل اللون بصيغة #RRGGBB' : 'Use the #RRGGBB format'}</p>}
        </fieldset>
        <div className="mt-3 space-y-1">
          <label htmlFor="wallet-show-avatar" className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-slate-800">
            <input
              id="wallet-show-avatar"
              type="checkbox"
              checked={walletSettings.walletShowAvatar}
              onChange={(event) => updateWalletSettings({
                ...walletSettings,
                walletShowAvatar: event.target.checked,
                walletShowHeroImage: event.target.checked && walletSettings.walletShowHeroImage,
              })}
              className="h-5 w-5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
            />
            {isAr ? 'إظهار الصورة في الشعار الدائري أعلى البطاقة' : 'Show avatar in the top circular badge'}
          </label>
          <label htmlFor="wallet-show-hero" className={`flex min-h-11 items-center gap-3 text-sm ${avatarPreviewUrl && walletSettings.walletShowAvatar ? 'cursor-pointer text-slate-800' : 'cursor-not-allowed text-slate-400'}`}>
            <input
              id="wallet-show-hero"
              type="checkbox"
              checked={walletSettings.walletShowHeroImage}
              disabled={!avatarPreviewUrl || !walletSettings.walletShowAvatar}
              onChange={(event) => updateWalletSettings({ ...walletSettings, walletShowHeroImage: event.target.checked })}
              className="h-5 w-5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
            />
            <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {isAr ? 'إضافة صورة كبيرة أسفل الشعار' : 'Also show a large hero image'}
          </label>
        </div>
        {walletSyncing && <p role="status" className="mt-2 text-xs text-slate-500">{isAr ? 'جارٍ تحديث البطاقة...' : 'Updating card...'}</p>}
        {walletNotice && <p role="status" className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{walletNotice}</p>}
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
            <span className="block">Apple Wallet</span><span className="block text-[10px] font-medium">{isAr ? 'قريبًا' : 'Coming soon'}</span>
          </button>
        </div>
        <button type="button" onClick={() => void downloadPayload()} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-bold text-white">
          <Download className="h-4 w-4" /> {isAr ? 'تنزيل قالب بيانات المحفظة' : 'Download wallet data template'}
        </button>
        {provider === 'google' ? (
          <button type="button" onClick={() => void addToGoogleWallet()} disabled={walletLoading || !customHexIsValid} className="mt-2 min-h-11 w-full rounded-xl bg-emerald-700 text-sm font-bold text-white disabled:opacity-60">
            {walletLoading ? (isAr ? 'جارٍ التجهيز...' : 'Preparing...') : (isAr ? 'إضافة إلى Google Wallet' : 'Add to Google Wallet')}
          </button>
        ) : (
          <button type="button" disabled className="mt-2 min-h-11 w-full rounded-xl bg-slate-200 text-sm font-bold text-slate-500">
            {isAr ? 'Apple Wallet — قريبًا' : 'Apple Wallet — Coming soon'}
          </button>
        )}
        <p className="mt-3 text-xs leading-5 text-slate-500">
          {provider === 'google'
            ? (isAr ? 'أضف كارتك الرقمي للوصول السريع.' : 'Add your digital card for quick access.')
            : (isAr ? 'دعم Apple Wallet سيكون متاحًا قريبًا.' : 'Apple Wallet support is coming soon.')}
        </p>
        {walletError && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{walletError}</p>}
        {saveQr && (
          <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-center">
            <img src={saveQr} alt="Google Wallet save QR" className="mx-auto h-48 w-48" />
            <p className="text-xs text-slate-500">{isAr ? 'امسح لفتح صفحة Siraty الشخصية' : 'Scan to open the Siraty profile page'}</p>
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void showProfileQr()} className="min-h-11 rounded-xl border border-slate-300 text-sm font-bold">{isAr ? 'عرض QR' : 'Show QR'}</button>
          <button type="button" onClick={downloadCard} className="min-h-11 rounded-xl border border-slate-300 text-sm font-bold">{isAr ? 'تنزيل جهة الاتصال' : 'Download vCard'}</button>
        </div>
      </section>
    </div>,
    document.body,
  );
};
