import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-anon-public-key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
      },
    })
  : null;

export function getPublicSiteUrl(): string {
  if (typeof window !== 'undefined') return window.location.origin.replace(/\/+$/, '');
  const envUrl = ((import.meta.env.PUBLIC_SITE_URL || import.meta.env.SITE_URL || import.meta.env.VITE_SITE_URL) || '').trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  return 'https://siraty.app';
}

export function buildProfileUrl(username: string): string {
  return `${getPublicSiteUrl()}/${encodeURIComponent(username)}`;
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);

async function prepareAvatar(file: File): Promise<{ blob: Blob; dataUrl: string }> {
  if (!AVATAR_MIME_TYPES.has(file.type)) {
    throw new Error('Choose a JPEG, PNG, WebP, AVIF, or GIF image');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Avatar images must be 5 MB or smaller');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Invalid image file'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        if (img.width * img.height > 40_000_000) {
          reject(new Error('Image dimensions are too large to process'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const canvas = document.createElement('canvas');
        canvas.width = 400;
        canvas.height = 400;
        const ctx = canvas.getContext('2d');
        if (!ctx || minSide === 0) {
          reject(new Error('Could not process image'));
          return;
        }

        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 400, 400);

        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
          canvas.toBlob((blob) => {
            if (!blob) {
              reject(new Error('Could not process image'));
              return;
            }
            resolve({ blob, dataUrl });
          }, 'image/jpeg', 0.86);
        } catch {
          reject(new Error('Could not process image'));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Upload an avatar image to Supabase Storage bucket `siraty-assets`.
 * Falls back to compressed base64 Data URL when in local preview mode.
 */
export async function uploadAvatarImage(file: File, userId: string): Promise<string> {
  const { blob, dataUrl } = await prepareAvatar(file);

  if (supabase && isSupabaseConfigured) {
    const path = `${userId}/avatar-${Date.now()}.jpg`;
    const { error } = await supabase.storage
      .from('siraty-assets')
      .upload(path, blob, { upsert: true, contentType: 'image/jpeg' });

    if (error) throw new Error(`Failed to upload image: ${error.message}`);
    const { data } = supabase.storage.from('siraty-assets').getPublicUrl(path);
    return data.publicUrl;
  }

  return dataUrl;
}
