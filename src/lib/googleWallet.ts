import { supabase } from './supabase';

export interface GoogleWalletPassResponse {
  saveUrl: string;
  expiresAt: string;
}

export async function createGoogleWalletSaveLink(
  pageId: string,
  canonicalUrl: string,
  action: 'create' | 'patch' = 'create'
): Promise<GoogleWalletPassResponse> {
  if (!supabase) throw new Error('تعذر تجهيز بطاقة المحفظة حاليًا');
  const { data, error } = await supabase.functions.invoke('google-wallet-pass', {
    body: { pageId, canonicalUrl, action },
  });
  if (error) throw new Error('تعذر تجهيز بطاقة المحفظة حاليًا');
  if (!data || typeof data.saveUrl !== 'string' || typeof data.expiresAt !== 'string') {
    throw new Error('تعذر فتح بطاقة المحفظة حاليًا');
  }
  if (!/^https:\/\/pay\.google\.com\/gp\/v\/save\/[A-Za-z0-9._~-]+$/.test(data.saveUrl)) {
    throw new Error('تعذر فتح بطاقة المحفظة حاليًا');
  }
  return data as GoogleWalletPassResponse;
}
