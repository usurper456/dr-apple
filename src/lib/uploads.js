/**
 * Shared image upload logic for admin forms.
 * Handles validation (type + size), Supabase storage upload, and
 * returns public URLs. Files are stored under a folder per upload batch.
 */
import { supabase, STORAGE_BUCKET, HOMES_BUCKET } from '@/lib/supabase';

export const MAX_IMAGES = 6;
export const MAX_FILE_MB = 8;
export const MAX_DESCRIPTION_CHARS = 160;
export const MAX_BANNERS = 8;
export const MIN_BANNERS = 4;

export function validateFiles(files, currentCount) {
  const errors = [];
  const room = MAX_IMAGES - currentCount;
  if (files.length > room) {
    errors.push(`You can upload ${MAX_IMAGES} images at most. ${room} more allowed.`);
  }
  for (const file of files) {
    if (!file.type.startsWith('image/')) {
      errors.push(`"${file.name}" is not an image file.`);
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      errors.push(`"${file.name}" is larger than ${MAX_FILE_MB}MB.`);
    }
  }
  return errors;
}

export async function uploadImages(files, bucket, folder) {
  const bucketId = bucket === 'homes' ? HOMES_BUCKET : STORAGE_BUCKET;
  const urls = [];
  for (const file of files) {
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from(bucketId).upload(path, file, { upsert: false });
    if (error) throw new Error(`Image upload failed: ${error.message}`);
    const { data } = supabase.storage.from(bucketId).getPublicUrl(path);
    if (!data?.publicUrl) throw new Error(`Could not get the address of the uploaded image "${file.name}".`);
    urls.push(data.publicUrl);
  }
  return urls;
}
