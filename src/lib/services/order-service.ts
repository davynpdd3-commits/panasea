import { businessDay, dayStart } from "@/lib/business-day";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { checkOrderStock, recordMovementInTx } from "@/lib/services/inventory-service";
import { addCustomerPointsInTx } from "@/lib/services/customer-service";

// DRAFT, HELD, OPEN, CANCELLED, COMPLETED
export type OrderStatus = "DRAFT" | "HELD" | "OPEN" | "CANCELLED" | "COMPLETED";

export interface CreateOrderInput {
  existingOrderId?: string;
  expectedUpdatedAt?: string;
  cashierId: string;
  customerId?: string | null;
  status: OrderStatus;
  notes?: string;
  discountType?: "PERCENT" | "FIXED";
  discountValue?: number;
  discountReason?: string;
  discount?: number;
  items: {
    productId: string;
    variantId?: string | null;
    quantity: number;
    notes?: string;
    addons: {
      addonId: string;
    }[];
  }[];
}

export interface UpdateOrderStatusInput {
  status: OrderStatus;
}

async function generateOrderNumber(tx: Prisma.TransactionClient) {
  const day = businessDay().replace(/-/g, "");
  const prefix = "PS-" + day + "-";
  // Serialize the daily sequence across registers, including after ticket 999.
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(${Number(day)}::bigint)`;
  const [last] = await tx.$queryRaw<{seq: number}[]>`
    SELECT COALESCE(MAX(split_part("orderNumber", '-', 3)::int), 0) AS seq
    FROM "Order" WHERE "orderNumber" ~ ${"^" + prefix + "[0-9]+$"}`;
  return prefix + String((last?.seq ?? 0) + 1).padStart(3, "0");
}

export async function createOrder(input: CreateOrderInput) {
  // Validate and fetch prices from database (do not trust client)
  let subtotal = 0;
  
  const processedItems = await Promise.all(
    input.items.map(async (item) => {
      const product = await db.product.findUniqueOrThrow({
        where: { id: item.productId },
        include: { variants: { where: { isActive: true } } },
      });
      
      if (!product.isActive) throw new ConflictError("Produk sudah tidak aktif.");
      let unitPrice = product.price;
      if (item.variantId) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (!variant) throw new ConflictError("Varian tidak tersedia.");
        unitPrice = variant.price;
      } else if (product.variants.length > 0) {
        throw new ConflictError("Pilih varian produk.");
      }

      let itemAddonsTotal = 0;
      const processedAddons = await Promise.all(
        item.addons.map(async (addonInput) => {
          const productAddon = await db.productAddon.findUnique({
            where: {
              productId_addonId: {
                productId: product.id,
                addonId: addonInput.addonId,
              },
            },
            include: { addon: true },
          });
          if (!productAddon?.addon.isActive) throw new ConflictError("Tambahan tidak tersedia.");
          
          itemAddonsTotal += productAddon.addon.price;
          return {
            addonId: productAddon.addonId,
            price: productAddon.addon.price,
          };
        })
      );

      const lineTotal = (unitPrice + itemAddonsTotal) * item.quantity;
      subtotal += lineTotal;

      return {
        productId: product.id,
        variantId: item.variantId || undefined,
        quantity: item.quantity,
        unitPrice,
        notes: item.notes,
        lineTotal,
        addons: {
          create: processedAddons,
        },
      };
    })
  );

  // Calculate discount safely server-side
  let discountAmount = 0;
  if (input.discountType === "PERCENT" && typeof input.discountValue === "number") {
    const pct = Math.min(100, Math.max(0, input.discountValue));
    discountAmount = Math.min(subtotal, Math.round((subtotal * pct) / 100));
  } else if (input.discountType === "FIXED" && typeof input.discountValue === "number") {
    discountAmount = Math.min(subtotal, Math.max(0, input.discountValue));
  } else if (typeof input.discount === "number" && input.discount > 0) {
    discountAmount = Math.min(subtotal, Math.max(0, input.discount));
  }

  const grandTotal = Math.max(0, subtotal - discountAmount);

  // Combine discount reason with notes if provided
  let combinedNotes = input.notes || "";
  if (input.discountReason) {
    const discountTag = `[Diskon: ${input.discountReason}]`;
    combinedNotes = combinedNotes ? `${discountTag} ${combinedNotes}` : discountTag;
  }

  const data = {
      status: input.status,
      cashierId: input.cashierId,
      customerId: input.customerId || null,
      subtotal,
      discount: discountAmount,
      grandTotal,
      notes: combinedNotes.trim() || null,
      items: {
        create: processedItems,
      },
  };
  const include = {
      payment: true,
      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
          points: true,
        },
      },
      items: {
        include: {
          product: true,
          variant: true,
          addons: {
            include: {
              addon: true,
            },
          },
        },
      },
      cashier: {
        select: {
          id: true,
          name: true,
        },
      },
  } as const;
  return db.$transaction(async tx => {
    if (input.status === "OPEN") await checkOrderStock(tx, processedItems);
    if (input.existingOrderId) {
      const id = input.existingOrderId;
      const claimed = await tx.order.updateMany({
        where: {
          id, cashierId: input.cashierId, status: { in: ["OPEN", "DRAFT", "HELD"] },
          updatedAt: input.expectedUpdatedAt ? new Date(input.expectedUpdatedAt) : undefined,
          OR: [{ payment: null }, { payment: { status: "CANCELLED" } }],
        },
        data: { status: input.status },
      });
      if (!claimed.count) throw new ConflictError("Pesanan sudah berubah. Muat ulang sebelum melanjutkan.");
      await tx.orderItem.deleteMany({ where: { orderId: id } });
      return tx.order.update({ where: { id }, data, include });
    }
    const orderNumber = await generateOrderNumber(tx);
    return tx.order.create({ data: { ...data, orderNumber }, include });
  });
}

export async function updateOrderStatus(orderId: string, status: OrderStatus, cashierId: string, expectedUpdatedAt?: string) {
  const order = await db.order.update({
    where: { id: orderId, cashierId, updatedAt: expectedUpdatedAt ? new Date(expectedUpdatedAt) : undefined, status: { in: ["DRAFT", "HELD", "OPEN"] }, OR: [{ payment: null }, { payment: {status: "CANCELLED"} }] },
    data: { status },
  });
  return order;
}

export async function getOrderById(orderId: string) {
  return db.order.findUnique({
    where: { id: orderId, status: { not: "DELETED" } },
    include: {
      payment: true,
      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
          points: true,
        },
      },
      items: {
        include: {
          product: true,
          variant: true,
          addons: {
            include: {
              addon: true,
            },
          },
        },
      },
      cashier: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
}

export interface ListOrdersParams {
  page?: number;
  pageSize?: number;
  status?: OrderStatus;
  search?: string;
  from?: string;
  to?: string;
  cashierId?: string;
}

export async function listOrders(params: ListOrdersParams) {
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 20));

  const where: Prisma.OrderWhereInput = { status: { not: "DELETED" } };

  if (params.status) {
    where.status = params.status;
  }

  if (params.cashierId) {
    where.cashierId = params.cashierId;
  }

  if (params.search) {
    where.orderNumber = {
      contains: params.search,
    };
  }

  if (params.from || params.to) {
    const range = {
      gte: params.from ? dayStart(params.from) : undefined,
      lt: params.to ? dayStart(params.to, 1) : undefined,
    };
    where.OR = [
      { payment: { paidAt: range } },
      { payment: null, createdAt: range },
      { payment: { paidAt: null }, createdAt: range },
    ];
  }

  const [total, items] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      include: {
        payment: true,
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            points: true,
          },
        },
        items: {
          include: {
            product: true,
            variant: true,
            addons: {
              include: {
                addon: true,
              },
            },
          },
        },
        cashier: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { items, total, page, pageSize };
}

export interface StockValidationResult {
  valid: boolean;
  errors: {
    productName: string;
    ingredientName: string;
    requiredQty: number;
    currentStock: number;
    unitSymbol: string;
  }[];
}

export async function validateStockForOrderItems(
  items: { productId: string; variantId?: string | null; quantity: number }[]
): Promise<StockValidationResult> {
  const ingredientRequired: Record<string, { required: number; ingredientName: string; unitSymbol: string; productName: string }> = {};

  for (const item of items) {
    let recipe = item.variantId
      ? await db.recipe.findUnique({
          where: {
            productId_variantId: {
              productId: item.productId,
              variantId: item.variantId,
            },
          },
          include: {
            product: true,
            items: { include: { ingredient: { include: { unit: true } } } },
          },
        })
      : null;

    if (!recipe?.isActive) {
      recipe = await db.recipe.findFirst({
        where: {
          productId: item.productId,
          variantId: null,
          isActive: true,
        },
        include: {
          product: true,
          items: { include: { ingredient: { include: { unit: true } } } },
        },
      });
    }

    if (!recipe || !recipe.isActive) continue;

    for (const rItem of recipe.items) {
      const ingId = rItem.ingredientId;
      const need = rItem.quantity * item.quantity;
      if (!ingredientRequired[ingId]) {
        ingredientRequired[ingId] = {
          required: 0,
          ingredientName: rItem.ingredient.name,
          unitSymbol: rItem.ingredient.unit.symbol,
          productName: recipe.product.name,
        };
      }
      ingredientRequired[ingId].required += need;
    }
  }

  const errors: StockValidationResult["errors"] = [];

  for (const [ingId, req] of Object.entries(ingredientRequired)) {
    const ing = await db.ingredient.findUnique({
      where: { id: ingId },
    });
    if (ing && ing.currentStock < req.required) {
      errors.push({
        productName: req.productName,
        ingredientName: req.ingredientName,
        requiredQty: req.required,
        currentStock: ing.currentStock,
        unitSymbol: req.unitSymbol,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Refunds and cancels a COMPLETED order.
 * Safely restores inventory stock into ledger (STOCK_IN / REFUND) and rolls back customer points.
 */
export async function refundOrder(params: {
  orderId: string;
  reason: string;
  cashierId: string;
}) {
  const order = await getOrderById(params.orderId);
  if (!order) {
    throw new NotFoundError("Pesanan");
  }

  if (order.status !== "COMPLETED") {
    throw new ConflictError(`Hanya pesanan berstatus "COMPLETED" yang dapat direfund/dibatalkan.`);
  }

  if (!order.payment || order.payment.status !== "PAID") {
    throw new ConflictError("Pesanan ini belum memiliki pembayaran lunas.");
  }

  return db.$transaction(async (tx) => {
    // 1. Update order status to CANCELLED and append refund note
    const refundTag = `[REFUND: ${params.reason.trim()}]`;
    const updatedNotes = order.notes ? `${refundTag} ${order.notes}` : refundTag;

    const updatedOrder = await tx.order.update({
      where: { id: order.id, status: "COMPLETED" },
      data: {
        status: "CANCELLED",
        notes: updatedNotes,
      },
      include: {
        payment: true,
        customer: true,
        items: {
          include: {
            product: true,
            variant: true,
            addons: { include: { addon: true } },
          },
        },
        cashier: { select: { id: true, name: true } },
      },
    });

    // 2. Update payment status to CANCELLED
    await tx.payment.update({
      where: { id: order.payment!.id },
      data: {
        status: "CANCELLED",
      },
    });

    await reverseSale(tx, order, params.cashierId, "REFUND");

    return { ...updatedOrder, payment: { ...order.payment!, status: "CANCELLED" } };
  });
}


// Reverse the recorded sale, even if recipes or the points policy have changed.
async function reverseSale(
  tx: Prisma.TransactionClient,
  order: { id: string; orderNumber: string; customerId: string | null },
  userId: string,
  cause: "REFUND" | "DELETE",
) {
  const note = (cause === "REFUND" ? "Refund " : "Koreksi transaksi ") + order.orderNumber;
  const movements = await tx.inventoryMovement.findMany({
    where: { referenceType: "SALE", referenceId: order.id, type: "STOCK_OUT" },
    orderBy: { ingredientId: "asc" },
  });
  for (const movement of movements) {
    const { ingredient } = await recordMovementInTx(tx, {
      ingredientId: movement.ingredientId, quantity: movement.quantity,
      type: "STOCK_IN", referenceType: cause, referenceId: order.id,
      note, createdById: userId,
    });
    if (ingredient.unitId !== movement.unitId) {
      throw new ConflictError("Satuan bahan berubah. Periksa satuan " + ingredient.name + " sebelum melanjutkan.");
    }
  }
  if (order.customerId) {
    const points = await tx.customerPoint.aggregate({
      where: { orderId: order.id, customerId: order.customerId, type: "EARN" },
      _sum: { points: true },
    });
    const earned = points._sum.points ?? 0;
    if (earned > 0) {
      await addCustomerPointsInTx(tx, order.customerId, -earned, order.id, note, "REDEEM");
    }
  }
}

// Keep the original ticket number and deletion record for reconciliation.
export async function deleteTransaction(input: {
  id: string; ownerId: string; reason: string; expectedUpdatedAt: string;
  expectedStatus: OrderStatus; expectedPayment: string | null;
}) {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${input.id} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: input.id }, include: { payment: true } });
    if (!order || order.status === "DELETED") throw new NotFoundError("Transaksi");
    const payment = order.payment;
    if (order.updatedAt.getTime() !== Date.parse(input.expectedUpdatedAt)
        || order.status !== input.expectedStatus || (payment?.status ?? null) !== input.expectedPayment) {
      throw new ConflictError("Transaksi berubah. Muat ulang riwayat dan periksa kembali.");
    }
    if ((order.status === "COMPLETED") !== (payment?.status === "PAID")) {
      throw new ConflictError("Status pembayaran tidak sesuai dengan pesanan. Periksa transaksi ini.");
    }
    const audit = {
      deletedBy: input.ownerId, deletedAt: new Date().toISOString(), reason: input.reason,
      status: order.status, paymentStatus: payment?.status ?? null, originalNotes: order.notes,
    };
    await tx.order.update({
      where: { id: order.id }, data: { status: "DELETED", notes: JSON.stringify(audit) },
    });
    if (payment && ["PAID", "PENDING"].includes(payment.status)) {
      await tx.payment.update({
        where: { id: payment.id, status: payment.status }, data: { status: "CANCELLED" },
      });
    }
    if (payment?.status === "PAID") await reverseSale(tx, order, input.ownerId, "DELETE");
  });
}
