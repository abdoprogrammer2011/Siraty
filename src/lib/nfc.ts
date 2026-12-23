export type NfcPageMode = 'bio' | 'cv' | 'hybrid';

export function buildNfcTargetUrl(username: string, mode: NfcPageMode): string {
  const cleanUsername = username.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(cleanUsername)) {
    throw new Error('Invalid profile address');
  }
  // Dynamic redirect URL is independent of selected Bio/CV destination.
  if (mode === 'bio' || mode === 'cv' || mode === 'hybrid') {
    return validateNfcUrl(new URL(`/u/${encodeURIComponent(cleanUsername)}/nfc`, window.location.origin).href);
  }
  const origin = window.location.origin;
  const base = new URL(`/${encodeURIComponent(cleanUsername)}`, origin);
  if (mode === 'bio') base.searchParams.set('view', 'bio');
  if (mode === 'cv') base.searchParams.set('view', 'cv');
  return validateNfcUrl(base.href);
}

export function validateNfcUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid profile address');
  }
  const isDevSameOrigin =
    url.protocol === 'http:' &&
    typeof window !== 'undefined' &&
    url.origin === window.location.origin &&
    ['localhost', '127.0.0.1'].includes(url.hostname);
  if (!isDevSameOrigin && url.protocol !== 'https:') {
    throw new Error('Only secure profile addresses are supported');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Invalid address protocol');
  }
  if (url.username || url.password || url.hash) {
    throw new Error('Invalid profile address');
  }
  return url.href;
}

export function nfcErrorMessage(error: unknown, isAr: boolean): string {
  const name = error instanceof DOMException ? error.name : error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError') {
    return isAr ? 'تم رفض إذن الكتابة. اسمح بالاتصال وحاول مرة أخرى.' : 'Writing permission was denied. Allow NFC and try again.';
  }
  if (name === 'NotSupportedError') {
    return isAr ? 'هذه البطاقة للقراءة فقط أو غير مدعومة.' : 'This tag is read-only or unsupported.';
  }
  if (name === 'AbortError') {
    return isAr ? 'تم الإلغاء أو انتهت مهلة الانتظار.' : 'Cancelled or timed out.';
  }
  if (name === 'NetworkError') {
    return isAr ? 'تحركت البطاقة سريعًا. ثبتها بالقرب من الهاتف وحاول مرة أخرى.' : 'The tag moved too quickly. Hold it close and try again.';
  }
  return isAr ? 'تعذر كتابة البطاقة. تحقق من البطاقة وحاول مرة أخرى.' : 'Could not write the tag. Check the tag and try again.';
}
