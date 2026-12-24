import QRCode from 'qrcode';
import { getTheme } from '../data/themes';
import { SiratyPage } from '../types/siraty';
import { buildProfileUrl } from './supabase';

export type ShareCardFormat = 'square' | 'story' | 'landscape';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [''];
  let overflow = false;
  for (const word of words) {
    let lineIndex = lines.length - 1;
    const candidate = lines[lineIndex] ? `${lines[lineIndex]} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      lines[lineIndex] = candidate;
      continue;
    }
    if (lines[lineIndex]) {
      if (lines.length === maxLines) {
        overflow = true;
        break;
      }
      lines.push('');
      lineIndex++;
    }
    for (const character of word) {
      if (ctx.measureText(lines[lineIndex] + character).width > maxWidth && lines[lineIndex]) {
        if (lines.length === maxLines) {
          overflow = true;
          break;
        }
        lines.push('');
        lineIndex++;
      }
      lines[lineIndex] += character;
    }
    if (overflow) break;
  }
  if (overflow && lines.length) {
    let last = lines[lines.length - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) {
      last = [...last].slice(0, -1).join('');
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return lines.filter(Boolean);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function generateWhatsAppCardDataUrl(
  page: SiratyPage,
  format: ShareCardFormat = 'square'
): Promise<string> {
  const dims =
    format === 'story'
      ? { w: 1080, h: 1920 }
      : format === 'landscape'
      ? { w: 1200, h: 630 }
      : { w: 1080, h: 1080 };

  const canvas = document.createElement('canvas');
  canvas.width = dims.w;
  canvas.height = dims.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  // Ensure web fonts have a chance to load
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const theme = getTheme(page.theme_id);
  const accent = page.accent_color || theme.canvasAccent;
  const isAr = (page.language_mode === 'bilingual'
    ? (page.default_locale || page.locale)
    : page.language_mode === 'en'
      ? 'en'
      : 'ar') === 'ar';
  const localeContent = page.translations?.[isAr ? 'ar' : 'en'];
  const alternateContent = page.translations?.[isAr ? 'en' : 'ar'];
  const displayName = localeContent?.display_name?.trim() || alternateContent?.display_name?.trim() || page.display_name;
  const headline = localeContent?.headline?.trim() || alternateContent?.headline?.trim() || page.headline;
  const location = localeContent?.location?.trim() || alternateContent?.location?.trim() || page.location;
  const fontFamily = isAr ? '"Cairo", "IBM Plex Sans Arabic", sans-serif' : '"Inter", sans-serif';
  const profileUrl = buildProfileUrl(page.username);
  const shortUrl = profileUrl.replace(/^https?:\/\//, '');

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, dims.w, dims.h);
  grad.addColorStop(0, theme.canvasBgStart);
  grad.addColorStop(1, theme.canvasBgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, dims.w, dims.h);

  // Subtle decorative glow circles
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(dims.w * 0.14, dims.h * 0.12, dims.w * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(dims.w * 0.88, dims.h * 0.85, dims.w * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Generate QR data URL
  const qrSize = format === 'landscape' ? 280 : format === 'story' ? 360 : 200;
  const qrDataUrl = await QRCode.toDataURL(profileUrl, {
    width: qrSize,
    margin: 2,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });

  const [avatarImg, qrImg] = await Promise.all([
    page.avatar_url ? loadImage(page.avatar_url) : Promise.resolve(null),
    loadImage(qrDataUrl),
  ]);

  ctx.direction = isAr ? 'rtl' : 'ltr';

  if (format === 'landscape') {
    // Inner card
    const pad = 56;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    drawRoundRect(ctx, pad, pad, dims.w - pad * 2, dims.h - pad * 2, 36);
    ctx.fillStyle = theme.canvasCardBg;
    ctx.fill();
    ctx.restore();

    // Accent bar on top
    ctx.save();
    drawRoundRect(ctx, pad, pad, dims.w - pad * 2, 10, 5);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.restore();

    // Left / right split based on direction
    const qrBoxX = isAr ? pad + 56 : dims.w - pad - 56 - qrSize;
    const qrBoxY = (dims.h - qrSize) / 2 - 12;

    if (qrImg) {
      drawRoundRect(ctx, qrBoxX - 16, qrBoxY - 16, qrSize + 32, qrSize + 32, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = theme.canvasBorder;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.drawImage(qrImg, qrBoxX, qrBoxY, qrSize, qrSize);
    }

    ctx.font = `700 22px ${fontFamily}`;
    ctx.fillStyle = theme.canvasTextSecondary;
    ctx.textAlign = 'center';
    ctx.fillText(isAr ? 'امسح الكود للفتح' : 'Scan to open', qrBoxX + qrSize / 2, qrBoxY + qrSize + 48);

    // Content column
    const contentX = isAr ? dims.w - pad - 64 : pad + 64;
    const textAlign: CanvasTextAlign = isAr ? 'right' : 'left';
    ctx.textAlign = textAlign;

    // Avatar
    const avR = 52;
    const avCx = isAr ? contentX - avR : contentX + avR;
    const avCy = pad + 108;
    drawAvatar(ctx, avatarImg, avCx, avCy, avR, displayName, accent, fontFamily);

    // Name & headline
    ctx.fillStyle = theme.canvasTextPrimary;
    ctx.font = `600 46px ${fontFamily}`;
    const nameLines = wrapLines(ctx, displayName, 620, 2);
    let textY = pad + 192;
    nameLines.forEach((line, index) => ctx.fillText(line, contentX, textY + index * 48));
    textY += nameLines.length * 48 + 12;

    ctx.fillStyle = accent;
    ctx.font = `500 27px ${fontFamily}`;
    const hLines = wrapLines(ctx, headline || '', 620, 2);
    hLines.forEach((ln, i) => ctx.fillText(ln, contentX, textY + i * 34));
    textY += hLines.length * 34 + 12;

    if (location) {
      ctx.fillStyle = theme.canvasTextSecondary;
      ctx.font = `400 22px ${fontFamily}`;
      ctx.fillText(wrapLines(ctx, location, 620, 1)[0] || '', contentX, textY);
    }

    // URL pill
    const pillW = Math.min(540, Math.max(280, shortUrl.length * 16 + 70));
    const pillX = isAr ? contentX - pillW : contentX;
    const pillY = dims.h - pad - 108;
    drawRoundRect(ctx, pillX, pillY, pillW, 56, 28);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 24px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.direction = 'ltr';
    ctx.fillText(wrapLines(ctx, shortUrl, pillW - 40, 1)[0] || '', pillX + pillW / 2, pillY + 36);
    ctx.direction = isAr ? 'rtl' : 'ltr';

    if (!page.hide_watermark) {
      ctx.fillStyle = theme.canvasTextSecondary;
      ctx.font = `600 18px ${fontFamily}`;
      ctx.textAlign = textAlign;
      ctx.fillText(isAr ? 'سيرتي • Siraty' : 'Siraty • سيرتي', contentX, dims.h - pad - 24);
    }
  } else {
    // Square or Story centered card
    const padX = format === 'story' ? 76 : 72;
    const padY = format === 'story' ? 140 : 72;
    const cardW = dims.w - padX * 2;
    const cardH = dims.h - padY * 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.26)';
    ctx.shadowBlur = 48;
    ctx.shadowOffsetY = 20;
    drawRoundRect(ctx, padX, padY, cardW, cardH, 48);
    ctx.fillStyle = theme.canvasCardBg;
    ctx.fill();
    ctx.restore();

    // Top accent pill
    const centerX = dims.w / 2;

    // Brand badge at top
    ctx.fillStyle = accent;
    const badgeY = padY + 36;
    drawRoundRect(ctx, centerX - 110, badgeY, 220, 44, 22);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 20px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(isAr ? 'سيرتي • SIRATY' : 'SIRATY • سيرتي', centerX, badgeY + 29);

    // Avatar
    const avR = format === 'story' ? 116 : 80;
    const avatarCy = badgeY + 44 + 24 + avR;
    drawAvatar(ctx, avatarImg, centerX, avatarCy, avR, displayName, accent, fontFamily);
    let y = avatarCy + avR + (format === 'story' ? 194 : 60);

    // Display Name
    ctx.fillStyle = theme.canvasTextPrimary;
    ctx.font = `800 ${format === 'story' ? 68 : 48}px ${fontFamily}`;
    ctx.textAlign = 'center';
    const nameLines = wrapLines(ctx, displayName, cardW - 120, 2);
    nameLines.forEach((ln, index) => ctx.fillText(ln, centerX, y + index * (format === 'story' ? 58 : 42)));
    y += nameLines.length * (format === 'story' ? 58 : 42) + (format === 'story' ? 18 : 12);

    // Headline
    ctx.fillStyle = accent;
    ctx.font = `600 ${format === 'story' ? 36 : 28}px ${fontFamily}`;
    const hLines = wrapLines(ctx, headline || '', cardW - 120, 2);
    hLines.forEach((ln) => {
      ctx.fillText(ln, centerX, y);
      y += format === 'story' ? 48 : 34;
    });
    if (hLines.length) y += format === 'story' ? 0 : 8;

    // Location & mode pill
    if (location || page.availability) {
      y += 12;
      ctx.fillStyle = theme.canvasTextSecondary;
      ctx.font = `500 ${format === 'story' ? 28 : 24}px ${fontFamily}`;
      ctx.fillText(
        [location || '', page.mode === 'cv' ? 'CV' : page.mode === 'bio' ? 'Bio Link' : 'Bio & CV']
          .filter(Boolean)
          .join('  •  '),
        centerX,
        y
      );
      y += format === 'story' ? 64 : 36;
    }

    // QR box
    const minimumQrY = y + 18;
    const qrY = Math.max(
      minimumQrY,
      format === 'story' ? dims.h - padY - qrSize - 290 : dims.h - padY - qrSize - 170
    );
    if (qrImg) {
      drawRoundRect(ctx, centerX - qrSize / 2 - 20, qrY - 20, qrSize + 40, qrSize + 40, 32);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = theme.canvasBorder;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.drawImage(qrImg, centerX - qrSize / 2, qrY, qrSize, qrSize);
    }

    // Scan prompt
    ctx.fillStyle = theme.canvasTextSecondary;
    ctx.font = `600 ${format === 'story' ? 28 : 22}px ${fontFamily}`;
    ctx.fillText(
      isAr ? 'امسح الكود أو افتح الرابط للتواصل' : 'Scan QR or open link to connect',
      centerX,
      qrY + qrSize + (format === 'story' ? 58 : 44)
    );

    // URL pill
    const pillW = Math.min(cardW - 100, Math.max(360, shortUrl.length * 19 + 88));
    const urlLines = wrapLines(ctx, shortUrl, pillW - 48, 2);
    const pillHeight = urlLines.length > 1 ? 76 : 58;
    const pillY = qrY + qrSize + (format === 'story' ? 92 : 48);
    drawRoundRect(ctx, centerX - pillW / 2, pillY, pillW, pillHeight, pillHeight / 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${urlLines.length > 1 ? 24 : 28}px ${fontFamily}`;
    ctx.direction = 'ltr';
    urlLines.forEach((line, index) => ctx.fillText(line, centerX, pillY + (urlLines.length > 1 ? 30 : 38) + index * 26));
    ctx.direction = isAr ? 'rtl' : 'ltr';

    if (!page.hide_watermark) {
      ctx.fillStyle = theme.canvasTextSecondary;
      ctx.font = `500 22px ${fontFamily}`;
      ctx.fillText(
        isAr ? 'اعمل صفحتك مجانًا على سيرتي' : 'Create yours free on Siraty',
        centerX,
        dims.h - padY - 28
      );
    }
  }

  return canvas.toDataURL('image/png', 1.0);
}

