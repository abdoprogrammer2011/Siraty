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

function readableTextColor(hex: string) {
  const channels = hex.match(/[a-f\d]{2}/gi)?.map((value) => parseInt(value, 16) / 255);
  if (!channels || channels.length < 3) return '#0f172a';
  const [red, green, blue] = channels.map((value) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  );
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.45 ? '#0f172a' : '#f8fafc';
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
    const avatarSize = portrait ? 144 : 150;
    const avatarX = portrait
      ? (width - avatarSize) / 2
      : data.rtl ? 72 : width - avatarSize - 72;
    const avatarY = portrait ? 86 : 144;
    if (fields.showAvatar && data.settings?.avatarShape !== 'hidden') {
      circleImage(
        ctx,
        avatar,
        avatarX,
        avatarY,
        avatarSize,
        data.settings?.avatarShape ?? 'squircle',
        data.settings?.avatarFrame ?? 'none',
        data.accent
      );
    }

    ctx.textAlign = portrait ? 'center' : data.rtl ? 'right' : 'left';
    ctx.direction = data.rtl ? 'rtl' : 'ltr';
    const surfaceColor = preset === 'midnight_foil'
      ? '#09090b'
      : preset === 'bento_grid' || preset === 'glass_aura'
        ? data.settings?.surfaceColor ?? '#ffffff'
        : data.background;
    const textColor = data.settings?.textColorMode === 'light'
      ? '#f8fafc'
      : data.settings?.textColorMode === 'dark'
        ? '#0f172a'
        : readableTextColor(surfaceColor);
    ctx.fillStyle = textColor;
    const textX = portrait ? width / 2 : data.rtl ? width - 72 : 72;
    const maxWidth = portrait ? width - 104 : width - avatarSize - 190;
    let textY = portrait ? avatarY + avatarSize + 62 : 235;
    if (fields.showName) {
      ctx.font = `700 ${portrait ? 44 : 50}px Cairo, Arial`;
      const lines = wrapText(ctx, data.name, maxWidth, 2);
      const lineHeight = portrait ? 56 : 60;
      lines.forEach((line, index) => ctx.fillText(trunc(ctx, line, maxWidth), textX, textY + index * lineHeight));
      textY += lines.length * lineHeight + 18;
    }
    if (fields.showHeadline) {
      ctx.fillStyle = data.accent;
      ctx.font = `600 ${portrait ? 25 : 28}px Inter, Arial`;
      const lines = wrapText(ctx, data.headline, maxWidth, 2);
      const lineHeight = portrait ? 34 : 38;
      lines.forEach((line, index) => ctx.fillText(trunc(ctx, line, maxWidth), textX, textY + index * lineHeight));
      textY += lines.length * lineHeight + 12;
    }
    if (fields.showLocation) {
      ctx.fillStyle = textColor === '#f8fafc' ? '#cbd5e1' : '#334155';
      ctx.font = `600 ${portrait ? 20 : 22}px Cairo, Arial`;
      const location = [data.location, data.availability].filter(Boolean).join(' • ');
      if (location) ctx.fillText(trunc(ctx, location, maxWidth), textX, textY);
    }
    if (fields.showBadge) {
      const badgeWidth = 174;
      const badgeHeight = 46;
      const badgeX = portrait
        ? (width - badgeWidth) / 2
        : data.rtl ? 72 : width - badgeWidth - 72;
      const badgeY = height - badgeHeight - 30;
      ctx.fillStyle = data.accent;
      roundedRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, 23);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = '700 20px Cairo, Arial';
      ctx.fillText('Siraty | سيرتي', badgeX + badgeWidth / 2, badgeY + 30);
    }
  } else {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = data.accent;
    ctx.fillRect(0, 0, 34, height);
    const qrSize = portrait ? 278 : 278;
    const qrX = portrait ? (width - qrSize) / 2 : 102;
    const qrY = portrait ? 100 : 170;
    if (fields.showQr) {
      const qrData = await QRCode.toDataURL(data.url, { width: 380, margin: 3, errorCorrectionLevel: 'H', color: { dark: '#000000', light: '#ffffff' } });
      const qrImage = await loadImage(qrData);
      ctx.fillStyle = '#fff';
      roundedRect(ctx, qrX - 26, qrY - 26, qrSize + 52, qrSize + 52, data.settings?.qrStyle === 'rounded_tile' ? 32 : data.settings?.qrStyle === 'bordered_badge' ? 18 : 0);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.stroke();
      if (qrImage) ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);
    }
    ctx.direction = data.rtl ? 'rtl' : 'ltr';
    ctx.textAlign = portrait ? 'center' : data.rtl ? 'right' : 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = `${portrait ? '600 27px Cairo' : '700 30px Inter'}, Arial`;
    const link = data.url.replace(/^https?:\/\/(www\.)?/, '').replace(/:\d+(\/|$)/, '$1');
    const linkWidth = portrait ? width - 96 : 470;
    const linkLines = wrapText(ctx, link.replace(/([./_-])/g, '$1 '), linkWidth, 2);
    const linkX = portrait ? width / 2 : data.rtl ? width - 92 : 470;
    const linkStartY = portrait ? 505 : 190;
    linkLines.forEach((line, index) => ctx.fillText(trunc(ctx, line, linkWidth), linkX, linkStartY + index * 38));
    if (fields.showUrl) {
      ctx.fillStyle = '#475569';
      ctx.font = `500 ${portrait ? 20 : 22}px Inter, Arial`;
      ctx.fillText('Scan to open', linkX, linkStartY + linkLines.length * 38 + 4);
    }
    if (fields.showNfcIcon) {
      const nfcX = portrait ? width / 2 : data.rtl ? width - 148 : 515;
      const nfcY = portrait ? 690 : 430;
      ctx.strokeStyle = data.accent;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(nfcX, nfcY, 46, -1.2, 1.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(nfcX, nfcY, 24, -1.2, 1.2);
      ctx.stroke();
      if (data.settings?.nfcStyle === 'label') {
        ctx.fillStyle = data.accent;
        ctx.font = '700 20px Inter, Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Tap NFC', nfcX, nfcY + 70);
      }
    }
    if (fields.showQuickContact) {
      const contactWidth = portrait ? width - 96 : 470;
      const contactX = portrait ? 48 : 470;
      const contactY = portrait ? 850 : 500;
      ctx.fillStyle = '#f1f5f9';
      roundedRect(ctx, contactX, contactY, contactWidth, 68, 24);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = `600 ${portrait ? 18 : 22}px Inter, Arial`;
      ctx.textAlign = 'center';
      ctx.fillText(trunc(ctx, [data.whatsapp ? `WhatsApp` : '', data.phone, data.instapay ? `InstaPay ${data.instapay}` : ''].filter(Boolean).join('  •  '), contactWidth - 40), contactX + contactWidth / 2, contactY + 42);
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
