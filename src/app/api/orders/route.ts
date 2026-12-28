import { NextRequest } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { apiHandler, created, ok } from "@/lib/api-response";
import { createOrder, listOrders, OrderStatus } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

const orderItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().nullable().optional(),
  quantity: z.number().int().positive("Jumlah produk harus minimal 1"),
  notes: z.string().optional(),
  addons: z.array(
    z.object({
      addonId: z.string().min(1),
    })
  ).default([]),
});

const createOrderSchema = z.object({
  status: z.enum(["DRAFT", "HELD", "OPEN"]),
  existingOrderId: z.string().min(1).optional(),
  expectedUpdatedAt: z.string().datetime().optional(),
  customerId: z.string().nullable().optional(),
  notes: z.string().optional(),
  discountType: z.enum(["PERCENT", "FIXED"]).optional(),
  discountValue: z.number().min(0).optional(),
  discountReason: z.string().optional(),
  discount: z.number().min(0).optional(),
  items: z.array(orderItemSchema).min(1, "Minimal 1 produk"),
});

export const POST = apiHandler(async (request: NextRequest) => {
  const session = await requireSession();
  requirePermission(session, "transactions.create");

  const body = await request.json();
  const input = createOrderSchema.parse(body);

  const order = await createOrder({
    ...input,
    cashierId: session.user.id,
  });

  return created(order);
});

export const GET = apiHandler(async (request: NextRequest) => {
  const session = await requireSession();
  requirePermission(session, "transactions.view");

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") || "20", 10)));
  const status = searchParams.get("status") as OrderStatus | undefined;
  const search = searchParams.get("search") || undefined;
  const from = searchParams.get("from") || undefined;
  const to = searchParams.get("to") || undefined;
  const cashierId = searchParams.get("cashierId") || undefined;

  const result = await listOrders({
    page,
    pageSize,
    status: status && ["DRAFT", "HELD", "OPEN", "CANCELLED", "COMPLETED"].includes(status) ? status : undefined,
    search,
    from,
    to,
    cashierId,
  });

  return ok(result);
});

