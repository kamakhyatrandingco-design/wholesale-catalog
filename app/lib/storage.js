/**
 * Safe image upload handler.
 * - Uses Supabase Storage REST API when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set.
 * - Falls back to local writable public/images/ in local dev ONLY (never commits to git, never returns base64 data URIs).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getSupabaseAdminConfig } from './db';

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

export async function storeProductImage({ buffer, ext, mime }) {
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const sb = getSupabaseAdminConfig();

  if (sb) {
    const objectPath = `catalog/${filename}`;
    const uploadUrl = `${sb.url}/storage/v1/object/${sb.bucket}/${objectPath}`;
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sb.serviceKey}`,
        apikey: sb.serviceKey,
        'Content-Type': mime,
        'x-upsert': 'false',
        'Cache-Control': '31536000',
      },
      body: buffer,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(
        `Supabase Storage upload failed (${res.status}). Ensure public bucket "${sb.bucket}" exists. ${detail.slice(0, 200)}`
      );
    }

    return {
      url: `${sb.url}/storage/v1/object/public/${sb.bucket}/${objectPath}`,
      storage: 'supabase',
      path: objectPath,
    };
  }

  // Local dev fallback only — fails explicitly on read-only serverless filesystems
  const uploadsDir = path.join(process.cwd(), 'public', 'images', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const targetPath = path.join(uploadsDir, filename);
  fs.writeFileSync(targetPath, buffer);

  return {
    url: `/images/uploads/${filename}`,
    storage: 'local',
    path: targetPath,
  };
}
