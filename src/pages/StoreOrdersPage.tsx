import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ExternalLink, FileText, PackageCheck, Printer, RefreshCw, ShoppingBag } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';
import {
  getStoreOrderReceiptUrl,
  listOwnerStoreOrders,
  listUserPages,
  updateStoreOrderStatus,
} from '../lib/dataService';
import { SiratyPage, StoreOrder, StoreOrderStatus } from '../types/siraty';

const ORDER_STATUSES: StoreOrderStatus[] = [
  'new', 'awaiting_payment', 'paid', 'processing', 'shipped', 'completed', 'cancelled',
];

const orderCode = (number: number) => `SRT-${String(number).padStart(6, '0')}`;
const formatPrice = (value: number, isAr: boolean) =>
  new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  }).format(value);

export const StoreOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const BackArrow = isAr ? ArrowRight : ArrowLeft;
  const [pages, setPages] = useState<SiratyPage[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedPageId, setSelectedPageId] = useState('all');
  const [error, setError] = useState<string | null>(null);
  const [receiptUrls, setReceiptUrls] = useState<Record<string, string>>({});
  const [invoiceOrder, setInvoiceOrder] = useState<StoreOrder | null>(null);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const ownerPages = (await listUserPages(user.id, locale)).filter((page) => page.page_type === 'store');
      setPages(ownerPages);
      setOrders(await listOwnerStoreOrders(user.id, ownerPages.map((page) => page.id)));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : isAr ? 'تعذر تحميل طلبات المتجر.' : 'Could not load store orders.');
    } finally {
      setLoading(false);
    }
  }, [isAr, locale, user]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const visibleOrders = useMemo(
    () => selectedPageId === 'all' ? orders : orders.filter((order) => order.page_id === selectedPageId),
    [orders, selectedPageId]
  );
  const pageNames = useMemo(
    () => new Map(pages.map((page) => [page.id, page.display_name])),
    [pages]
  );
  const pendingCount = visibleOrders.filter((order) => order.status === 'new' || order.status === 'awaiting_payment').length;
  const completedTotal = visibleOrders
    .filter((order) => order.status === 'completed')
    .reduce((sum, order) => sum + order.total_amount, 0);

  const statusLabel = (status: StoreOrderStatus) => {
    const labels: Record<StoreOrderStatus, [string, string]> = {
      new: ['جديد', 'New'],
      awaiting_payment: ['بانتظار الدفع', 'Awaiting payment'],
      paid: ['تم الدفع', 'Paid'],
      processing: ['قيد التجهيز', 'Processing'],
      shipped: ['تم الشحن', 'Shipped'],
      completed: ['مكتمل', 'Completed'],
      cancelled: ['ملغي', 'Cancelled'],
    };
    return labels[status][isAr ? 0 : 1];
  };

  const updateStatus = async (order: StoreOrder, status: StoreOrderStatus) => {
    if (!user) return;
    setUpdatingId(order.id);
    setError(null);
    try {
      await updateStoreOrderStatus(user.id, order.id, status);
      setOrders((current) => current.map((item) =>
        item.id === order.id ? { ...item, status, updated_at: new Date().toISOString() } : item
      ));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : isAr ? 'تعذر تحديث حالة الطلب.' : 'Could not update order status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const createReceiptLink = async (order: StoreOrder) => {
    if (!user) return;
    setError(null);
    try {
      const url = await getStoreOrderReceiptUrl(user.id, order);
      if (!url) throw new Error(isAr ? 'لم يرفع العميل إيصالًا لهذا الطلب.' : 'No receipt was uploaded for this order.');
      setReceiptUrls((current) => ({ ...current, [order.id]: url }));
    } catch (receiptError) {
      setError(receiptError instanceof Error ? receiptError.message : isAr ? 'تعذر فتح إيصال التحويل.' : 'Could not open the receipt.');
    }
  };

  const printInvoice = (order: StoreOrder) => {
    setInvoiceOrder(order);
    window.setTimeout(() => window.print(), 80);
  };

  return (
    <main className="store-orders-screen dashboard-canvas min-h-[65vh] px-3 py-6 sm:px-6 sm:py-8 lg:px-8" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" aria-label={isAr ? 'العودة للوحة التحكم' : 'Back to dashboard'} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700">
              <BackArrow className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div>
              <p className="text-xs font-semibold text-emerald-800">{isAr ? 'منطقة صاحب المتجر' : 'Store owner workspace'}</p>
              <h1 className="text-2xl font-bold text-slate-950">{isAr ? 'طلبات المتجر' : 'Store orders'}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pages.length > 1 && (
              <label className="sr-only" htmlFor="store-orders-page-filter">{isAr ? 'تصفية حسب المتجر' : 'Filter by store'}</label>
            )}
            {pages.length > 1 && (
              <select id="store-orders-page-filter" value={selectedPageId} onChange={(event) => setSelectedPageId(event.target.value)} className="min-h-10 max-w-48 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800">
                <option value="all">{isAr ? 'كل المتاجر' : 'All stores'}</option>
                {pages.map((page) => <option key={page.id} value={page.id}>{page.display_name}</option>)}
              </select>
            )}
            <button type="button" onClick={() => void loadOrders()} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 disabled:opacity-50">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span className="hidden sm:inline">{isAr ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">{isAr ? 'كل الطلبات' : 'All orders'}</p>
            <p className="mt-1 text-2xl font-bold text-slate-950">{visibleOrders.length}</p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <p className="text-xs font-semibold text-amber-800">{isAr ? 'تحتاج متابعة' : 'Needs attention'}</p>
            <p className="mt-1 text-2xl font-bold text-amber-950">{pendingCount}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="text-xs font-semibold text-emerald-800">{isAr ? 'إجمالي الطلبات المكتملة' : 'Completed order total'}</p>
            <p className="mt-1 text-xl font-bold text-emerald-950">{formatPrice(completedTotal, isAr)}</p>
          </div>
        </div>

        {error && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}

        {loading ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500" role="status">{isAr ? 'جارٍ تحميل الطلبات…' : 'Loading orders…'}</p>
        ) : visibleOrders.length === 0 ? (
          <section className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-8 text-center sm:p-12">
            <ShoppingBag className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 font-bold text-slate-900">{isAr ? 'مفيش طلبات لسه' : 'No orders yet'}</h2>
            <p className="mt-1 text-sm text-slate-500">{isAr ? 'لما عميل يطلب منتجًا، هتلاقي تفاصيله هنا.' : 'When a customer orders, the details will appear here.'}</p>
            {pages[0] && <Link to={`/builder/${pages[0].id}`} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white">{isAr ? 'إدارة المنتجات' : 'Manage products'}</Link>}
          </section>
        ) : (
          <div className="space-y-3">
            {visibleOrders.map((order) => (
              <article key={order.id} className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p dir="ltr" className="font-mono text-sm font-bold text-slate-900">{orderCode(order.order_number)}</p>
                    <p className="mt-1 truncate text-sm font-semibold text-slate-700">{pageNames.get(order.page_id) || (isAr ? 'متجر' : 'Store')}</p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(order.created_at).toLocaleString(isAr ? 'ar-EG' : 'en-EG')}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor={`status-${order.id}`}>{isAr ? 'حالة الطلب' : 'Order status'}</label>
                    <select id={`status-${order.id}`} value={order.status} disabled={updatingId === order.id} onChange={(event) => void updateStatus(order, event.target.value as StoreOrderStatus)} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 disabled:opacity-50">
                      {ORDER_STATUSES.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
                    </select>
                    <button type="button" onClick={() => printInvoice(order)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                      <Printer className="h-4 w-4" aria-hidden="true" />{isAr ? 'الفاتورة' : 'Invoice'}
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-[minmax(0,1.3fr)_minmax(220px,.7fr)]">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-900">{isAr ? 'المنتجات' : 'Items'}</h2>
                    <ul className="mt-2 space-y-2">
                      {order.items.map((item) => (
                        <li key={item.id} className="flex min-w-0 items-start justify-between gap-3 text-sm">
                          <span className="min-w-0 break-words text-slate-700">{item.product_name} <span className="text-slate-500">× {item.quantity}</span></span>
                          <span dir="ltr" className="shrink-0 font-semibold text-slate-800">{formatPrice(item.line_total, isAr)}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 flex justify-between border-t border-slate-100 pt-3 text-sm font-extrabold text-slate-950">
                      <span>{isAr ? 'الإجمالي' : 'Total'}</span>
                      <span dir="ltr">{formatPrice(order.total_amount, isAr)}</span>
                    </p>
                  </div>
                  <div className="min-w-0 rounded-2xl bg-slate-50 p-3 text-sm">
                    <h2 className="font-bold text-slate-900">{order.customer_name}</h2>
                    <a dir="ltr" className="mt-1 block w-fit text-emerald-800 underline-offset-2 hover:underline" href={`tel:${order.customer_phone.replace(/[^\d+]/g, '')}`}>{order.customer_phone}</a>
                    {order.customer_email && <p dir="ltr" className="mt-1 break-all text-xs text-slate-600">{order.customer_email}</p>}
                    {order.shipping_address && <p className="mt-2 break-words text-xs leading-5 text-slate-600">{order.shipping_address}</p>}
                    {order.customer_note && <p className="mt-2 break-words text-xs leading-5 text-slate-600">{order.customer_note}</p>}
                    <p className="mt-3 text-xs font-semibold text-slate-700">
                      {order.payment_method === 'cash_on_delivery'
                        ? (isAr ? 'الدفع عند الاستلام' : 'Cash on delivery')
                        : order.payment_method === 'instapay' ? 'InstaPay' : 'Vodafone Cash'}
                    </p>
                    {order.payment_method !== 'cash_on_delivery' && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {order.receipt_uploaded_at ? (
                          receiptUrls[order.id] ? (
                            <a href={receiptUrls[order.id]} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700">
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />{isAr ? 'عرض الإيصال' : 'View receipt'}
                            </a>
                          ) : (
                            <button type="button" onClick={() => void createReceiptLink(order)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700">
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />{isAr ? 'فتح إيصال التحويل' : 'Open transfer receipt'}
                            </button>
                          )
                        ) : (
                          <span className="text-xs text-amber-800">{isAr ? 'لم يُرفع إيصال بعد' : 'No receipt uploaded'}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-6 flex items-start gap-2 rounded-2xl border border-slate-200 bg-white/70 p-3 text-xs leading-5 text-slate-500">
          <PackageCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {isAr ? 'الفواتير هنا ملخصات طلبات قابلة للطباعة، وليست فواتير ضريبية. يتم تسليم المنتجات الرقمية يدويًا من صاحب المتجر.' : 'These are printable order invoices, not tax invoices. Digital products are fulfilled manually by the store owner.'}
        </div>
      </div>

      <div className={`store-orders-print ${invoiceOrder ? 'store-orders-print--active' : ''}`} dir={isAr ? 'rtl' : 'ltr'}>
        {invoiceOrder && (
          <article className="mx-auto max-w-3xl p-8 text-slate-950">
            <header className="flex items-start justify-between border-b border-slate-300 pb-5">
              <div>
                <p className="text-sm font-semibold text-slate-500">SIRATY · {isAr ? 'فاتورة طلب' : 'ORDER INVOICE'}</p>
                <h1 className="mt-2 text-2xl font-bold">{pageNames.get(invoiceOrder.page_id) || (isAr ? 'متجر' : 'Store')}</h1>
              </div>
              <div className="text-end">
                <p dir="ltr" className="font-mono text-lg font-bold">{orderCode(invoiceOrder.order_number)}</p>
                <p className="mt-1 text-sm">{new Date(invoiceOrder.created_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-EG')}</p>
              </div>
            </header>
            <section className="mt-6 grid grid-cols-2 gap-6">
              <div>
                <h2 className="text-xs font-bold uppercase text-slate-500">{isAr ? 'العميل' : 'CUSTOMER'}</h2>
                <p className="mt-2 font-semibold">{invoiceOrder.customer_name}</p>
                <p dir="ltr" className="mt-1">{invoiceOrder.customer_phone}</p>
                {invoiceOrder.customer_email && <p dir="ltr" className="mt-1 break-all">{invoiceOrder.customer_email}</p>}
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase text-slate-500">{isAr ? 'التوصيل والدفع' : 'DELIVERY & PAYMENT'}</h2>
                <p className="mt-2">{invoiceOrder.shipping_address || (isAr ? 'لا يحتاج عنوان توصيل' : 'No delivery address required')}</p>
                <p className="mt-1">{invoiceOrder.payment_method === 'cash_on_delivery' ? (isAr ? 'الدفع عند الاستلام' : 'Cash on delivery') : invoiceOrder.payment_method === 'instapay' ? 'InstaPay' : 'Vodafone Cash'}</p>
              </div>
            </section>
            <table className="mt-8 w-full border-collapse text-sm">
              <thead><tr className="border-b border-slate-300 text-start"><th className="py-2 text-start">{isAr ? 'المنتج' : 'Item'}</th><th className="py-2 text-end">{isAr ? 'الكمية' : 'Qty'}</th><th className="py-2 text-end">{isAr ? 'سعر الوحدة' : 'Unit price'}</th><th className="py-2 text-end">{isAr ? 'الإجمالي' : 'Amount'}</th></tr></thead>
              <tbody>
                {invoiceOrder.items.map((item) => (
                  <tr key={item.id} className="border-b border-slate-200">
                    <td className="py-3">{item.product_name}</td>
                    <td className="py-3 text-end">{item.quantity}</td>
                    <td dir="ltr" className="py-3 text-end">{formatPrice(item.unit_price, isAr)}</td>
                    <td dir="ltr" className="py-3 text-end">{formatPrice(item.line_total, isAr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-5 flex justify-between border-t-2 border-slate-900 pt-4 text-lg font-extrabold">
              <span>{isAr ? 'الإجمالي المستحق' : 'Total due'}</span>
              <span dir="ltr">{formatPrice(invoiceOrder.total_amount, isAr)}</span>
            </p>
            <p className="mt-10 border-t border-slate-200 pt-3 text-xs text-slate-500">
              {isAr ? 'فاتورة طلب صادرة من المتجر. ليست مستندًا ضريبيًا.' : 'Order invoice issued by the store. This is not a tax document.'}
            </p>
          </article>
        )}
      </div>
    </main>
  );
};
