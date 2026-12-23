import React, { useState } from 'react';
import { Code2, Facebook, Instagram, Linkedin } from 'lucide-react';
import { useI18n } from '../lib/i18n';

export const CREATOR_INFO = {
  name: 'Abdelrahman Mohamed Sayed Hassan',
  avatarUrl: 'https://github.com/abdoprogrammer2011.png?size=240',
  links: [
    {
      id: 'facebook',
      label: 'Facebook',
      url: 'https://www.facebook.com/its.abdelrahman.2/',
      icon: Facebook,
      className: 'hover:border-blue-500/50 hover:bg-blue-500/15 hover:text-blue-300',
    },
    {
      id: 'github',
      label: 'GitHub',
      url: 'https://github.com/abdoprogrammer2011/',
      icon: Code2,
      className: 'hover:border-slate-400/50 hover:bg-white/15 hover:text-white',
    },
    {
      id: 'instagram',
      label: 'Instagram',
      url: 'https://www.instagram.com/its.abdelrahman.1/',
      icon: Instagram,
      className: 'hover:border-pink-500/50 hover:bg-pink-500/15 hover:text-pink-300',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      url: 'https://www.linkedin.com/in/abdelrahman-mohamed-ellathy/',
      icon: Linkedin,
      className: 'hover:border-sky-400/50 hover:bg-sky-500/15 hover:text-sky-300',
    },
  ],
};

export const CreatorFooter: React.FC = () => {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const [imgError, setImgError] = useState(false);

  return (
    <footer className="no-print relative overflow-hidden border-t border-slate-800 bg-slate-950 text-slate-200">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 18% 20%, rgba(16,185,129,0.22), transparent 45%), radial-gradient(circle at 82% 80%, rgba(14,165,233,0.18), transparent 48%)',
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-md md:flex-row sm:p-6">
          {/* Creator Identity */}
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-start">
            <div className="relative shrink-0">
              <div className="rounded-full bg-gradient-to-tr from-emerald-500 via-teal-400 to-sky-400 p-[2.5px] shadow-lg shadow-emerald-500/20">
                {!imgError ? (
                  <img
                    src={CREATOR_INFO.avatarUrl}
                    alt={CREATOR_INFO.name}
                    onError={() => setImgError(true)}
                    className="h-16 w-16 rounded-full object-cover bg-slate-900"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-900 text-lg font-extrabold text-emerald-300">
                    AM
                  </div>
                )}
              </div>
              <span
                className="absolute bottom-0.5 end-0.5 h-3.5 w-3.5 rounded-full border-2 border-slate-950 bg-emerald-400"
                title={isAr ? 'مطور منصة سيرتي' : 'Siraty Creator'}
              />
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                {isAr ? 'تصميم وتطوير • Developed By' : 'Designed & Built By'}
              </p>
              <h3 dir="ltr" className="mt-0.5 text-base sm:text-lg font-extrabold text-white tracking-tight">
                {CREATOR_INFO.name}
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                {isAr ? 'مطور منصة سيرتي (Siraty)' : 'Creator of Siraty (سيرتي)'}
              </p>
            </div>
          </div>

          {/* Creator Social Links */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {CREATOR_INFO.links.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 text-xs font-bold text-slate-200 transition-all duration-200 hover:-translate-y-0.5 ${item.className}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
          <p>© 2026 سيرتي (Siraty) — {isAr ? 'جميع الحقوق محفوظة' : 'All rights reserved'}.</p>
          <p dir="ltr" className="font-mono text-slate-400">
            Siraty • Built by Abdelrahman Mohamed Sayed Hassan
          </p>
        </div>
      </div>
    </footer>
  );
};
