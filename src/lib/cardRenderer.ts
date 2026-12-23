import QRCode from 'qrcode';

export type CardSide = 'front' | 'back';
export type CardPreset = 'editorial_split' | 'midnight_foil' | 'bento_grid' | 'glass_aura' | 'minimal_swiss';
export type CardOrientation = 'landscape' | 'portrait';
export type SurfaceMode = 'solid' | 'gradient' | 'mesh_glow' | 'subtle_pattern';
export type TextColorMode = 'auto_contrast' | 'light' | 'dark';
export type AvatarShape = 'circle' | 'squircle' | 'rounded_rect' | 'hidden';
export type AvatarFrame = 'none' | 'thin_ring' | 'accent_border' | 'soft_shadow';
export type NameScale = 'compact' | 'normal' | 'bold';
export type HeadlineMode = 'bidi' | 'stacked';
export type BrandPlacement = 'corner' | 'footer';
export type QrStyle = 'square' | 'rounded_tile' | 'bordered_badge';
export type NfcStyle = 'icon' | 'label';
export type QuickContact = 'whatsapp' | 'instapay' | 'vodafone' | 'phone';

export interface CardStudioSettings {
  layoutPreset: CardPreset;
  orientation: CardOrientation;
  cornerRadius: number;
  surfaceMode: SurfaceMode;
  accent: string;
  background: string;
  surfaceColor: string;
  textColorMode: TextColorMode;
  arabicFont: 'Cairo' | 'Tajawal' | 'IBM Plex Arabic';
  displayFont: 'Inter' | 'Space Grotesk' | 'Plus Jakarta Sans';
  avatarShape: AvatarShape;
  avatarFrame: AvatarFrame;
  showName: boolean;
  nameScale: NameScale;
  showHeadline: boolean;
  headlineMode: HeadlineMode;
  showLocation: boolean;
  showBadge: boolean;
  brandPlacement: BrandPlacement;
  showQr: boolean;
  qrStyle: QrStyle;
  showUrl: boolean;
  showNfcIcon: boolean;
  nfcStyle: NfcStyle;
  showQuickContact: boolean;
  quickContact: QuickContact;
  showAvatar: boolean;
}

export interface CardFields {
  showAvatar: boolean;
  showName: boolean;
  showHeadline: boolean;
  showLocation: boolean;
  showBadge: boolean;
  showQr: boolean;
  showUrl: boolean;
  showNfcIcon: boolean;
  showQuickContact: boolean;
}

export const DEFAULT_CARD_FIELDS: CardFields = {
  showAvatar: true,
  showName: true,
  showHeadline: true,
  showLocation: true,
  showBadge: true,
  showQr: true,
  showUrl: true,
  showNfcIcon: true,
  showQuickContact: false,
};

export const DEFAULT_CARD_SETTINGS: CardStudioSettings = {
  layoutPreset: 'editorial_split',
  orientation: 'landscape',
  cornerRadius: 18,
  surfaceMode: 'solid',
  accent: '#065f46',
  background: '#f8fafc',
  surfaceColor: '#ffffff',
  textColorMode: 'auto_contrast',
  arabicFont: 'Cairo',
  displayFont: 'Inter',
  avatarShape: 'squircle',
  avatarFrame: 'soft_shadow',
  showName: true,
  nameScale: 'normal',
  showHeadline: true,
  headlineMode: 'bidi',
  showLocation: true,
  showBadge: true,
  brandPlacement: 'corner',
  showQr: true,
  qrStyle: 'rounded_tile',
  showUrl: true,
  showNfcIcon: true,
  nfcStyle: 'label',
  showQuickContact: false,
  quickContact: 'whatsapp',
  showAvatar: true,
};

export interface CardRenderData {
  name: string;
  headline: string;
  location: string;
  availability: string;
  avatarUrl?: string;
  url: string;
  whatsapp?: string;
  instapay?: string;
  phone?: string;
  accent: string;
  background: string;
  rtl: boolean;
  settings?: CardStudioSettings;
}

