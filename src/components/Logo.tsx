import React from 'react';
import { useI18n } from '../lib/i18n';

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ compact = false, className = '' }) => {
  const { locale } = useI18n();
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="18" fill="#087f5b" />
        <rect x="18" y="18" width="28" height="6" rx="3" fill="#ffffff" />
        <rect x="18" y="29" width="20" height="6" rx="3" fill="#ffffff" fillOpacity="0.92" />
        <rect x="18" y="40" width="13" height="6" rx="3" fill="#ffffff" fillOpacity="0.85" />
        <circle cx="44" cy="43" r="6" fill="#fde68a" />
      </svg>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-lg font-semibold text-slate-900">
            {locale === 'ar' ? 'سيرتي' : 'Siraty'}
          </span>
          <span className="text-[11px] font-medium text-emerald-700">
            {locale === 'ar' ? 'Siraty' : 'سيرتي'}
          </span>
        </span>
      )}
    </span>
  );
};
