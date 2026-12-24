import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Check,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import { SiratyPage, StoreOrderStatus, StorePaymentMethod, StoreProduct } from '../types/siraty';
import { createStoreOrder, uploadStoreOrderReceipt } from '../lib/dataService';

interface StorefrontProps {
  page: SiratyPage;
  products: StoreProduct[];
  preview?: boolean;
  productsLoading?: boolean;
  productsError?: string | null;
  onRetryProducts?: () => void;
}

interface CustomerDetails {
  name: string;
  phone: string;
  email: string;
  address: string;
  note: string;
  honeypot: string;
}

const EMPTY_CUSTOMER: CustomerDetails = {
  name: '',
  phone: '',
  email: '',
  address: '',
  note: '',
  honeypot: '',
};

const formatPrice = (value: number, isAr: boolean) =>
  new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  }).format(value);

const orderCode = (number: number) => `SRT-${String(number).padStart(6, '0')}`;

export const Storefront: React.FC<StorefrontProps> = ({
  page,
  products,
  preview = false,
  productsLoading = false,
  productsError = null,
  onRetryProducts,
}) => {
  const isAr = (page.default_locale || page.locale) === 'ar';
  const [cart, setCart] = useState<Record<string, number>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customer, setCustomer] = useState<CustomerDetails>(EMPTY_CUSTOMER);
  const [paymentMethod, setPaymentMethod] = useState<StorePaymentMethod>('cash_on_delivery');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<{
    orderNumber: number;
    total: number;
    status: StoreOrderStatus;
    receiptError: string | null;
  } | null>(null);

  const activeProducts = products.filter((product) => product.is_active);
  const cartItems = useMemo(
    () => activeProducts
      .filter((product) => (cart[product.id] || 0) > 0)
      .map((product) => ({ product, quantity: cart[product.id] })),
    [activeProducts, cart]
  );
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const needsAddress = cartItems.some((item) => item.product.product_type === 'physical');
  const availablePayments: StorePaymentMethod[] = [
    'cash_on_delivery',
    ...(page.instapay.trim() ? ['instapay' as const] : []),
    ...(page.vodafone_cash.trim() ? ['vodafone_cash' as const] : []),
  ];

  const sections = useMemo(() => {
    const groups = new Map<string, StoreProduct[]>();
    activeProducts.forEach((product) => {
      const section = product.section_name.trim() || (isAr ? 'المنتجات' : 'Products');
      groups.set(section, [...(groups.get(section) || []), product]);
    });
    return [...groups.entries()];
  }, [activeProducts, isAr]);

  if (page.maintenance) {
    return (
      <main className="grid min-h-[70vh] place-items-center bg-[#060a11] p-6 text-center text-white" dir={isAr ? 'rtl' : 'ltr'}>
        <section className="max-w-md rounded-3xl border border-white/10 bg-white/[0.05] p-8">
          <h1 className="text-xl font-bold">{isAr ? 'المتجر تحت التحديث' : 'The store is being updated'}</h1>
          <p className="mt-3 text-sm leading-7 text-slate-300">
            {page.maintenance_message || (isAr ? 'ارجع مرة أخرى بعد قليل.' : 'Please check back soon.')}
          </p>
        </section>
      </main>
    );
  }

  const setQuantity = (productId: string, value: number) => {
    setCart((current) => {
      const next = { ...current };
      if (value <= 0) delete next[productId];
      else next[productId] = Math.min(20, value);
      return next;
    });
  };

  const submitOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!cartItems.length) return;
    if (preview) {
      setCheckoutError(isAr ? 'المعاينة لا ترسل طلبات حقيقية.' : 'Preview mode does not place real orders.');
      return;
    }
    setSubmitting(true);
    setCheckoutError(null);
    try {
      const created = await createStoreOrder({
        page_id: page.id,
        items: cartItems.map(({ product, quantity }) => ({ product_id: product.id, quantity })),
        customer_name: customer.name,
        customer_phone: customer.phone,
        customer_email: customer.email,
        shipping_address: customer.address,
        customer_note: customer.note,
        payment_method: paymentMethod,
        honeypot: customer.honeypot,
      });

      let receiptError: string | null = null;
      if (paymentMethod !== 'cash_on_delivery') {
        if (!receipt) {
          receiptError = isAr ? 'الطلب اتسجل، لكن لازم ترفع صورة التحويل لإثبات الدفع.' : 'The order was placed, but upload your transfer receipt to confirm payment.';
        } else {
          try {
            await uploadStoreOrderReceipt(created.id, receipt);
          } catch (error) {
            receiptError = error instanceof Error ? error.message : isAr ? 'تعذر رفع صورة التحويل.' : 'Could not upload the transfer receipt.';
          }
        }
      }

      setCompletedOrder({
        orderNumber: created.order_number,
        total: created.total_amount,
        status: created.status,
        receiptError,
      });
      setCart({});
      setCustomer(EMPTY_CUSTOMER);
      setReceipt(null);
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : isAr ? 'تعذر تسجيل الطلب.' : 'Could not place the order.');
    } finally {
      setSubmitting(false);
    }
  };

  const checkoutDialog = checkoutOpen ? createPortal(
    <div
      className="modal-viewport-overlay fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) setCheckoutOpen(false);
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="store-checkout-title"
        dir={isAr ? 'rtl' : 'ltr'}
        className="max-h-[min(92dvh,860px)] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-white/15 bg-[#11151c] p-5 text-white shadow-2xl sm:rounded-3xl sm:p-6"
      >
        {completedOrder ? (
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
              <Check className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 id="store-checkout-title" className="mt-4 text-xl font-bold">{isAr ? 'طلبك وصل للمتجر' : 'Your order reached the store'}</h2>
            <p className="mt-2 text-sm text-slate-300">{isAr ? 'رقم الطلب' : 'Order number'}</p>
            <p dir="ltr" className="mt-1 font-mono text-lg font-bold text-emerald-200">{orderCode(completedOrder.orderNumber)}</p>
            <p className="mt-3 text-sm text-slate-300">{isAr ? 'الإجمالي' : 'Total'}: <strong className="text-white">{formatPrice(completedOrder.total, isAr)}</strong></p>
            {paymentMethod !== 'cash_on_delivery' && (
              <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-start">
                <p className="text-sm font-bold">{isAr ? 'حوّل المبلغ إلى' : 'Transfer the total to'}</p>
                <p className="mt-2 text-xs text-slate-300">{paymentMethod === 'instapay' ? 'InstaPay' : 'Vodafone Cash'}</p>
                <p dir="ltr" className="mt-1 break-all font-mono text-sm text-emerald-100">
                  {paymentMethod === 'instapay' ? page.instapay : page.vodafone_cash}
                </p>
                {completedOrder.receiptError ? (
                  <p className="mt-3 text-sm text-amber-200" role="alert">{completedOrder.receiptError}</p>
                ) : (
                  <p className="mt-3 text-xs text-emerald-200">{isAr ? 'وصل إيصال التحويل للمتجر، وسيتم تأكيد الطلب بعد مراجعته.' : 'The receipt reached the store. The seller will confirm the order after review.'}</p>
                )}
              </div>
            )}
            <button type="button" onClick={() => { setCompletedOrder(null); setCheckoutOpen(false); }} className="mt-6 min-h-11 w-full rounded-xl bg-white text-sm font-bold text-slate-900">
              {isAr ? 'العودة للمتجر' : 'Back to store'}
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="store-checkout-title" className="text-xl font-bold">{isAr ? 'إتمام الطلب' : 'Place your order'}</h2>
                <p className="mt-1 text-sm text-slate-400">{isAr ? `${cartCount} قطعة · ${formatPrice(cartTotal, true)}` : `${cartCount} item(s) · ${formatPrice(cartTotal, false)}`}</p>
              </div>
              <button type="button" onClick={() => setCheckoutOpen(false)} aria-label={isAr ? 'إغلاق' : 'Close'} className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={submitOrder} className="mt-5 space-y-3">
              <label className="block text-xs font-semibold text-slate-300">
                {isAr ? 'الاسم' : 'Name'}
                <input required maxLength={100} autoComplete="name" value={customer.name} onChange={(event) => setCustomer((current) => ({ ...current, name: event.target.value }))} className="mt-1.5 min-h-11 w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 text-sm text-white outline-none focus:border-emerald-300" />
              </label>
              <label className="block text-xs font-semibold text-slate-300">
                {isAr ? 'رقم الهاتف' : 'Phone'}
                <input required type="tel" maxLength={30} autoComplete="tel" value={customer.phone} onChange={(event) => setCustomer((current) => ({ ...current, phone: event.target.value }))} className="mt-1.5 min-h-11 w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 text-sm text-white outline-none focus:border-emerald-300" />
              </label>
              <label className="block text-xs font-semibold text-slate-300">
                {isAr ? 'البريد الإلكتروني (اختياري)' : 'Email (optional)'}
                <input type="email" maxLength={254} autoComplete="email" value={customer.email} onChange={(event) => setCustomer((current) => ({ ...current, email: event.target.value }))} className="mt-1.5 min-h-11 w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 text-sm text-white outline-none focus:border-emerald-300" />
              </label>
              {needsAddress && (
                <label className="block text-xs font-semibold text-slate-300">
                  {isAr ? 'عنوان التوصيل' : 'Delivery address'}
                  <textarea required maxLength={500} autoComplete="street-address" rows={2} value={customer.address} onChange={(event) => setCustomer((current) => ({ ...current, address: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-300" />
                </label>
              )}
              <label className="block text-xs font-semibold text-slate-300">
                {isAr ? 'ملاحظة للمتجر (اختياري)' : 'Note for the store (optional)'}
                <textarea maxLength={1000} rows={2} value={customer.note} onChange={(event) => setCustomer((current) => ({ ...current, note: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-300" />
              </label>
              <label aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
                Website
                <input tabIndex={-1} autoComplete="off" value={customer.honeypot} onChange={(event) => setCustomer((current) => ({ ...current, honeypot: event.target.value }))} />
              </label>

              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-slate-300">{isAr ? 'طريقة الدفع' : 'Payment method'}</legend>
                {availablePayments.map((method) => (
                  <label key={method} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-slate-100">
                    <input type="radio" name="store-payment" value={method} checked={paymentMethod === method} onChange={() => setPaymentMethod(method)} className="h-4 w-4 accent-emerald-400" />
                    {method === 'cash_on_delivery' ? (isAr ? 'الدفع عند الاستلام' : 'Cash on delivery') : method === 'instapay' ? 'InstaPay' : 'Vodafone Cash'}
                  </label>
                ))}
                <p className="rounded-xl border border-dashed border-white/10 px-3 py-2 text-xs text-slate-400">
                  {isAr ? 'الدفع بالبطاقة غير متاح حاليًا؛ لم يتم ربط بوابة دفع.' : 'Card payments are not enabled because no payment gateway is connected.'}
                </p>
              </fieldset>

              {paymentMethod !== 'cash_on_delivery' && (
                <label className="block text-xs font-semibold text-slate-300">
                  {isAr ? 'صورة إيصال التحويل' : 'Transfer receipt image'}
                  <input required type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setReceipt(event.target.files?.[0] || null)} className="mt-1.5 block min-h-11 w-full rounded-xl border border-white/10 bg-white/[0.06] p-2 text-xs text-slate-200 file:me-2 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:font-semibold file:text-white" />
                  <span className="mt-1 block font-normal text-slate-400">{isAr ? 'JPG أو PNG أو WebP، بحد أقصى 5 ميجابايت.' : 'JPG, PNG, or WebP, up to 5 MB.'}</span>
                </label>
              )}
              {checkoutError && <p className="text-sm text-red-300" role="alert">{checkoutError}</p>}
              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <span className="text-sm text-slate-300">{isAr ? 'الإجمالي' : 'Total'}</span>
                <strong className="text-lg">{formatPrice(cartTotal, isAr)}</strong>
              </div>
              <button type="submit" disabled={submitting || !cartItems.length} className="min-h-12 w-full rounded-xl bg-emerald-400 px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50">
                {submitting ? (isAr ? 'جارٍ إرسال الطلب…' : 'Sending order…') : (isAr ? 'تأكيد الطلب' : 'Confirm order')}
              </button>
            </form>
          </>
        )}
      </section>
    </div>,
    document.body
  ) : null;

  return (
    <main className="storefront-root relative isolate min-h-full overflow-x-clip bg-[#060a11] text-white" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_at_50%_0%,rgba(16,185,129,0.28),transparent_65%),radial-gradient(ellipse_at_90%_15%,rgba(56,189,248,0.16),transparent_55%)]" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 sm:pt-8">
        <header className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.055] p-5 shadow-[0_24px_70px_rgba(0,0,0,.24)] backdrop-blur-md sm:p-8">
          {page.cover_url && /^https:\/\//i.test(page.cover_url) && (
            <div className="absolute inset-0 bg-cover bg-center opacity-20" style={{ backgroundImage: `url("${page.cover_url.replace(/["\\]/g, '')}")` }} aria-hidden="true" />
          )}
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-400/15 via-transparent to-cyan-400/10" aria-hidden="true" />
          <div className="relative flex flex-col items-center text-center">
            <div className="rounded-full bg-gradient-to-br from-emerald-300 to-cyan-300 p-[3px] shadow-[0_0_38px_rgba(52,211,153,.3)]">
              {page.avatar_url && /^https:\/\//i.test(page.avatar_url) ? (
                <img src={page.avatar_url} alt="" className="h-20 w-20 rounded-full border-2 border-[#071019] object-cover sm:h-24 sm:w-24" />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#071019] bg-slate-900 text-2xl font-bold text-emerald-200 sm:h-24 sm:w-24">
                  {page.display_name.trim().slice(0, 1)}
                </span>
              )}
            </div>
            <p className="mt-4 text-xs font-semibold text-emerald-200">{isAr ? 'المتجر الرسمي' : 'Official store'}</p>
            <h1 className="mt-1 max-w-full break-words text-2xl font-extrabold tracking-tight sm:text-4xl">{page.display_name}</h1>
            {page.headline && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">{page.headline}</p>}
            {page.bio && <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400">{page.bio}</p>}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
              <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5">{activeProducts.length} {isAr ? 'منتج' : 'products'}</span>
              {page.location && <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5">{page.location}</span>}
              {page.phone && (
                <a href={`tel:${page.phone.replace(/[^\d+]/g, '')}`} className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5">
                  {isAr ? 'اتصل بالمتجر' : 'Call the store'}
                </a>
              )}
            </div>
          </div>
        </header>

        <section className="mt-8" aria-labelledby="store-products-title">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-300">{isAr ? 'تسوّق مباشرة' : 'Shop directly'}</p>
              <h2 id="store-products-title" className="mt-1 text-xl font-bold sm:text-2xl">{isAr ? 'المنتجات' : 'Products'}</h2>
            </div>
            {cartCount > 0 && (
              <button type="button" onClick={() => { setCompletedOrder(null); setCheckoutOpen(true); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-300 px-4 text-sm font-bold text-slate-950">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                {isAr ? `السلة · ${cartCount}` : `Cart · ${cartCount}`}
                <span dir="ltr">{formatPrice(cartTotal, isAr)}</span>
              </button>
            )}
          </div>

          {productsLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-busy="true">
              <span className="sr-only">{isAr ? 'جارٍ تحميل المنتجات' : 'Loading products'}</span>
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-72 animate-pulse rounded-3xl border border-white/10 bg-white/[0.04]" />
              ))}
            </div>
          ) : productsError ? (
            <div className="rounded-2xl border border-red-300/20 bg-red-300/5 p-4 text-sm text-red-200" role="alert">
              <p>{productsError}</p>
              {onRetryProducts && (
                <button type="button" onClick={onRetryProducts} className="mt-3 min-h-10 rounded-xl border border-red-200/20 px-3 font-semibold text-white">
                  {isAr ? 'أعد المحاولة' : 'Try again'}
                </button>
              )}
            </div>
          ) : sections.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.035] p-8 text-center text-sm text-slate-400">
              {preview
                ? (isAr ? 'أضف منتجات من تبويب المتجر لعرضها هنا.' : 'Add products in the Store tab to preview them here.')
                : (isAr ? 'المتجر يجهز منتجاته حاليًا. ارجع قريبًا.' : 'This store is preparing its catalog. Please check back soon.')}
            </div>
          ) : (
            sections.map(([sectionName, sectionProducts]) => (
              <div key={sectionName} className="mb-8">
                <h3 className="mb-3 text-base font-bold text-slate-100">{sectionName}</h3>
                <div className="storefront-products-grid grid grid-cols-1 gap-3">
                  {sectionProducts.map((product) => (
                    <article key={product.id} className="overflow-hidden rounded-3xl border border-white/10 bg-[#121821]/90 shadow-[0_14px_42px_rgba(0,0,0,.18)]">
                      {product.image_url && /^https:\/\//i.test(product.image_url) ? (
                        <img src={product.image_url} alt="" loading="lazy" className="h-44 w-full bg-slate-900 object-cover" />
                      ) : (
                        <div className="flex h-36 items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(16,185,129,.2),transparent_60%),#0c121a] text-emerald-200/70">
                          <Package className="h-9 w-9" aria-hidden="true" />
                        </div>
                      )}
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <h4 className="min-w-0 break-words font-bold text-white">{product.name}</h4>
                          <p dir="ltr" className="shrink-0 text-sm font-extrabold text-emerald-200">{formatPrice(product.price, isAr)}</p>
                        </div>
                        {product.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-400">{product.description}</p>}
                        {product.product_type === 'digital' && <p className="mt-2 text-xs text-cyan-200">{isAr ? 'منتج رقمي · التسليم من المتجر بعد مراجعة الطلب' : 'Digital · fulfilled by the seller after order review'}</p>}
                        <div className="mt-4 flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-500">{product.product_type === 'physical' ? (isAr ? 'توصيل متاح' : 'Delivery available') : (isAr ? 'تسليم رقمي' : 'Digital delivery')}</span>
                          <button type="button" onClick={() => setQuantity(product.id, (cart[product.id] || 0) + 1)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-300/30 bg-emerald-300/10 px-3 text-xs font-bold text-emerald-100 hover:bg-emerald-300/20">
                            <Plus className="h-4 w-4" aria-hidden="true" />{isAr ? 'أضف للسلة' : 'Add to cart'}
                          </button>
                        </div>
                        {(cart[product.id] || 0) > 0 && (
                          <div className="mt-3 flex items-center justify-end gap-3">
                            <button type="button" onClick={() => setQuantity(product.id, (cart[product.id] || 0) - 1)} aria-label={isAr ? `تقليل كمية ${product.name}` : `Decrease ${product.name} quantity`} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-200"><Minus className="h-4 w-4" aria-hidden="true" /></button>
                            <span className="min-w-6 text-center text-sm font-bold" aria-live="polite">{cart[product.id]}</span>
                            <button type="button" onClick={() => setQuantity(product.id, (cart[product.id] || 0) + 1)} aria-label={isAr ? `زيادة كمية ${product.name}` : `Increase ${product.name} quantity`} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-200"><Plus className="h-4 w-4" aria-hidden="true" /></button>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>

        <footer className="mt-10 border-t border-white/10 pt-4 text-center text-xs text-slate-500">
          {isAr ? 'الدفع والتحويلات تتم مباشرة مع صاحب المتجر.' : 'Payments and transfers are handled directly with the store owner.'}
          <a href={`/${page.username}`} className="ms-2 inline-flex items-center gap-1 text-slate-300 hover:text-white">
            {isAr ? 'رابط المتجر' : 'Store link'}<ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </a>
        </footer>
      </div>

      {checkoutDialog}
    </main>
  );
};
