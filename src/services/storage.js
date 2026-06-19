import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from '../config/supabase.js';

let supabase;

function getClient() {
  if (!supabase) {
    const { url, serviceRoleKey } = getSupabaseConfig();
    supabase = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabase;
}

function getBucket() {
  return getSupabaseConfig().bucket;
}

function sanitizeFileName(fileName) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function buildStoragePath(userId, documentId, fileName) {
  return `${userId}/${documentId}/${sanitizeFileName(fileName)}`;
}

export async function uploadFile(userId, documentId, fileName, buffer, mimeType) {
  const storagePath = buildStoragePath(userId, documentId, fileName);
  const { error } = await getClient()
    .storage
    .from(getBucket())
    .upload(storagePath, buffer, {
      contentType: mimeType || 'application/octet-stream',
      upsert: false,
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  return storagePath;
}

export async function downloadFile(storagePath) {
  const { data, error } = await getClient()
    .storage
    .from(getBucket())
    .download(storagePath);

  if (error) {
    throw new Error(`Storage download failed: ${error.message}`);
  }

  return Buffer.from(await data.arrayBuffer());
}

export async function deleteFile(storagePath) {
  const { error } = await getClient()
    .storage
    .from(getBucket())
    .remove([storagePath]);

  if (error) {
    throw new Error(`Storage delete failed: ${error.message}`);
  }
}
