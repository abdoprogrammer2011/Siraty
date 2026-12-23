import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, ImageDown, X } from 'lucide-react';
import { SiratyPage } from '../types/siraty';
import { buildProfileUrl } from '../lib/supabase';
import {
  canvasToPng,
  CardFields,
  CardSide,
  DEFAULT_CARD_FIELDS,
  downloadDataUrl,
  renderCardCanvas,
  DEFAULT_CARD_SETTINGS,
  CardStudioSettings,
} from '../lib/cardRenderer';

type PreviewMode = 'front' | 'back' | 'both';

export const PrintStudioModal: React.FC<{ open: boolean; page: SiratyPage; isAr: boolean; onClose: () => void }> = ({
  open,
  page,
  isAr,
  onClose,
}) => {
  const storageKey = `siraty-card-fields-${page.id}`;
  const [settings, setSettings] = useState<CardStudioSettings>(() => {
    try {
      return { ...DEFAULT_CARD_SETTINGS, ...(JSON.parse(localStorage.getItem(storageKey) || '{}').settings || {}) };
    } catch {
      return { ...DEFAULT_CARD_SETTINGS, accent: page.accent_color || '#065f46' };
    }
  });
  const accent = settings.accent;
  const background = settings.background;
  const [preview, setPreview] = useState<PreviewMode>('both');
  const [guides, setGuides] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [bleed, setBleed] = useState(true);
  const [fields, setFields] = useState<CardFields>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      return { ...DEFAULT_CARD_FIELDS, ...(saved.fields || saved) };
    } catch {
      return DEFAULT_CARD_FIELDS;
    }
  });
  const [previews, setPreviews] = useState<{ front: string; back: string }>({ front: '', back: '' });
  const [generating, setGenerating] = useState(false);
  const effectiveFields = useMemo<CardFields>(() => ({
    ...fields,
    showAvatar: settings.showAvatar,
    showName: settings.showName,
    showHeadline: settings.showHeadline,
    showLocation: settings.showLocation,
    showBadge: settings.showBadge,
    showQr: settings.showQr,
    showUrl: settings.showUrl,
    showNfcIcon: settings.showNfcIcon,
    showQuickContact: settings.showQuickContact,
  }), [fields, settings]);

  const shortUrl = useMemo(() => {
    const devOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = buildProfileUrl(page.username);
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(url)) return `siraty.app/${page.username}`;
    if (devOrigin && url.startsWith(devOrigin)) return `siraty.app/${page.username}`;
    try {
      const parsed = new URL(url);
      return `${parsed.hostname === 'www.siraty.app' ? 'siraty.app' : parsed.host}/${page.username}`;
    } catch {
      return `siraty.app/${page.username}`;
    }
  }, [page.username]);

  const renderData = useMemo(() => ({
    name: page.translations?.[isAr ? 'ar' : 'en']?.display_name || page.translations?.[isAr ? 'en' : 'ar']?.display_name || page.display_name,
    headline: page.translations?.[isAr ? 'ar' : 'en']?.headline || page.translations?.[isAr ? 'en' : 'ar']?.headline || page.headline,
    location: page.translations?.[isAr ? 'ar' : 'en']?.location || page.location,
    availability: page.availability,
    avatarUrl: page.avatar_url,
    url: `https://${shortUrl}`,
    whatsapp: page.whatsapp,
    instapay: page.instapay,
    phone: page.phone,
    accent,
    background,
    rtl: isAr,
    settings,
  }), [accent, background, isAr, page, shortUrl, settings]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void (async () => {
      const [front, back] = await Promise.all([
        renderCardCanvas('front', effectiveFields, renderData),
        renderCardCanvas('back', effectiveFields, renderData),
      ]);
      if (active) setPreviews({ front: canvasToPng(front), back: canvasToPng(back) });
    })();
    return () => { active = false; };
  }, [effectiveFields, open, renderData]);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify({ fields, settings }));
  }, [fields, settings, storageKey]);

  if (!open) return null;

  const fieldRows: Array<[keyof CardFields, string]> = [
    ['showAvatar', isAr ? 'الصورة الشخصية' : 'Avatar'],
    ['showName', isAr ? 'الاسم' : 'Name'],
    ['showHeadline', isAr ? 'المسمى المهني' : 'Headline'],
    ['showLocation', isAr ? 'الموقع والتوفر' : 'Location & availability'],
    ['showBadge', isAr ? 'علامة سيرتي' : 'Siraty mark'],
  ];
  const backRows: Array<[keyof CardFields, string]> = [
    ['showQr', isAr ? 'QR Code' : 'QR code'],
    ['showUrl', isAr ? 'الرابط المختصر' : 'Short URL'],
    ['showNfcIcon', 'NFC'],
    ['showQuickContact', isAr ? 'التواصل السريع' : 'Quick contact'],
  ];

  const render = async (side: CardSide) => renderCardCanvas(side, effectiveFields, renderData);

  const downloadPng = async (side: CardSide) => {
    const canvas = await render(side);
    downloadDataUrl(canvasToPng(canvas), `siraty-card-${page.username}-${side}.png`);
  };

  const downloadPdf = async () => {
    setGenerating(true);
    try {
      await document.fonts.ready;
      const [front, back] = await Promise.all([render('front'), render('back')]);
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [91.6, 59.98] });
      pdf.addImage(canvasToPng(front), 'PNG', 3, 3, 85.6, 53.98);
      pdf.addPage([91.6, 59.98], 'landscape');
      pdf.addImage(canvasToPng(back), 'PNG', 3, 3, 85.6, 53.98);
      if (bleed) {
        pdf.setDrawColor(120);
        for (const pageNumber of [1, 2]) {
          pdf.setPage(pageNumber);
          pdf.line(1, 29.99, 4, 29.99); pdf.line(87.6, 29.99, 90.6, 29.99);
          pdf.line(45.8, 1, 45.8, 4); pdf.line(45.8, 55.98, 45.8, 58.98);
        }
      }
      pdf.save(`siraty-card-${page.username}-front-back.pdf`);
    } finally {
      setGenerating(false);
    }
  };

  const toggle = (key: keyof CardFields) => {
    setFields((current) => ({ ...current, [key]: !current[key] }));
    if (key in settings) setSettings((current) => ({ ...current, [key]: !current[key as keyof CardStudioSettings] }));
  };

  const contrastWarning = (() => {
    const luminance = (hex: string) => {
      const rgb = hex.match(/[a-f\d]{2}/gi)?.map(v => parseInt(v, 16) / 255) ?? [1,1,1];
      const linear = rgb.map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
    };
    const ratio = (Math.max(luminance(settings.accent), luminance(settings.background)) + .05) /
      (Math.min(luminance(settings.accent), luminance(settings.background)) + .05);
    return ratio < 2.5;
  })();

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm" role="presentation">
      <section role="dialog" aria-modal="true" dir={isAr ? 'rtl' : 'ltr'} className="max-h-[95vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-emerald-700">Print Studio · Pro</p>
            <h2 className="text-xl font-bold">{isAr ? 'مصمم الكارت الرقمي للطباعة' : 'Digital card print studio'}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-slate-100" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <details open>
              <summary className="cursor-pointer text-sm font-bold">{isAr ? 'المخططات والأسطح' : 'Layouts & Surfaces'}</summary>
              <div className="mt-3 space-y-3">
                <label className="block text-xs font-bold">{isAr ? 'التخطيط' : 'Layout preset'}
                  <select value={settings.layoutPreset} onChange={(e) => setSettings(s => ({ ...s, layoutPreset: e.target.value as CardStudioSettings['layoutPreset'] }))} className="mt-1 h-10 w-full rounded-lg border px-2">
                    {['editorial_split','midnight_foil','bento_grid','glass_aura','minimal_swiss'].map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
                <label className="block text-xs font-bold">{isAr ? 'الاتجاه' : 'Orientation'}
                  <select value={settings.orientation} onChange={(e) => setSettings(s => ({ ...s, orientation: e.target.value as CardStudioSettings['orientation'] }))} className="mt-1 h-10 w-full rounded-lg border px-2">
                    <option value="landscape">{isAr ? 'أفقي' : 'Landscape'}</option><option value="portrait">{isAr ? 'عمودي CR80' : 'Portrait CR80'}</option>
                  </select>
                </label>
                <label className="block text-xs font-bold">{isAr ? 'استدارة الزوايا' : 'Corner radius'} {settings.cornerRadius}px
                  <input type="range" min="0" max="28" value={settings.cornerRadius} onChange={(e) => setSettings(s => ({ ...s, cornerRadius: Number(e.target.value) }))} className="w-full" />
                </label>
                <label className="block text-xs font-bold">{isAr ? 'نوع السطح' : 'Surface'}
                  <select value={settings.surfaceMode} onChange={(e) => setSettings(s => ({ ...s, surfaceMode: e.target.value as CardStudioSettings['surfaceMode'] }))} className="mt-1 h-10 w-full rounded-lg border px-2">
                    {['solid','gradient','mesh_glow','subtle_pattern'].map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['accent','background','surfaceColor'] as const).map(key => (
                    <label key={key} className="text-[11px] font-bold">{key}<input type="color" value={settings[key]} onChange={(e) => setSettings(s => ({ ...s, [key]: e.target.value }))} className="mt-1 h-9 w-full" /></label>
                  ))}
                </div>
                {contrastWarning && <p className="rounded-lg bg-amber-50 p-2 text-[11px] font-bold text-amber-800">{isAr ? 'تباين اللون منخفض' : 'Low contrast warning'}</p>}
                <label className="block text-xs font-bold">{isAr ? 'لون النص' : 'Text color'}
                  <select value={settings.textColorMode} onChange={(e) => setSettings(s => ({ ...s, textColorMode: e.target.value as CardStudioSettings['textColorMode'] }))} className="mt-1 h-10 w-full rounded-lg border px-2">
                    <option value="auto_contrast">auto_contrast</option><option value="light">light</option><option value="dark">dark</option>
                  </select>
                </label>
              </div>
            </details>
            <details>
              <summary className="cursor-pointer text-sm font-bold">{isAr ? 'الخطوط والصورة' : 'Typography & Polish'}</summary>
              <div className="mt-3 space-y-3">
                <label className="block text-xs font-bold">Arabic font<select value={settings.arabicFont} onChange={(e) => setSettings(s => ({ ...s, arabicFont: e.target.value as CardStudioSettings['arabicFont'] }))} className="mt-1 h-10 w-full rounded-lg border px-2"><option>Cairo</option><option>Tajawal</option><option>IBM Plex Arabic</option></select></label>
                <label className="block text-xs font-bold">Display font<select value={settings.displayFont} onChange={(e) => setSettings(s => ({ ...s, displayFont: e.target.value as CardStudioSettings['displayFont'] }))} className="mt-1 h-10 w-full rounded-lg border px-2"><option>Inter</option><option>Space Grotesk</option><option>Plus Jakarta Sans</option></select></label>
                <label className="block text-xs font-bold">Avatar shape<select value={settings.avatarShape} onChange={(e) => setSettings(s => ({ ...s, avatarShape: e.target.value as CardStudioSettings['avatarShape'] }))} className="mt-1 h-10 w-full rounded-lg border px-2"><option value="circle">circle</option><option value="squircle">squircle</option><option value="rounded_rect">rounded_rect</option><option value="hidden">hidden</option></select></label>
                <label className="block text-xs font-bold">Avatar frame<select value={settings.avatarFrame} onChange={(e) => setSettings(s => ({ ...s, avatarFrame: e.target.value as CardStudioSettings['avatarFrame'] }))} className="mt-1 h-10 w-full rounded-lg border px-2"><option value="none">none</option><option value="thin_ring">thin_ring</option><option value="accent_border">accent_border</option><option value="soft_shadow">soft_shadow</option></select></label>
                <label className="block text-xs font-bold">Name scale<select value={settings.nameScale} onChange={(e) => setSettings(s => ({ ...s, nameScale: e.target.value as CardStudioSettings['nameScale'] }))} className="mt-1 h-10 w-full rounded-lg border px-2"><option value="compact">compact</option><option value="normal">normal</option><option value="bold">bold</option></select></label>
                <label className="block text-xs font-bold">Headline mode<select value={settings.headlineMode} onChange={(e) => setSettings(s => ({ ...s, headlineMode: e.target.value as CardStudioSettings['headlineMode'] }))} className="mt-1 h-10 w-full rounded-lg border px-2"><option value="bidi">separate AR/EN</option><option value="stacked">stacked</option></select></label>
              </div>
            </details>
            <details>
              <summary className="cursor-pointer text-sm font-bold">{isAr ? 'حقول الوجهين' : 'Front & Back Fields'}</summary>
              <div className="mt-3 space-y-2">
                {([
                  ['showAvatar','Avatar'],['showName','Name'],['showHeadline','Headline'],['showLocation','Location'],['showBadge','Brand mark'],
                  ['showQr','QR'],['showUrl','Short URL'],['showNfcIcon','NFC'],['showQuickContact','Quick contact']
                ] as const).map(([key,label]) => (
                  <label key={key} className="flex min-h-9 items-center justify-between rounded-lg border px-3 text-xs">{label}<input type="checkbox" checked={Boolean(settings[key])} onChange={() => setSettings(s => ({ ...s, [key]: !s[key] }))} /></label>
                ))}
                <label className="block text-xs font-bold">Brand placement<select value={settings.brandPlacement} onChange={(e) => setSettings(s => ({...s, brandPlacement:e.target.value as CardStudioSettings['brandPlacement']}))} className="mt-1 h-9 w-full rounded-lg border"><option value="corner">corner</option><option value="footer">footer</option></select></label>
                <label className="block text-xs font-bold">QR style<select value={settings.qrStyle} onChange={(e) => setSettings(s => ({...s, qrStyle:e.target.value as CardStudioSettings['qrStyle']}))} className="mt-1 h-9 w-full rounded-lg border"><option value="square">square</option><option value="rounded_tile">rounded_tile</option><option value="bordered_badge">bordered_badge</option></select></label>
                <label className="block text-xs font-bold">NFC style<select value={settings.nfcStyle} onChange={(e) => setSettings(s => ({...s, nfcStyle:e.target.value as CardStudioSettings['nfcStyle']}))} className="mt-1 h-9 w-full rounded-lg border"><option value="icon">icon</option><option value="label">Tap NFC</option></select></label>
                <label className="block text-xs font-bold">Quick contact<select value={settings.quickContact} onChange={(e) => setSettings(s => ({...s, quickContact:e.target.value as CardStudioSettings['quickContact']}))} className="mt-1 h-9 w-full rounded-lg border"><option value="whatsapp">WhatsApp</option><option value="instapay">InstaPay</option><option value="vodafone">Vodafone Cash</option><option value="phone">Phone</option></select></label>
              </div>
            </details>
            <fieldset>
              <legend className="text-sm font-bold">{isAr ? 'الوش' : 'Front'}</legend>
              <div className="mt-2 space-y-2">
                {fieldRows.map(([key, label]) => (
                  <label key={key} className="flex min-h-10 items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold">
                    {label}<input type="checkbox" checked={fields[key]} onChange={() => toggle(key)} className="h-4 w-4 accent-emerald-700" />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-bold">{isAr ? 'الظهر' : 'Back'}</legend>
              <div className="mt-2 space-y-2">
                {backRows.map(([key, label]) => (
                  <label key={key} className="flex min-h-10 items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold">
                    {label}<input type="checkbox" checked={fields[key]} onChange={() => toggle(key)} className="h-4 w-4 accent-emerald-700" />
                  </label>
                ))}
              </div>
            </fieldset>
          </aside>

          <div className="min-w-0">
            <div className="flex flex-wrap gap-2">
              {(['front', 'back', 'both'] as PreviewMode[]).map((mode) => (
                <button key={mode} type="button" onClick={() => setPreview(mode)} className={`min-h-10 rounded-xl px-4 text-xs font-bold ${preview === mode ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-700'}`}>
                  {mode === 'front' ? (isAr ? 'الوش' : 'Front') : mode === 'back' ? (isAr ? 'الظهر' : 'Back') : (isAr ? 'الوجهان' : 'Side by Side')}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> {isAr ? 'خطوط المساحة الآمنة' : 'Safe zone guides'}</label>
              <label className="flex items-center gap-2">{isAr ? 'تكبير' : 'Zoom'}<input type="range" min="70" max="140" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />{zoom}%</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={bleed} onChange={(e) => setBleed(e.target.checked)} /> Bleed/crop marks</label>
            </div>
            <div className={`mt-4 grid gap-4 ${preview === 'both' ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
              {(preview === 'front' || preview === 'both') && (
                <div>
                  <p className="mb-2 text-xs font-bold text-slate-500">{isAr ? 'الوش' : 'Front'}</p>
                  {previews.front ? <div className="relative" style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top start' }}><img src={previews.front} alt="Card front" className="w-full rounded-[5.5%] border border-slate-200 shadow-lg" />{guides && <div className="pointer-events-none absolute inset-[5%] rounded-[4%] border border-dashed border-emerald-500/70" />}</div> : <div className="aspect-[85.6/54] animate-pulse rounded-[5.5%] bg-slate-100" />}
                </div>
              )}
              {(preview === 'back' || preview === 'both') && (
                <div>
                  <p className="mb-2 text-xs font-bold text-slate-500">{isAr ? 'الظهر' : 'Back'}</p>
                  {previews.back ? <div className="relative" style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top start' }}><img src={previews.back} alt="Card back" className="w-full rounded-[5.5%] border border-slate-200 shadow-lg" />{guides && <div className="pointer-events-none absolute inset-[5%] rounded-[4%] border border-dashed border-emerald-500/70" />}</div> : <div className="aspect-[85.6/54] animate-pulse rounded-[5.5%] bg-slate-100" />}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
          <button type="button" onClick={() => void downloadPdf()} disabled={generating} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white disabled:opacity-60">
            <Download className="h-4 w-4" /> {generating ? (isAr ? 'جارٍ التصدير...' : 'Exporting...') : (isAr ? 'تنزيل PDF وجهين' : 'Download 2-page PDF')}
          </button>
          <button type="button" onClick={() => void downloadPng('front')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-bold">
            <ImageDown className="h-4 w-4" /> {isAr ? 'صورة الوش' : 'Front PNG'}
          </button>
          <button type="button" onClick={() => void downloadPng('back')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-bold">
            <ImageDown className="h-4 w-4" /> {isAr ? 'صورة الظهر' : 'Back PNG'}
          </button>
        </div>
      </section>
    </div>
  );
};
