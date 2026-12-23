import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getPublicPageByUsername } from '../lib/dataService';
import { buildProfileUrl } from '../lib/supabase';
import { SiratyPage } from '../types/siraty';

export const NfcRedirectPage: React.FC = () => {
  const { username = '' } = useParams();
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    getPublicPageByUsername(username)
      .then((page: SiratyPage | null) => {
        if (!active || !page) {
          if (active) setError(true);
          return;
        }
        const profile = buildProfileUrl(page.username);
        let target = `${profile}?view=bio`;
        if (page.nfc_destination === 'cv') target = `${profile}?view=cv`;
        if (page.nfc_destination === 'whatsapp' && page.whatsapp) {
          target = `https://wa.me/${page.whatsapp.replace(/\D/g, '')}`;
        }
        if (page.nfc_destination === 'office') {
          target = page.nfc_destination_url?.trim() || page.website;
        }
        try {
          const url = new URL(target);
          if (!['https:', 'http:'].includes(url.protocol) || url.protocol === 'http:' && url.hostname !== 'localhost') {
            setError(true);
            return;
          }
          window.location.replace(url.href);
        } catch {
          setError(true);
        }
      })
      .catch(() => setError(true));
    return () => { active = false; };
  }, [username]);

  if (error) return <main className="grid min-h-[60vh] place-items-center p-6 text-center"><p>تعذر فتح الوجهة المطلوبة.</p></main>;
  return <main className="grid min-h-[60vh] place-items-center p-6 text-center" role="status"><p>جارٍ فتح الوجهة…</p></main>;
};
