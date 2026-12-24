import React, { useCallback, useEffect, useState } from 'react';
import { Image, Package, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../lib/i18n';
import { deleteStoreProduct, listStoreProducts, saveStoreProduct } from '../../lib/dataService';
import { SiratyPage, StoreProduct, StoreProductType } from '../../types/siraty';

interface StoreProductsTabProps {
  page: SiratyPage;
  onProductsChange?: (products: StoreProduct[]) => void;
}

interface ProductDraft {
  name: string;
  section_name: string;
  description: string;
  product_type: StoreProductType;
  price: string;
  image_url: string;
  is_active: boolean;
}

const EMPTY_DRAFT: ProductDraft = {
  name: '',
  section_name: 'المنتجات',
  description: '',
  product_type: 'physical',
  price: '',
  image_url: '',
  is_active: true,
};

export const StoreProductsTab: React.FC<StoreProductsTabProps> = ({ page, onProductsChange }) => {
  const { user } = useAuth();
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [draft, setDraft] = useState<ProductDraft>(() => ({
    ...EMPTY_DRAFT,
    section_name: isAr ? 'المنتجات' : 'Products',
  }));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listStoreProducts(page.id, true);
      setProducts(rows);
      onProductsChange?.(rows.filter((product) => product.is_active));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : isAr ? 'تعذر تحميل المنتجات.' : 'Could not load products.');
    } finally {
      setLoading(false);
    }
  }, [isAr, onProductsChange, page.id]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const editProduct = (product: StoreProduct) => {
    setEditingId(product.id);
    setDraft({
      name: product.name,
      section_name: product.section_name,
      description: product.description,
      product_type: product.product_type,
      price: String(product.price),
      image_url: product.image_url,
      is_active: product.is_active,
    });
    setNotice(null);
    setError(null);
  };

  const resetDraft = () => {
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    const price = Number(draft.price);
    if (!draft.name.trim() || !Number.isFinite(price) || price < 0) {
      setError(isAr ? 'أدخل اسم المنتج وسعرًا صحيحًا.' : 'Enter a product name and valid price.');
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await saveStoreProduct(user.id, {
        ...(editingId ? { id: editingId } : {}),
        page_id: page.id,
        name: draft.name,
        section_name: draft.section_name,
        description: draft.description,
        product_type: draft.product_type,
        price,
        image_url: draft.image_url,
        is_active: draft.is_active,
        position: editingId ? products.find((item) => item.id === editingId)?.position ?? products.length : products.length,
      });
      resetDraft();
      await loadProducts();
      setNotice(isAr ? 'تم حفظ المنتج.' : 'Product saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : isAr ? 'تعذر حفظ المنتج.' : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const toggleProduct = async (product: StoreProduct) => {
    if (!user) return;
    setError(null);
    try {
      await saveStoreProduct(user.id, { ...product, is_active: !product.is_active });
      await loadProducts();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : isAr ? 'تعذر تحديث المنتج.' : 'Could not update product.');
    }
  };

  const removeProduct = async (product: StoreProduct) => {
    if (!user || !window.confirm(isAr ? `حذف «${product.name}»؟` : `Delete "${product.name}"?`)) return;
    setError(null);
    try {
      await deleteStoreProduct(user.id, product);
      await loadProducts();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : isAr ? 'تعذر حذف المنتج.' : 'Could not delete product.');
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-700">{isAr ? 'كتالوج المتجر' : 'Store catalog'}</p>
            <h3 className="mt-1 text-lg font-bold text-slate-900">
              {editingId ? (isAr ? 'تعديل منتج' : 'Edit product') : (isAr ? 'أضف منتجًا' : 'Add a product')}
            </h3>
          </div>
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800">
            <Package className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>

        <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleSave}>
          <label className="text-xs font-semibold text-slate-700">
            {isAr ? 'اسم المنتج' : 'Product name'}
            <input
              required
              maxLength={120}
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            {isAr ? 'القسم' : 'Section'}
            <input
              required
              maxLength={80}
              value={draft.section_name}
              onChange={(event) => setDraft((current) => ({ ...current, section_name: event.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            {isAr ? 'السعر (ج.م)' : 'Price (EGP)'}
            <input
              required
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              inputMode="decimal"
              value={draft.price}
              onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            {isAr ? 'نوع المنتج' : 'Product type'}
            <select
              value={draft.product_type}
              onChange={(event) => setDraft((current) => ({ ...current, product_type: event.target.value as StoreProductType }))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900"
            >
              <option value="physical">{isAr ? 'مادي — يحتاج توصيل' : 'Physical — delivery required'}</option>
              <option value="digital">{isAr ? 'رقمي — تسليم يدوي من المتجر' : 'Digital — manual fulfillment by store'}</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            {isAr ? 'الوصف' : 'Description'}
            <textarea
              rows={3}
              maxLength={2000}
              value={draft.description}
              onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            {isAr ? 'رابط صورة عامة HTTPS (اختياري)' : 'Public HTTPS image URL (optional)'}
            <input
              type="url"
              inputMode="url"
              value={draft.image_url}
              onChange={(event) => setDraft((current) => ({ ...current, image_url: event.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900"
              placeholder="https://"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 sm:col-span-2">
            <input
              type="checkbox"
              checked={draft.is_active}
              onChange={(event) => setDraft((current) => ({ ...current, is_active: event.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700"
            />
            {isAr ? 'عرض المنتج في المتجر' : 'Show this product in the store'}
          </label>

          {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
          {notice && <p className="text-sm text-emerald-800 sm:col-span-2" role="status">{notice}</p>}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60">
              {editingId ? <Save className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
              {saving ? (isAr ? 'جارٍ الحفظ…' : 'Saving…') : editingId ? (isAr ? 'حفظ المنتج' : 'Save product') : (isAr ? 'إضافة المنتج' : 'Add product')}
            </button>
            {editingId && (
              <button type="button" onClick={resetDraft} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700">
                <X className="h-4 w-4" aria-hidden="true" />
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            )}
          </div>
        </form>
      </section>

      <section aria-labelledby="store-products-heading">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 id="store-products-heading" className="font-bold text-slate-900">
            {isAr ? `منتجاتك (${products.length})` : `Products (${products.length})`}
          </h3>
          <p className="text-xs text-slate-500">{isAr ? 'الأسعار بالجنيه المصري' : 'Prices in EGP'}</p>
        </div>
        {loading ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500" role="status">
            {isAr ? 'جارٍ تحميل المنتجات…' : 'Loading products…'}
          </p>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 text-center">
            <Image className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-slate-800">{isAr ? 'أضف أول منتج لقائمتك' : 'Add the first product to your catalog'}</p>
            <p className="mt-1 text-xs text-slate-500">{isAr ? 'المنتجات غير النشطة لا تظهر للزوار.' : 'Inactive products stay hidden from visitors.'}</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {products.map((product) => (
              <article key={product.id} className={`flex min-w-0 gap-3 rounded-2xl border bg-white p-3 ${product.is_active ? 'border-slate-200' : 'border-dashed border-slate-300 opacity-70'}`}>
                {product.image_url ? (
                  <img src={product.image_url} alt="" className="h-20 w-20 shrink-0 rounded-xl bg-slate-100 object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                    <Package className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">{product.name}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{product.section_name} · {product.product_type === 'physical' ? (isAr ? 'مادي' : 'Physical') : (isAr ? 'رقمي' : 'Digital')}</p>
                  <p className="mt-2 text-sm font-extrabold text-emerald-800">{product.price.toLocaleString(isAr ? 'ar-EG' : 'en-EG')} {isAr ? 'ج.م' : 'EGP'}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <button type="button" onClick={() => editProduct(product)} aria-label={isAr ? `تعديل ${product.name}` : `Edit ${product.name}`} className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700">
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />{isAr ? 'تعديل' : 'Edit'}
                    </button>
                    <button type="button" onClick={() => void toggleProduct(product)} className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700">
                      {product.is_active ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'إظهار' : 'Show')}
                    </button>
                    <button type="button" onClick={() => void removeProduct(product)} aria-label={isAr ? `حذف ${product.name}` : `Delete ${product.name}`} className="inline-flex h-9 items-center justify-center rounded-lg border border-red-100 px-2 text-red-700">
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
