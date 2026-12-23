import { supabase } from './supabase';

export interface AppleWalletPassResponse {
  pkpassBase64: string;
  fileName: string;
}

export async function requestAppleWalletPass(pageId: string, canonicalUrl: string): Promise<AppleWalletPassResponse> {
  if (!supabase) throw new Error('بطاقة المحفظة غير متاحة حاليًا');
  const { data, error } = await supabase.functions.invoke('apple-wallet-pass', {
    body: { pageId, canonicalUrl },
  });
  if (error) throw new Error('بطاقة المحفظة غير متاحة حاليًا');
  if (!data || typeof data.pkpassBase64 !== 'string' || typeof data.fileName !== 'string') {
    throw new Error('بطاقة المحفظة غير متاحة حاليًا');
  }
  if (!data.fileName.endsWith('.pkpass') || !/^[A-Za-z0-9_.-]+$/.test(data.fileName)) {
    throw new Error('Invalid wallet pass response');
  }
  return data as AppleWalletPassResponse;
}

export function downloadPkpass(base64: string, fileName: string): void {
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const blob = new Blob([bytes], { type: 'application/vnd.apple.pkpass' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
