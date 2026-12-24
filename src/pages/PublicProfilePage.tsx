import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Ban } from 'lucide-react';
import { Locale, SiratyPage, StoreProduct } from '../types/siraty';
import { getPublicPageByUsername, listStoreProducts, recordPageEvent } from '../lib/dataService';
import { useI18n } from '../lib/i18n';
import { PublicProfileView } from '../components/PublicProfileView';
import { Storefront } from '../components/Storefront';
const ShareCardModal = lazy(() => import('../components/ShareCardModal').then((module) => ({ default: module.ShareCardModal })));

const trackProfileEvent = (
  pageId: string,
  eventType: Parameters<typeof recordPageEvent>[1],
  targetId?: string
) => {
  void recordPageEvent(pageId, eventType, targetId);
};

export const PublicProfilePage: React.FC = () => {
  const { username = '' } = useParams();
  const { t, locale } = useI18n();
  const isAr = locale === 'ar';
  const [page, setPage] = useState<SiratyPage | null>(null);
  const [storeProducts, setStoreProducts] = useState<StoreProduct[]>([]);
  const [storeProductsLoading, setStoreProductsLoading] = useState(false);
  const [storeProductsError, setStoreProductsError] = useState(false);
  const [storeProductsReload, setStoreProductsReload] = useState(0);
  const [displayLocale, setDisplayLocale] = useState<Locale>('ar');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    setStoreProducts([]);
    setStoreProductsError(false);
    getPublicPageByUsername(username)
      .then((found) => {
        if (!active) return;
        setStoreProductsLoading(found?.page_type === 'store');
        setPage(found);
        if (found && !found.is_banned) {
          setDisplayLocale(found.language_mode === 'bilingual'
            ? (found.default_locale || found.locale)
            : found.language_mode === 'en'
              ? 'en'
              : 'ar');
          document.title = `${found.display_name} | سيرتي Siraty`;
          trackProfileEvent(found.id, 'view');
        }
      })
      .catch(() => {
        if (active) {
          setPage(null);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [username]);

  useEffect(() => {
    if (!page || page.page_type !== 'store') {
      setStoreProducts([]);
      setStoreProductsLoading(false);
      setStoreProductsError(false);
      return;
    }

    let active = true;
    setStoreProductsLoading(true);
    setStoreProductsError(false);
    listStoreProducts(page.id)
      .then((products) => {
        if (active) setStoreProducts(products);
      })
      .catch(() => {
        if (active) setStoreProductsError(true);
      })
      .finally(() => {
        if (active) setStoreProductsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page?.id, page?.page_type, storeProductsReload]);

  if (loading) {
    return (
      <div className="min-h-[75vh] bg-slate-50 px-4 py-8 sm:px-6" role="status" aria-busy="true">
        <span className="sr-only">{isAr ? 'جارٍ تحميل الصفحة' : 'Loading profile'}</span>
        <div className="mx-auto grid max-w-[1200px] gap-5 md:grid-cols-[280px_minmax(0,1fr)] lg:grid-cols-[360px_minmax(0,1fr)]">
          <div className="h-[520px] animate-pulse rounded-3xl border border-slate-200 bg-white/70" />
          <div className="space-y-4">
            <div className="h-14 animate-pulse rounded-2xl bg-white/70" />
            <div className="h-80 animate-pulse rounded-3xl border border-slate-200 bg-white/70" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <main className="flex min-h-[75vh] flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm" role="alert">
          <h1 className="text-xl font-semibold text-slate-900">
            {isAr ? 'تعذر تحميل الصفحة' : 'Page could not be loaded'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {isAr ? 'تحقق من اتصالك بالإنترنت وحاول مرة أخرى.' : 'Check your internet connection and try again.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            {isAr ? 'إعادة المحاولة' : 'Try again'}
          </button>
        </div>
      </main>
    );
  }

  if (!page) {
    return (
      <main className="flex min-h-[75vh] flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-5xl font-extrabold text-emerald-600 mb-3">404</p>
          <h1 className="text-xl font-extrabold text-slate-900">{t.notFoundTitle}</h1>
          <p className="mt-2 text-sm text-slate-600">{t.notFoundDesc}</p>
          <Link
            to="/"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-700"
          >
            <span>{t.backHome}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </main>
    );
  }

  if (page.is_banned) {
    return (
      <main className="flex min-h-[75vh] flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="max-w-md rounded-3xl border border-red-200 bg-white p-8 shadow-lg">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-600">
            <Ban className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {isAr ? 'تم إيقاف وحظر هذه الصفحة' : 'This Page Has Been Suspended'}
          </h1>
          <p dir="ltr" className="mt-1 font-mono text-xs text-slate-500">/{page.username}</p>
          {page.ban_reason && (
            <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-semibold text-red-700">
              {isAr ? `السبب: ${page.ban_reason}` : `Reason: ${page.ban_reason}`}
            </div>
          )}
          <Link
            to="/"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800"
          >
            <span>{t.backHome}</span>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <>
      {page.page_type === 'store' ? (
        <Storefront
          page={page}
          products={storeProducts}
          productsLoading={storeProductsLoading}
          productsError={storeProductsError ? (isAr ? 'تعذر تحميل المنتجات حاليًا.' : 'Products could not be loaded right now.') : null}
          onRetryProducts={() => setStoreProductsReload((current) => current + 1)}
        />
      ) : (
        <PublicProfileView
          page={page}
          displayLocale={displayLocale}
          onDisplayLocaleChange={setDisplayLocale}
          onOpenShare={() => setShareOpen(true)}
          onLinkClick={(linkId, platform) => {
            trackProfileEvent(page.id, platform === 'whatsapp' ? 'whatsapp' : 'click', linkId);
          }}
          onActionEvent={(ev) => {
            trackProfileEvent(page.id, ev);
          }}
        />
      )}
      {shareOpen && page.page_type !== 'store' && (
        <Suspense fallback={null}>
          <ShareCardModal page={page} locale={displayLocale} open onClose={() => setShareOpen(false)} />
        </Suspense>
      )}
    </>
  );
};
