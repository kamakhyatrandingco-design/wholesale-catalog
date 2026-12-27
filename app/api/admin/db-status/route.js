import { NextResponse } from 'next/server';
import { isAuthConfigured, requireAdmin } from '@/app/lib/auth';
import { getDatabaseProvider, getSupabaseAdminConfig, isDatabaseConfigured } from '@/app/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  const configured = isDatabaseConfigured();
  const provider = getDatabaseProvider();
  const storageConfigured = Boolean(getSupabaseAdminConfig());

  return NextResponse.json({
    configured,
    provider,
    storageConfigured,
    authConfigured: isAuthConfigured(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    message: configured
      ? `Connected to ${provider.toUpperCase()} database.`
      : 'Database not configured. Add SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY or DATABASE_URL.',
  });
}
