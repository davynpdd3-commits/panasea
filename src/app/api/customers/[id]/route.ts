import { NextRequest } from "next/server";
import { apiHandler, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { updateCustomerSchema } from "@/lib/validation/customer";
import {
  getCustomer,
  updateCustomer,
  deleteCustomer,
} from "@/lib/services/customer-service";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async (
  request: NextRequest,
  { params }: { params: { id: string } }
) => {
  const session = await requireSession();
  requirePermission(session, "customers.view");

  const customer = await getCustomer(params.id);
  return ok({ customer });
});

export const PUT = apiHandler(async (
  request: NextRequest,
  { params }: { params: { id: string } }
) => {
  const session = await requireSession();
  requirePermission(session, "customers.manage");

  const body = await request.json();
  const input = updateCustomerSchema.parse(body);

  const customer = await updateCustomer(params.id, input);
  return ok({ customer });
});

export const DELETE = apiHandler(async (
  request: NextRequest,
  { params }: { params: { id: string } }
) => {
  const session = await requireSession();
  requirePermission(session, "customers.manage");

  const result = await deleteCustomer(params.id);
  return ok({ result });
});
