import { apiHandler, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { listRoles } from "@/lib/services/user-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/users/roles
 * Requires "employees.view".
 */
export const GET = apiHandler(async () => {
  const session = await requireSession();
  requirePermission(session, "employees.view");

  const roles = await listRoles();
  return ok({ roles });
});
