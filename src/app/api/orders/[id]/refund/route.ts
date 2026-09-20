import { NextRequest } from "next/server";
import { z } from "zod";
import { apiHandler, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { refundOrder } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

const refundOrderSchema = z.object({
  reason: z.string().min(1, "Alasan refund wajib diisi"),
});

export const POST = apiHandler(async (
  request: NextRequest,
  { params }: { params: { id: string } }
) => {
  const session = await requireSession();
  requirePermission(session, "transactions.refund");

  const body = await request.json();
  const input = refundOrderSchema.parse(body);

  const order = await refundOrder({
    orderId: params.id,
    reason: input.reason,
    cashierId: session.user.id,
  });

  return ok({ order });
});
