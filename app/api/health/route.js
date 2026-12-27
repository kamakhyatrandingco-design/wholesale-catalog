import { NextResponse } from 'next/server';
import { getDatabaseProvider, isDatabaseConfigured } from '@/app/lib/db';
import { getBuildStoreMode } from '@/app/lib/commerce.mjs';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    mode: getBuildStoreMode(),
    database: {
      configured: isDatabaseConfigured(),
      provider: getDatabaseProvider(),
    },
    timestamp: new Date().toISOString(),
  });
}
