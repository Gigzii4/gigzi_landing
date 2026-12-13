import { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { PageHeader, PageBody, Spinner, ErrorState, EmptyState, card, primaryBtn, secondaryBtn } from '../../components/ui/PageShell';
import { PhotoOrInitials } from '../../components/ui/kit';
import { formatPrice } from '../../utils/format';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { createProduct, deleteProduct, listInventory, setProductStock, updateProduct } from '../../utils/artistApi';

const imageOf = (p) => p?.images?.[0]?.url || p?.image || null;
const EMPTY = { name: '', price: '', description: '', stockQuantity: '', image: null };

export default function Inventory() {
  const { token } = useAuthStore();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await listInventory(token));
    } catch (e) {
      setError(e?.message || 'Could not load your products');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleStock = async (p) => {
    const next = !p.inStock;
    setItems((list) => list.map((x) => (x._id === p._id ? { ...x, inStock: next } : x)));
    try {
      await setProductStock(token, p._id, next);
    } catch (e) {
      setItems((list) => list.map((x) => (x._id === p._id ? { ...x, inStock: !next } : x)));
      setToast(e.message);
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? Clients will no longer see it.`)) return;
    try {
      await deleteProduct(token, p._id);
      setItems((list) => list.filter((x) => x._id !== p._id));
      setToast('Product deleted');
    } catch (e) {
      setToast(e.message);
    }
  };

  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((p) => `${p.name} ${p.description || ''}`.toLowerCase().includes(q)) : items;

  return (
    <div className="min-h-screen bg-surface">
      <PageHeader
        title="Inventory"
        subtitle="Products you sell alongside your gigs"
        backTo="/artist/profile"
        right={
          <button type="button" onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-accent text-white font-bold px-4 py-2 text-sm shadow-glow hover:bg-accent-600">
            <Plus className="w-4 h-4" />Add
          </button>
        }
      />
      <PageBody>
        {loading ? (
          <Spinner label="Loading products…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products yet"
            text="Sell merch, prints or add-ons to your clients. Add your first product to get started."
            action={<button type="button" onClick={() => setEditing('new')} className={primaryBtn}><Plus className="w-4 h-4" />Add a product</button>}
          />
        ) : (
          <div className="space-y-4">
            <label className="flex items-center gap-2 rounded-full bg-white border border-line shadow-card px-4 py-2.5">
              <Search className="w-4 h-4 text-ink-soft" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search your products"
                className="flex-1 bg-transparent text-sm focus:outline-none"
              />
            </label>
            {shown.length === 0 ? (
              <p className="text-center text-sm text-ink-soft py-8">Nothing matches "{query}".</p>
            ) : (
              <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {shown.map((p) => (
                  <li key={p._id} className={`${card} overflow-hidden flex flex-col`}>
                    <div className="relative aspect-[4/3] bg-surface">
                      <PhotoOrInitials src={imageOf(p)} name={p.name} size={480} className="w-full h-full" textClass="text-3xl" />
                      {!p.inStock && (
                        <span className="absolute top-3 left-3 rounded-full bg-ink/80 text-white text-[11px] font-bold px-2.5 py-1">Out of stock</span>
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold text-ink leading-snug">{p.name}</p>
                        <p className="font-extrabold text-ink tabular-nums shrink-0">{formatPrice(p.price)}</p>
                      </div>
                      {p.description && <p className="text-sm text-ink-soft mt-1 line-clamp-2">{p.description}</p>}
                      <p className="text-xs text-ink-soft mt-1">{Number(p.stockQuantity) || 0} in stock</p>
                      <div className="mt-auto pt-4 flex items-center justify-between">
                        <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink cursor-pointer">
                          <span className="relative inline-flex">
                            <input type="checkbox" className="peer sr-only" checked={!!p.inStock} onChange={() => toggleStock(p)} />
                            <span className="w-10 h-6 rounded-full bg-line peer-checked:bg-brand-600 transition-colors" />
                            <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform peer-checked:translate-x-4" />
                          </span>
                          Available
                        </label>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => setEditing(p)} className="p-2 rounded-full hover:bg-surface text-ink" aria-label={`Edit ${p.name}`}>
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => remove(p)} className="p-2 rounded-full hover:bg-accent-50 text-accent-600" aria-label={`Delete ${p.name}`}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </PageBody>

      {editing && (
        <ProductSheet
          token={token}
          product={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setItems((list) => (isNew ? [saved, ...list] : list.map((x) => (x._id === saved._id ? { ...x, ...saved } : x))));
            setEditing(null);
            setToast(isNew ? 'Product added' : 'Changes saved');
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-[70] rounded-full bg-ink text-white text-sm font-semibold px-5 py-2.5 shadow-lift" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

function ProductSheet({ token, product, onClose, onSaved }) {
  const [form, setForm] = useState(() =>
    product
      ? {
          name: product.name || '',
          price: String(product.price ?? ''),
          description: product.description || '',
          stockQuantity: String(product.stockQuantity ?? ''),
          image: imageOf(product),
        }
      : EMPTY
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const pickImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return setErr('Please pick an image file.');
    if (file.size > 8 * 1024 * 1024) return setErr('Image must be under 8 MB.');
    setUploading(true);
    setErr('');
    try {
      const { url } = await uploadToCloudinary(file, 'ARTIST_PRODUCTS');
      setForm((f) => ({ ...f, image: url }));
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setUploading(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const price = Number(form.price);
    const stock = form.stockQuantity === '' ? 0 : Number(form.stockQuantity);
    if (!form.name.trim()) return setErr('Give your product a name.');
    if (!Number.isFinite(price) || price < 0) return setErr('Enter a valid price.');
    if (!Number.isInteger(stock) || stock < 0) return setErr('Stock must be a whole number.');
    const payload = {
      name: form.name.trim(),
      price,
      description: form.description.trim(),
      stockQuantity: stock,
      images: form.image ? [{ url: form.image, alt: form.name.trim() }] : [],
    };
    setSaving(true);
    setErr('');
    try {
      const saved = product ? await updateProduct(token, product._id, payload) : await createProduct(token, payload);
      onSaved({ ...(product || { inStock: true }), ...payload, ...(saved || {}) }, !product);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setSaving(false);
    }
  };

  const input = 'mt-1 w-full rounded-2xl border-2 border-line px-4 py-3 text-sm focus:border-brand-500 focus:outline-none';

  return (
    <div className="fixed inset-0 z-[60] bg-ink/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true">
      <form onSubmit={save} className="bg-white w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-4xl sm:rounded-4xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-ink">{product ? 'Edit product' : 'New product'}</h2>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-surface" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

        <div className="mt-4 flex items-center gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="relative w-24 h-24 rounded-3xl overflow-hidden bg-surface border-2 border-dashed border-line grid place-items-center shrink-0"
            aria-label="Upload product photo"
          >
            {form.image ? <img src={form.image} alt="" className="w-full h-full object-cover" /> : <ImagePlus className="w-7 h-7 text-ink-soft" />}
            {uploading && <span className="absolute inset-0 bg-white/70 grid place-items-center"><Loader2 className="w-6 h-6 animate-spin text-brand-600" /></span>}
          </button>
          <div className="text-sm">
            <p className="font-semibold text-ink">Product photo</p>
            <p className="text-ink-soft">Square photos look best.</p>
            {form.image && (
              <button type="button" onClick={() => setForm((f) => ({ ...f, image: null }))} className="mt-1 text-accent-600 font-bold">Remove</button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickImage} />
        </div>

        <label className="block mt-4 text-sm font-semibold text-ink">Name
          <input value={form.name} onChange={set('name')} maxLength={80} className={input} placeholder="e.g. Signed tour poster" />
        </label>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <label className="block text-sm font-semibold text-ink">Price (₹)
            <input value={form.price} onChange={set('price')} inputMode="decimal" className={input} placeholder="499" />
          </label>
          <label className="block text-sm font-semibold text-ink">Stock
            <input value={form.stockQuantity} onChange={set('stockQuantity')} inputMode="numeric" className={input} placeholder="10" />
          </label>
        </div>
        <label className="block mt-3 text-sm font-semibold text-ink">Description
          <textarea value={form.description} onChange={set('description')} rows={3} maxLength={500} className={`${input} resize-none`} placeholder="What's included?" />
        </label>

        {err && <p className="mt-3 text-sm text-accent-600">{err}</p>}
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} className={`${secondaryBtn} flex-1`}>Cancel</button>
          <button type="submit" disabled={saving || uploading} className={`${primaryBtn} flex-1 disabled:opacity-60`}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}{product ? 'Save' : 'Add product'}
          </button>
        </div>
      </form>
    </div>
  );
}
