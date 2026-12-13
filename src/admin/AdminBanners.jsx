import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useNoindex } from '@/hooks/useNoindex';
import { useNotify } from '@/admin/Notifications';
import { MAX_BANNERS, MIN_BANNERS, validateFiles, uploadImages } from '@/lib/uploads';
import { X, Upload, ArrowUp, ArrowDown, Trash2, Plus, Pencil } from 'lucide-react';

export function AdminBanners() {
  useNoindex();
  const { notifyError, notifySuccess } = useNotify();
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    const { data } = await supabase.from('banners').select('*').order('sort_order', { ascending: true });
    setBanners(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    supabase
      .from('products')
      .select('slug, name')
      .is('deleted_at', null)
      .order('name')
      .then(({ data }) => setProducts(data ?? []));
  }, []);

  const atMax = banners.length >= MAX_BANNERS;
  const atMin = banners.length <= MIN_BANNERS;

  const startEdit = (banner) => {
    setEditing({
      id: banner.id,
      title: banner.title,
      subtitle: banner.subtitle ?? '',
      image_url: banner.image_url,
      imageFile: null,
      imagePreview: banner.image_url,
      cta_product_slug: banner.cta_product_slug ?? '',
    });
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      if (!editing.title.trim()) {
        throw new Error('A title is required.');
      }
      if (!editing.imageFile && !editing.image_url) {
        throw new Error('An image is required.');
      }
      let imageUrl = editing.image_url;
      if (editing.imageFile) {
        [imageUrl] = await uploadImages([editing.imageFile], 'banners', 'banners');
      }
      const payload = {
        title: editing.title.trim(),
        subtitle: editing.subtitle.trim() || null,
        image_url: imageUrl,
        cta_product_slug: editing.cta_product_slug || null,
      };
      const { error } = editing.id
        ? await supabase.from('banners').update(payload).eq('id', editing.id)
        : await supabase.from('banners').insert({ ...payload, sort_order: banners.length });
      if (error) throw error;
      notifySuccess(
        editing.id ? 'Banner saved' : 'Banner added',
        `"${payload.title}" is now on the homepage.`
      );
      setEditing(null);
      await refresh();
    } catch (err) {
      notifyError('Could not save the banner', err.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (banner) => {
    if (atMin) {
      notifyError(
        'Cannot delete banner',
        `A minimum of ${MIN_BANNERS} banners is required. Add another banner first if you want to remove this one.`
      );
      return;
    }
    if (!window.confirm(`Delete the "${banner.title}" banner? This cannot be undone.`)) return;
    const { error } = await supabase.from('banners').delete().eq('id', banner.id);
    if (error) {
      notifyError('Could not delete the banner', 'Please try again in a moment.');
    } else {
      notifySuccess('Banner deleted', `"${banner.title}" has been removed.`);
      await refresh();
    }
  };

  const moveBanner = async (idx, dir) => {
    const next = [...banners];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setBanners(next); // optimistic
    const updates = next.map((b, i) =>
      supabase.from('banners').update({ sort_order: i }).eq('id', b.id)
    );
    const results = await Promise.all(updates);
    if (results.some((r) => r.error)) {
      notifyError('Could not reorder banners', 'Please try again.');
      await refresh();
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink">Banners</h1>
          <p className="mt-0.5 text-[13px] text-ink/50">
            Homepage slideshow. Between {MIN_BANNERS} and {MAX_BANNERS} banners.
          </p>
        </div>
        <button
          onClick={() => setEditing({ title: '', subtitle: '', imageFile: null, imagePreview: '', cta_product_slug: '' })}
          disabled={atMax}
          className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus size={16} /> Add banner
        </button>
      </div>

      {atMax && (
        <p className="mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-[13px] text-amber-700">
          You have reached the maximum of {MAX_BANNERS} banners. Delete one to add another.
        </p>
      )}

      <div className="mt-5 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl bg-white py-16 shadow-sm">
            <div className="h-5 w-5 animate-spin360 rounded-full border-2 border-ink/15 border-t-ink/70" />
          </div>
        ) : (
          banners.map((b, i) => (
            <div key={b.id} className="flex items-center gap-4 rounded-2xl bg-white p-3 shadow-sm">
              <div className="flex flex-col gap-1">
                <button onClick={() => moveBanner(i, -1)} disabled={i === 0} className="rounded p-0.5 text-ink/40 hover:text-ink disabled:opacity-20" aria-label="Move up">
                  <ArrowUp size={14} />
                </button>
                <button onClick={() => moveBanner(i, 1)} disabled={i === banners.length - 1} className="rounded p-0.5 text-ink/40 hover:text-ink disabled:opacity-20" aria-label="Move down">
                  <ArrowDown size={14} />
                </button>
              </div>
              <img src={b.image_url} alt="" className="h-14 w-24 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-ink">{b.title}</p>
                {b.subtitle && <p className="truncate text-[12px] text-ink/50">{b.subtitle}</p>}
                {b.cta_product_slug && (
                  <p className="mt-0.5 text-[11px] text-accent">Links to: {b.cta_product_slug}</p>
                )}
              </div>
              <button
                onClick={() => startEdit(b)}
                className="rounded-lg p-2 text-ink/60 transition-colors hover:bg-black/5 hover:text-ink"
                aria-label={`Edit banner ${b.title}`}
              >
                <Pencil size={15} />
              </button>
              <button
                onClick={() => handleDelete(b)}
                disabled={atMin}
                className="rounded-lg p-2 text-ink/50 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                aria-label={`Delete banner ${b.title}`}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>

      {editing && (
        <BannerForm
          form={editing}
          setForm={setEditing}
          products={products}
          onSave={handleSave}
          onClose={() => setEditing(null)}
          onValidationError={(msg) => notifyError('Check the banner image', msg)}
          saving={saving}
        />
      )}
    </div>
  );
}

function BannerForm({ form, setForm, products, onSave, onClose, onValidationError, saving }) {
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const errors = validateFiles([file], 0);
    if (errors.length > 0) {
      update({ imageFile: null });
      onValidationError(errors[0]);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => update({ imageFile: file, imagePreview: reader.result });
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm">
      <div className="my-8 w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">{form.id ? 'Edit banner' : 'Add banner'}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink/50 hover:bg-black/5" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <Field label="Title">
            <input
              type="text"
              value={form.title}
              onChange={(e) => update({ title: e.target.value })}
              className="form-input"
              placeholder="e.g. iPhone 18"
            />
          </Field>

          <Field label="Subtitle (optional)">
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) => update({ subtitle: e.target.value })}
              className="form-input"
              placeholder="e.g. Now in stock."
            />
          </Field>

          <Field label="Banner image">
            <div className="space-y-2">
              {form.imagePreview && (
                <div className="overflow-hidden rounded-xl bg-[#f5f5f7]">
                  <img src={form.imagePreview} alt="Banner preview" className="aspect-video w-full object-cover" />
                </div>
              )}
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-black/10 py-3 text-[13px] font-medium text-ink/60 transition-colors hover:border-accent hover:text-accent">
                <Upload size={15} />
                {form.imagePreview ? 'Change image' : 'Choose image'}
                <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
              </label>
            </div>
          </Field>

          <Field label="Links to product (button)">
            <select
              value={form.cta_product_slug}
              onChange={(e) => update({ cta_product_slug: e.target.value })}
              className="form-input"
            >
              <option value="">No link</option>
              {products.map((p) => (
                <option key={p.slug} value={p.slug}>{p.name}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-full px-5 py-2 text-[13px] font-medium text-ink/70 hover:bg-black/5">
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving || !form.title || (!form.imageFile && !form.image_url)}
            className="rounded-full bg-accent px-5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Save banner'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-[12px] font-medium text-ink/60">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
