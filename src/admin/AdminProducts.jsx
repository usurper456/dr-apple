import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatNaira, categoryLabel } from '@/lib/products';
import { categories as fallbackCategories } from '@/data/categories';
import { useNoindex } from '@/hooks/useNoindex';
import { useNotify } from '@/admin/Notifications';
import { AutocompleteInput } from '@/admin/AutocompleteInput';
import { InfoTip } from '@/admin/InfoTip';
import { MAX_IMAGES, MAX_DESCRIPTION_CHARS, validateFiles, uploadImages } from '@/lib/uploads';
import { Search, Plus, Pencil, Trash2, X, ArrowLeft, ArrowRight, ImagePlus } from 'lucide-react';

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const EMPTY_FORM = {
  id: null,
  slug: '',
  name: '',
  brand: '',
  category: 'phones',
  price: '',
  condition: 'New',
  short_description: '',
  specs: '[]',
  existingImages: [],
  newFiles: [],
};

export function AdminProducts() {
  useNoindex();

  const { notifyError, notifySuccess } = useNotify();
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState(fallbackCategories.map((c) => ({ id: c.id, label: c.label })));
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [showDeleted, setShowDeleted] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    let query = supabase.from('products').select('*').order('created_at', { ascending: false });
    if (!showDeleted) {
      query = query.is('deleted_at', null);
    }
    const { data, error } = await query;
    if (error) {
      notifyError('Could not load products', 'Please try again in a moment.');
    } else {
      setProducts(data ?? []);
    }
    setLoading(false);
  }, [showDeleted, notifyError]);

  const loadTaxonomy = useCallback(async () => {
    const [brandsRes, categoriesRes] = await Promise.all([
      supabase.from('brands').select('name').order('name'),
      supabase.from('categories').select('slug, label').order('label'),
    ]);
    if (brandsRes.data) setBrands(brandsRes.data.map((b) => b.name));
    if (categoriesRes.data && categoriesRes.data.length > 0) {
      setCategories(categoriesRes.data.map((c) => ({ id: c.slug, label: c.label })));
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadTaxonomy();
  }, [loadTaxonomy]);

  const filtered = products.filter((p) => {
    const catOk = filterCategory === 'all' || p.category === filterCategory;
    const q = search.trim().toLowerCase();
    const searchOk = !q || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q);
    return catOk && searchOk;
  });

  const startEdit = (row) => {
    setEditing({
      id: row.id,
      slug: row.slug,
      name: row.name,
      brand: row.brand,
      category: row.category,
      price: String(row.price),
      condition: row.condition,
      short_description: row.short_description ?? '',
      specs: JSON.stringify(row.specs ?? [], null, 2),
      existingImages: row.images ?? [],
      newFiles: [],
    });
  };

  const startAdd = () => {
    setEditing({ ...EMPTY_FORM });
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);

    try {
      const slug = slugify(editing.slug || editing.name);
      if (!slug || !editing.name || !editing.brand || !editing.price) {
        throw new Error('Name, brand, and price are required.');
      }
      if (editing.short_description.length > MAX_DESCRIPTION_CHARS) {
        throw new Error(`The short description must be ${MAX_DESCRIPTION_CHARS} characters or fewer.`);
      }

      let specs;
      try {
        specs = JSON.parse(editing.specs);
      } catch {
        throw new Error('Specs must be valid JSON, e.g. [{"label":"Display","value":"6.3 inch"}]');
      }
      if (!Array.isArray(specs)) throw new Error('Specs must be a JSON array.');

      // Enforce brand/category existence (create them on the fly if new)
      const brandName = editing.brand.trim();
      if (brandName) {
        const { data: existingBrand } = await supabase
          .from('brands').select('name').eq('name', brandName).maybeSingle();
        if (!existingBrand) {
          const { error } = await supabase.from('brands').insert({ name: brandName });
          if (error) throw new Error(`Could not save the brand "${brandName}". ${error.message}`);
        }
      }

      const catId = slugify(editing.category);
      const knownCategory = categories.find((c) => c.id === catId);
      if (!knownCategory && editing.category.trim()) {
        const { error } = await supabase
          .from('categories')
          .insert({ slug: catId, label: editing.category.trim() });
        if (error) throw new Error(`Could not save the category "${editing.category}". ${error.message}`);
      }

      // Upload new images (append after existing ones)
      let allImages = [...editing.existingImages];
      if (editing.newFiles.length > 0) {
        const uploadErrors = validateFiles(editing.newFiles, editing.existingImages.length);
        if (uploadErrors.length > 0) throw new Error(uploadErrors[0]);
        const uploaded = await uploadImages(editing.newFiles, 'products', slug);
        allImages = [...allImages, ...uploaded];
      }
      if (allImages.length === 0) {
        throw new Error('Please add at least one product image.');
      }

      const payload = {
        slug,
        name: editing.name.trim(),
        brand: brandName,
        category: catId,
        price: Number(editing.price),
        condition: editing.condition,
        short_description: editing.short_description,
        specs,
        images: allImages,
        updated_at: new Date().toISOString(),
      };

      if (editing.id) {
        const { error } = await supabase.from('products').update(payload).eq('id', editing.id);
        if (error) throw error;
        notifySuccess('Product saved', `"${payload.name}" was updated successfully.`);
      } else {
        const { error } = await supabase.from('products').insert(payload);
        if (error) throw error;
        notifySuccess('Product created', `"${payload.name}" is now live on the shop.`);
      }

      setEditing(null);
      await loadProducts();
      await loadTaxonomy();
    } catch (err) {
      notifyError('Could not save the product', err.message || 'Please check the form and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSoftDelete = async (row) => {
    if (!window.confirm(`Remove "${row.name}" from the shop? You can restore it later.`)) return;
    const { error } = await supabase
      .from('products')
      .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', row.id);
    if (error) {
      notifyError('Could not remove the product', 'Please try again in a moment.');
    } else {
      notifySuccess('Product removed', `"${row.name}" is no longer shown in the shop.`);
      await loadProducts();
    }
  };

  const handleRestore = async (row) => {
    const { error } = await supabase
      .from('products')
      .update({ deleted_at: null, updated_at: new Date().toISOString() })
      .eq('id', row.id);
    if (error) {
      notifyError('Could not restore the product', 'Please try again in a moment.');
    } else {
      notifySuccess('Product restored', `"${row.name}" is back in the shop.`);
      await loadProducts();
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-ink">Products</h1>
        <button
          onClick={startAdd}
          className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          <Plus size={16} /> Add product
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products"
            className="w-full rounded-full border border-black/10 bg-white py-2 pl-9 pr-4 text-[13px] text-ink outline-none focus:border-accent"
          />
        </div>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="rounded-full border border-black/10 bg-white px-4 py-2 text-[13px] text-ink outline-none focus:border-accent"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-[13px] text-ink/70">
          <input
            type="checkbox"
            checked={showDeleted}
            onChange={(e) => setShowDeleted(e.target.checked)}
            className="rounded"
          />
          Show removed
        </label>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="h-5 w-5 animate-spin360 rounded-full border-2 border-ink/15 border-t-ink/70" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-[14px] text-ink/50">No products found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-black/5 text-ink/50">
                <tr>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Condition</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-black/[0.02]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {p.images?.[0] && (
                          <img src={p.images[0]} alt="" className="h-10 w-10 rounded-lg object-cover" />
                        )}
                        <div>
                          <div className="font-medium text-ink">{p.name}</div>
                          <div className="text-ink/45">{p.brand}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink/70">{categoryLabel(p.category)}</td>
                    <td className="px-4 py-3 font-semibold text-ink">{formatNaira(Number(p.price))}</td>
                    <td className="px-4 py-3 text-ink/70">{p.condition}</td>
                    <td className="px-4 py-3">
                      {p.deleted_at ? (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-600">Removed</span>
                      ) : (
                        <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-600">Active</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {p.deleted_at ? (
                          <button
                            onClick={() => handleRestore(p)}
                            className="rounded-lg px-2 py-1.5 text-[12px] text-accent hover:bg-accent-50"
                          >
                            Restore
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => startEdit(p)}
                              className="rounded-lg p-1.5 text-ink/60 hover:bg-black/5 hover:text-ink"
                              aria-label="Edit"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              onClick={() => handleSoftDelete(p)}
                              className="rounded-lg p-1.5 text-ink/60 hover:bg-red-50 hover:text-red-600"
                              aria-label="Remove"
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <ProductForm
          form={editing}
          setForm={setEditing}
          brands={brands}
          categories={categories}
          onSave={handleSave}
          onClose={() => setEditing(null)}
          saving={saving}
        />
      )}
    </div>
  );
}

