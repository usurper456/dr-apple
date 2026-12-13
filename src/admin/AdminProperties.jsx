import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { PROPERTY_TYPES, formatNaira } from '@/lib/properties';
import { useNoindex } from '@/hooks/useNoindex';
import { useNotify } from '@/admin/Notifications';
import { InfoTip } from '@/admin/InfoTip';
import { MAX_IMAGES, validateFiles, uploadImages } from '@/lib/uploads';
import { Plus, Pencil, Trash2, X, ArrowLeft, ArrowRight, ImagePlus } from 'lucide-react';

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
  title: '',
  location: '',
  price: '',
  property_type: PROPERTY_TYPES[0],
  description: '',
  existingImages: [],
  newFiles: [],
  available: true,
};

export function AdminProperties() {
  useNoindex();
  const { notifyError, notifySuccess } = useNotify();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('properties')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      notifyError('Could not load properties', 'Please try again in a moment.');
    } else {
      setProperties(data ?? []);
    }
    setLoading(false);
  }, [notifyError]);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = (row) => {
    setEditing({
      id: row.id,
      slug: row.slug,
      title: row.title,
      location: row.location,
      price: String(row.price),
      property_type: row.property_type,
      description: row.description ?? '',
      existingImages: row.images ?? [],
      newFiles: [],
      available: row.available,
    });
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const slug = slugify(editing.slug || editing.title);
      if (!slug || !editing.title.trim() || !editing.location.trim() || !editing.price) {
        throw new Error('Title, location, and price are required.');
      }
      let allImages = [...editing.existingImages];
      if (editing.newFiles.length > 0) {
        const uploadErrors = validateFiles(editing.newFiles, editing.existingImages.length);
        if (uploadErrors.length > 0) throw new Error(uploadErrors[0]);
        const uploaded = await uploadImages(editing.newFiles, 'homes', slug);
        allImages = [...allImages, ...uploaded];
      }
      if (allImages.length === 0) {
        throw new Error('Please add at least one property image.');
      }
      const payload = {
        slug,
        title: editing.title.trim(),
        location: editing.location.trim(),
        price: Number(editing.price),
        property_type: editing.property_type,
        description: editing.description.trim() || null,
        images: allImages,
        available: editing.available,
        updated_at: new Date().toISOString(),
      };
      if (editing.id) {
        const { error } = await supabase.from('properties').update(payload).eq('id', editing.id);
        if (error) throw error;
        notifySuccess('Listing saved', `"${payload.title}" was updated successfully.`);
      } else {
        const { error } = await supabase.from('properties').insert(payload);
        if (error) throw error;
        notifySuccess('Listing created', `"${payload.title}" is now on Dr Apple Homes.`);
      }
      setEditing(null);
      await load();
    } catch (err) {
      notifyError('Could not save the listing', err.message || 'Please check the form and try again.');
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailable = async (row) => {
    const { error } = await supabase
      .from('properties')
      .update({ available: !row.available, updated_at: new Date().toISOString() })
      .eq('id', row.id);
    if (error) {
      notifyError('Could not update the listing', 'Please try again in a moment.');
    } else {
      notifySuccess(
        row.available ? 'Listing unavailable' : 'Listing available',
        `"${row.title}" is ${row.available ? 'now hidden from visitors' : 'now visible to visitors'}.`
      );
      await load();
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete "${row.title}" permanently? This cannot be undone.`)) return;
    const { error } = await supabase.from('properties').delete().eq('id', row.id);
    if (error) {
      notifyError('Could not delete the listing', 'Please try again in a moment.');
    } else {
      notifySuccess('Listing deleted', `"${row.title}" has been permanently removed.`);
      await load();
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-ink">Properties</h1>
        <button
          onClick={() => setEditing({ ...EMPTY_FORM })}
          className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          <Plus size={16} /> Add property
        </button>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="h-5 w-5 animate-spin360 rounded-full border-2 border-ink/15 border-t-ink/70" />
          </div>
        ) : properties.length === 0 ? (
          <div className="py-16 text-center text-[14px] text-ink/50">No properties yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-black/5 text-ink/50">
                <tr>
                  <th className="px-4 py-3 font-medium">Property</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {properties.map((p) => (
                  <tr key={p.id} className="hover:bg-black/[0.02]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {p.images?.[0] && (
                          <img src={p.images[0]} alt="" className="h-10 w-10 rounded-lg object-cover" />
                        )}
                        <div>
                          <div className="font-medium text-ink">{p.title}</div>
                          <div className="text-ink/45">{p.location}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink/70">{p.property_type}</td>
                    <td className="px-4 py-3 font-semibold text-ink">{formatNaira(Number(p.price))}</td>
                    <td className="px-4 py-3">
                      {p.available ? (
                        <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-600">Available</span>
                      ) : (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-600">Unavailable</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => startEdit(p)}
                          className="rounded-lg p-1.5 text-ink/60 hover:bg-black/5 hover:text-ink"
                          aria-label="Edit"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => toggleAvailable(p)}
                          className="rounded-lg px-2 py-1.5 text-[12px] text-accent hover:bg-accent-50"
                        >
                          {p.available ? 'Mark unavailable' : 'Mark available'}
                        </button>
                        <button
                          onClick={() => handleDelete(p)}
                          className="rounded-lg p-1.5 text-ink/60 hover:bg-red-50 hover:text-red-600"
                          aria-label="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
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
        <PropertyForm
          form={editing}
          setForm={setEditing}
          onSave={handleSave}
          onClose={() => setEditing(null)}
          saving={saving}
        />
      )}
    </div>
  );
}

function PropertyForm({ form, setForm, onSave, onClose, saving }) {
  const { notifyError } = useNotify();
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
            {form.id ? 'Edit property' : 'Add property'}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink/50 hover:bg-black/5" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <Field label="Title">
            <input
              type="text"
              value={form.title}
              onChange={(e) => update({ title: e.target.value, ...(form.id ? {} : { slug: slugify(e.target.value) }) })}
              className="form-input"
              placeholder="e.g. Modern 4-Bedroom Duplex"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Location">
              <input
                type="text"
                value={form.location}
                onChange={(e) => update({ location: e.target.value })}
                className="form-input"
                placeholder="e.g. Gwarinpa, Abuja"
              />
            </Field>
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
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Property type">
              <select
                value={form.property_type}
                onChange={(e) => update({ property_type: e.target.value })}
                className="form-input"
              >
                {PROPERTY_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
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

          <Field label="Description">
            <textarea
              value={form.description}
              onChange={(e) => update({ description: e.target.value })}
              rows={4}
              className="form-input resize-none"
              placeholder="Describe the property, its features, and the neighbourhood"
            />
          </Field>

          <Field label={`Images (${allImages.length}/${MAX_IMAGES})`} tip="The first image is the main photo shown on the property card. Use the arrows to reorder. You can upload up to 6 images, each up to 8MB.">
            <div className="space-y-3">
              {allImages.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {allImages.map((img, i) => (
                    <div key={`${img.url}-${i}`} className="group relative overflow-hidden rounded-xl bg-[#f5f5f7]">
                      <img src={img.url} alt="" className="aspect-[4/3] w-full object-cover" />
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
                              update({ newFiles: form.newFiles.filter((_, fi) => fi !== fileIdx) });
                            } else {
                              update({ existingImages: form.existingImages.filter((_, fi) => fi !== i) });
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
                      if (err) notifyError('Check the images', err);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </Field>

          <label className="flex items-center gap-2 text-[13px] text-ink/70">
            <input
              type="checkbox"
              checked={form.available}
              onChange={(e) => update({ available: e.target.checked })}
              className="rounded"
            />
            Show as available to visitors
          </label>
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
