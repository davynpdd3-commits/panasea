import { apiHandler, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { updateUser } from "@/lib/services/user-service";
import { NextRequest } from "next/server";
export const dynamic = "force-dynamic";

interface Params {
  params: Promise<{ id: string }>;
}

/**
 * PUT /api/users/[id]
 * Updates user profile, role, or active status.
 * Requires "employees.manage".
 */
export const PUT = apiHandler(async (req: NextRequest, ctx?: { params: Promise<{ id: string }> }) => {
  const session = await requireSession();
  requirePermission(session, "employees.manage");

  const resolvedParams = await ctx?.params;
  const id = resolvedParams?.id;
  if (!id) throw new Error("ID pengguna tidak valid.");

  const body = await req.json();
  const updatedUser = await updateUser(id, body);
  return ok(updatedUser);
});