function ProductForm({ form, setForm, brands, categories, onSave, onClose, saving }) {
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const addFiles = (fileList) => {
    const files = Array.from(fileList);
    const room = MAX_IMAGES - (form.existingImages.length + form.newFiles.length);
    if (files.length > room) {
      return `You can have ${MAX_IMAGES} images at most. Only ${room} more can be added.`;
    }
    const errors = validateFiles(files, form.existingImages.length + form.newFiles.length);
    if (errors.length > 0) return errors[0];
    update({ newFiles: [...form.newFiles, ...files] });
    return null;
  };

  const removeNewFile = (idx) => {
    update({ newFiles: form.newFiles.filter((_, i) => i !== idx) });
  };

  const removeExistingImage = (idx) => {
    update({ existingImages: form.existingImages.filter((_, i) => i !== idx) });
  };

  const moveImage = (list, setList, idx, dir) => {
    const next = [...list];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setList(next);
  };

  const allImages = [
    ...form.existingImages.map((url) => ({ url, isNew: false })),
    ...form.newFiles.map((f) => ({ url: URL.createObjectURL(f), isNew: true, file: f })),
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm">
      <div className="my-8 w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">
            {form.id ? 'Edit product' : 'Add product'}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink/50 hover:bg-black/5" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <Field label="Name">
            <input
              type="text"
              value={form.name}
              onChange={(e) => update({ name: e.target.value, ...(form.id ? {} : { slug: slugify(e.target.value) }) })}
              className="form-input"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Brand">
              <AutocompleteInput
                value={form.brand}
                onChange={(v) => update({ brand: v })}
                options={brands}
                placeholder="Start typing a brand..."
              />
            </Field>
            <Field label="Slug (URL)">
              <input
                type="text"
                value={form.slug}
                onChange={(e) => update({ slug: e.target.value })}
                className="form-input"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <AutocompleteInput
                value={form.category}
                onChange={(v) => update({ category: v })}
                options={categories}
                formatOption={(c) => c.label}
                placeholder="Start typing a category..."
              />
            </Field>
            <Field label="Condition" tip="New means the item is unopened and unused. Used means pre-owned — describe its exact state in the description so buyers know what to expect.">
              <select
                value={form.condition}
                onChange={(e) => update({ condition: e.target.value })}
                className="form-input"
              >
                <option value="New">New</option>
                <option value="Used">Used</option>
              </select>
            </Field>
          </div>

          <Field label="Price (₦)">
            <input
              type="number"
              value={form.price}
              onChange={(e) => update({ price: e.target.value })}
              className="form-input"
              placeholder="0"
              min="0"
            />
          </Field>

          <Field label="Short description">
            <textarea
              value={form.short_description}
              onChange={(e) => update({ short_description: e.target.value.slice(0, MAX_DESCRIPTION_CHARS) })}
              rows={3}
              className="form-input resize-none"
              placeholder="A short summary shown on the product page"
            />
            <span className={`mt-1 block text-right text-[11px] ${form.short_description.length >= MAX_DESCRIPTION_CHARS ? 'text-red-500' : 'text-ink/40'}`}>
              {form.short_description.length}/{MAX_DESCRIPTION_CHARS}
            </span>
          </Field>

          <Field label="Specs (JSON array)">
            <textarea
              value={form.specs}
              onChange={(e) => update({ specs: e.target.value })}
              rows={3}
              className="form-input resize-none font-mono text-[12px]"
              placeholder='[{"label":"Display","value":"6.3 inch OLED"}]'
            />
          </Field>

          <Field label={`Images (${allImages.length}/${MAX_IMAGES})`} tip="The first image is the main photo shown in the shop. Use the arrows to reorder. You can upload up to 6 images, each up to 8MB.">
            <div className="space-y-3">
              {allImages.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {allImages.map((img, i) => (
                    <div key={`${img.url}-${i}`} className="group relative overflow-hidden rounded-xl bg-[#f5f5f7]">
                      <img src={img.url} alt="" className="aspect-square w-full object-cover" />
                      {i === 0 && (
                        <span className="absolute left-1.5 top-1.5 rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                          Main
                        </span>
                      )}
                      <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-gradient-to-t from-black/60 to-transparent p-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => moveImage(form.existingImages, (v) => update({ existingImages: v }), i, -1)}
                          disabled={i === 0}
                          className="rounded-full bg-white/90 p-1 text-ink disabled:opacity-30"
                          aria-label="Move image left"
                        >
                          <ArrowLeft size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (img.isNew) {
                              const fileIdx = i - form.existingImages.length;
                              removeNewFile(fileIdx);
                            } else {
                              removeExistingImage(i);
                            }
                          }}
                          className="rounded-full bg-white/90 p-1 text-red-600"
                          aria-label="Remove image"
                        >
                          <X size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(form.existingImages, (v) => update({ existingImages: v }), i, 1)}
                          disabled={i === allImages.length - 1 || i === form.existingImages.length - 1}
                          className="rounded-full bg-white/90 p-1 text-ink disabled:opacity-30"
                          aria-label="Move image right"
                        >
                          <ArrowRight size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {allImages.length < MAX_IMAGES && (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-black/10 py-4 text-[13px] font-medium text-ink/60 transition-colors hover:border-accent hover:text-accent">
                  <ImagePlus size={16} />
                  Add images
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      const err = addFiles(e.target.files);
                      if (err) alert(err);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </Field>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-full px-5 py-2 text-[13px] font-medium text-ink/70 hover:bg-black/5"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving}
            className="rounded-full bg-accent px-5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children, tip }) {
  return (
    <label className="block">
      <span className="flex items-center gap-1 text-[12px] font-medium text-ink/60">
        {label}
        {tip && <InfoTip text={tip} label={`About ${label}`} />}
      </span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
