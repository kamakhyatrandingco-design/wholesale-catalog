import { NextResponse } from 'next/server';
import { getClientIp, requireAdmin } from '@/app/lib/auth';
import { recordAuditLog } from '@/app/lib/db';
import { MAX_UPLOAD_BYTES, storeProductImage } from '@/app/lib/storage';
import { detectSafeImageFormat } from '@/app/lib/validation.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json(
        { success: false, error: 'No image file provided.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Image must be 4 MB or smaller.' },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectSafeImageFormat(buffer);
    if (!detected) {
      return NextResponse.json(
        { success: false, error: 'Only valid JPEG, PNG, or WebP images are allowed.' },
        { status: 415 }
      );
    }

    const stored = await storeProductImage({
      buffer,
      ext: detected.ext,
      mime: detected.mime,
    });

    await recordAuditLog({
      actor: 'admin',
      action: 'image_uploaded',
      entityType: 'media',
      entityId: stored.storage === 'supabase' ? stored.path : stored.url,
      metadata: { storage: stored.storage, mime: detected.mime, bytes: buffer.length },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      success: true,
      url: stored.url,
      storage: stored.storage,
    });
  } catch (err) {
    console.error('[api/admin/upload]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Image upload failed.' },
      { status: 500 }
    );
  }
}
