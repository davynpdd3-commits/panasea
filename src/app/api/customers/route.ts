import { NextRequest } from "next/server";
import { apiHandler, created, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { createCustomerSchema } from "@/lib/validation/customer";
import { createCustomer, listCustomers } from "@/lib/services/customer-service";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async (request: NextRequest) => {
  const session = await requireSession();
  requirePermission(session, "customers.view");

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || undefined;
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") || "20", 10)));
  const status = (searchParams.get("status") as "all" | "active" | "inactive") || "all";

  const result = await listCustomers({ search, page, pageSize, status });
  return ok(result);
});

export const POST = apiHandler(async (request: NextRequest) => {
  const session = await requireSession();
  requirePermission(session, "customers.manage");

  const body = await request.json();
  const input = createCustomerSchema.parse(body);

  const customer = await createCustomer(input);
  return created({ customer });
});
