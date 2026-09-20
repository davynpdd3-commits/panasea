import { apiHandler, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { resetUserPassword } from "@/lib/services/user-service";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/**
 * POST /api/users/[id]/password
 * Resets user password safely.
 * Requires "employees.manage".
 */
export const POST = apiHandler(async (request: NextRequest, ctx?: { params: Promise<{ id: string }> }) => {
  const session = await requireSession();
  requirePermission(session, "employees.manage");

  const resolvedParams = await ctx?.params;
  const id = resolvedParams?.id;
  if (!id) throw new Error("ID pengguna tidak valid.");

  const body = await request.json();
  const res = await resetUserPassword(id, body.password);
  return ok(res);
});
