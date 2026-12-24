import React from 'react';
import { useI18n } from '../lib/i18n';

export const CreatorFooter: React.FC = () => {
  const { locale } = useI18n();
  const isAr = locale === 'ar';

  return (
    <footer className="no-print border-t border-slate-200/80 bg-white/80 text-slate-500">
      <div
        className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 py-2.5 text-[11px] sm:justify-between sm:px-6"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <p>
          © 2026 سيرتي (Siraty) — {isAr ? 'جميع الحقوق محفوظة' : 'All rights reserved'}.
        </p>
        <p className="flex items-center gap-1">
          <span>{isAr ? 'تصميم وتطوير' : 'Designed & built by'}</span>
          <a
            href="https://siraty-five.vercel.app/abdelrahman"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-slate-700 underline-offset-2 hover:underline"
          >
            عبد الرحمن محمد
          </a>
        </p>
      </div>
    </footer>
  );
};
