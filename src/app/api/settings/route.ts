export const dynamic = 'force-dynamic';
import { apiHandler } from '@/lib/api-response';
import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { requirePermission } from '@/lib/auth/permissions';
import { getSettings, updateSettings } from '@/lib/services/settings-service';
import { settingsSchema } from '@/lib/validation/settings';

export const GET = apiHandler(async () => {
  const session = await requireSession();
  // Permission check – only OWNER (settings.manage) allowed
  requirePermission(session, 'settings.manage');
  const settings = await getSettings();
  // Return sanitized settings (remove internal IDs if needed)
  return NextResponse.json(settings);
});

export const PUT = apiHandler(async (request: Request) => {
  const session = await requireSession();
  requirePermission(session, 'settings.manage');
  const data = settingsSchema.parse(await request.json());
  return NextResponse.json(await updateSettings(data));
});