function drawAvatar(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  radius: number,
  name: string,
  accent: string,
  fontFamily: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img) {
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = accent;
    ctx.font = `800 ${Math.round(radius * 0.85)}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const initials = name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0] || '')
      .join('')
      .toUpperCase();
    ctx.fillText(initials || 'S', cx, cy + 4);
  }
  ctx.restore();
}

export async function downloadQrPng(page: SiratyPage, darkColor = '#0f172a', lightColor = '#ffffff') {
  const url = buildProfileUrl(page.username);
  const dataUrl = await QRCode.toDataURL(url, {
    width: 1024,
    margin: 2,
    color: { dark: darkColor, light: lightColor },
  });
  triggerDownload(dataUrl, `siraty-qr-${page.username}.png`);
}

export async function downloadQrSvg(page: SiratyPage, darkColor = '#0f172a', lightColor = '#ffffff') {
  const url = buildProfileUrl(page.username);
  const svg = await QRCode.toString(url, {
    type: 'svg',
    margin: 2,
    color: { dark: darkColor, light: lightColor },
  });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  triggerDownload(objectUrl, `siraty-qr-${page.username}.svg`);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function triggerDownload(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function downloadVCard(page: SiratyPage) {
  const url = buildProfileUrl(page.username);
  const escapeVCardText = (value: string) =>
    value
      .replace(/[\r\n]+/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .slice(0, 500);
  const escapeVCardPhone = (value: string) => value.replace(/[^\d+]/g, '').slice(0, 32);
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCardText(page.display_name)}`,
    page.headline ? `TITLE:${escapeVCardText(page.headline)}` : '',
    page.phone ? `TEL;TYPE=CELL:${escapeVCardPhone(page.phone)}` : page.whatsapp ? `TEL;TYPE=CELL:+${escapeVCardPhone(page.whatsapp)}` : '',
    page.email ? `EMAIL:${escapeVCardText(page.email)}` : '',
    page.location ? `ADR;TYPE=WORK:;;${escapeVCardText(page.location)};;;;` : '',
    `URL:${url}`,
    page.bio ? `NOTE:${escapeVCardText(page.bio)}` : '',
    'END:VCARD',
  ].filter(Boolean);

  const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
  const objUrl = URL.createObjectURL(blob);
  triggerDownload(objUrl, `${page.username}.vcf`);
  setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
}