const CARD_W = 1023;
const CARD_H = 643;
const PORTRAIT_W = 643;
const PORTRAIT_H = 1023;
export function cardCanvasSize() {
  return { width: CARD_W, height: CARD_H };
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function trunc(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let value = text;
  while (value.length && ctx.measureText(`${value}…`).width > maxWidth) value = value.slice(0, -1);
  return `${value}…`;
}

async function loadImage(url?: string): Promise<HTMLImageElement | null> {
  if (!url || (!/^https?:/i.test(url) && !/^data:image\//i.test(url))) return null;
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function circleImage(ctx: CanvasRenderingContext2D, image: HTMLImageElement | null, x: number, y: number, size: number, shape: AvatarShape = 'squircle', frame: AvatarFrame = 'none', accent = '#ffffff') {
  ctx.save();
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  else ctx.roundRect(x, y, size, size, shape === 'rounded_rect' ? size * .18 : size * .28);
  ctx.clip();
  if (image) {
    const scale = Math.max(size / image.width, size / image.height);
    const dw = image.width * scale;
    const dh = image.height * scale;
    ctx.drawImage(image, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#d1fae5';
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();
  ctx.strokeStyle = frame === 'accent_border' ? accent : 'rgba(255,255,255,.85)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  else ctx.roundRect(x, y, size, size, shape === 'rounded_rect' ? size * .18 : size * .28);
  ctx.stroke();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else line = test;
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines) lines[maxLines - 1] = trunc(ctx, lines[maxLines - 1], maxWidth);
  return lines;
}

export async function renderCardCanvas(
  side: CardSide,
  fields: CardFields,
  data: CardRenderData
): Promise<HTMLCanvasElement> {
  await document.fonts.ready;
  const portrait = data.settings?.orientation === 'portrait';
  const width = portrait ? PORTRAIT_W : CARD_W;
  const height = portrait ? PORTRAIT_H : CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering unavailable');

  ctx.save();
  const radius = Math.min(data.settings?.cornerRadius ?? 18, 28) * (width / 85.6);
  roundedRect(ctx, 0, 0, width, height, radius);
  ctx.clip();
  const mode = data.settings?.surfaceMode ?? 'solid';
  if (mode === 'gradient') {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, data.background);
    gradient.addColorStop(1, data.accent);
    ctx.fillStyle = gradient;
  } else if (mode === 'mesh_glow') {
    ctx.fillStyle = data.background;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = `${data.accent}55`;
    ctx.beginPath(); ctx.arc(width * .78, height * .18, width * .28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `${data.settings?.surfaceColor ?? '#ffffff'}88`;
    ctx.beginPath(); ctx.arc(width * .18, height * .82, width * .22, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = data.background;
  }
  ctx.fillRect(0, 0, width, height);
  if (mode === 'subtle_pattern') {
    ctx.fillStyle = `${data.accent}18`;
    for (let x = 20; x < width; x += 44) for (let y = 20; y < height; y += 44) ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();

  ctx.save();
  roundedRect(ctx, 0, 0, width, height, radius);
  ctx.strokeStyle = 'rgba(15,23,42,.16)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  if (side === 'front') {
    const preset = data.settings?.layoutPreset ?? 'editorial_split';
    if (preset === 'midnight_foil') {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(34, 0, width - 34, height);
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(34, height - 74); ctx.lineTo(width - 60, height - 74); ctx.stroke();
    } else if (preset === 'bento_grid') {
      ctx.fillStyle = data.settings?.surfaceColor ?? '#ffffff';
      roundedRect(ctx, 60, 60, width - 120, height - 120, 34); ctx.fill();
    } else if (preset === 'glass_aura') {
      ctx.fillStyle = 'rgba(255,255,255,.72)';
      roundedRect(ctx, 58, 58, width - 116, height - 116, 38); ctx.fill();
    }
    const avatar = fields.showAvatar ? await loadImage(data.avatarUrl) : null;
    ctx.fillStyle = data.accent;
    ctx.fillRect(0, 0, 34, height);
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = data.accent;
    ctx.beginPath();
    ctx.arc(width - 70, 90, 250, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (fields.showAvatar && data.settings?.avatarShape !== 'hidden') circleImage(
      ctx,
      avatar,
      data.rtl ? 90 : 760,
      175,
      174,
      data.settings?.avatarShape ?? 'squircle',
      data.settings?.avatarFrame ?? 'none',
      data.accent
    );

    ctx.textAlign = data.rtl ? 'right' : 'left';
    ctx.direction = data.rtl ? 'rtl' : 'ltr';
    ctx.fillStyle = '#0f172a';
    const textX = data.rtl ? 720 : 300;
    const maxWidth = data.rtl ? 620 : 630;
    if (fields.showName) {
      ctx.font = `${data.rtl ? '700' : '700'} 58px Cairo, Arial`;
      wrapText(ctx, data.name, maxWidth, 2).forEach((line, i) => ctx.fillText(trunc(ctx, line, maxWidth), textX, 250 + i * 68));
    }
    if (fields.showHeadline) {
      ctx.fillStyle = data.accent;
      ctx.font = '600 31px Inter, Arial';
      ctx.fillText(trunc(ctx, data.headline, maxWidth), textX, 390);
    }
    if (fields.showLocation) {
      ctx.fillStyle = '#334155';
      ctx.font = '600 24px Cairo, Arial';
      const location = [data.location, data.availability].filter(Boolean).join(' • ');
      ctx.fillText(trunc(ctx, location, maxWidth), textX, 438);
    }
    if (fields.showBadge) {
      ctx.fillStyle = data.accent;
      roundedRect(ctx, data.rtl ? 90 : 760, 565, 174, 46, 23);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = '700 20px Cairo, Arial';
      ctx.fillText('Siraty | سيرتي', data.rtl ? 177 : 847, 596);
    }
  } else {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = data.accent;
    ctx.fillRect(0, 0, 34, height);
    if (fields.showQr) {
      const qrData = await QRCode.toDataURL(data.url, { width: 380, margin: 3, errorCorrectionLevel: 'H', color: { dark: '#000000', light: '#ffffff' } });
      const qrImage = await loadImage(qrData);
      ctx.fillStyle = '#fff';
      roundedRect(ctx, 76, 85, 330, 330, data.settings?.qrStyle === 'rounded_tile' ? 32 : data.settings?.qrStyle === 'bordered_badge' ? 18 : 0);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.stroke();
      if (qrImage) ctx.drawImage(qrImage, 102, 111, 278, 278);
    }
    ctx.direction = data.rtl ? 'rtl' : 'ltr';
    ctx.textAlign = data.rtl ? 'right' : 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 34px Inter, Arial';
    const link = data.url.replace(/^https?:\/\/(www\.)?/, '').replace(/:\d+(\/|$)/, '$1');
    ctx.fillText(trunc(ctx, link, 470), data.rtl ? 930 : 470, 205);
    if (fields.showUrl) {
      ctx.fillStyle = '#475569';
      ctx.font = '500 24px Inter, Arial';
      ctx.fillText(trunc(ctx, 'Scan to open', 470), data.rtl ? 930 : 470, 248);
    }
    if (fields.showNfcIcon) {
      ctx.strokeStyle = data.accent;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(data.rtl ? 875 : 515, 430, 46, -1.2, 1.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(data.rtl ? 875 : 515, 430, 24, -1.2, 1.2);
      ctx.stroke();
      if (data.settings?.nfcStyle === 'label') {
        ctx.fillStyle = data.accent;
        ctx.font = '700 20px Inter, Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Tap NFC', data.rtl ? 875 : 515, 500);
      }
    }
    if (fields.showQuickContact) {
      ctx.fillStyle = '#f1f5f9';
      roundedRect(ctx, 470, 500, 470, 68, 34);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = '600 22px Inter, Arial';
      ctx.textAlign = 'center';
      ctx.fillText(trunc(ctx, [data.whatsapp ? `WhatsApp` : '', data.phone, data.instapay ? `InstaPay ${data.instapay}` : ''].filter(Boolean).join('  •  '), 430), 705, 545);
    }
  }
  ctx.textAlign = 'start';
  ctx.direction = 'ltr';
  return canvas;
}

export function canvasToPng(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.click();
}
