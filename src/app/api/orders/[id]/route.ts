import { NextRequest } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { apiHandler, ok } from "@/lib/api-response";
import { NotFoundError } from "@/lib/errors";
import { updateOrderStatus, getOrderById } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

const updateOrderStatusSchema = z.object({
  expectedUpdatedAt: z.string().datetime().optional(),
  status: z.enum(["DRAFT", "HELD", "OPEN", "CANCELLED"]),
});

export const GET = apiHandler(async (
  request: NextRequest,
  { params }: { params: { id: string } }
) => {
  const session = await requireSession();
  requirePermission(session, "transactions.view");

  const order = await getOrderById(params.id);
  if (!order) {
    throw new NotFoundError("Pesanan");
  }

  return ok(order);
});

export const PATCH = apiHandler(async (
  request: NextRequest,
  { params }: { params: { id: string } }
) => {
  const session = await requireSession();
  requirePermission(session, "transactions.create");

  const body = await request.json();
  const input = updateOrderStatusSchema.parse(body);

  const currentOrder = await getOrderById(params.id);
  if (!currentOrder) {
    throw new NotFoundError("Pesanan");
  }


  const order = await updateOrderStatus(params.id, input.status, session.user.id, input.expectedUpdatedAt);

  return ok(order);
});
