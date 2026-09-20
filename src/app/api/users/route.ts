import { apiHandler, ok, created } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { listUsers, createUser } from "@/lib/services/user-service";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/users
 * Requires "employees.view".
 */
export const GET = apiHandler(async () => {
  const session = await requireSession();
  requirePermission(session, "employees.view");

  const users = await listUsers();
  return ok({ users });
});

/**
 * POST /api/users
 * Requires "employees.manage".
 */
export const POST = apiHandler(async (req: NextRequest) => {
  const session = await requireSession();
  requirePermission(session, "employees.manage");

  const body = await req.json();
  const user = await createUser(body);
  return created(user);
});

