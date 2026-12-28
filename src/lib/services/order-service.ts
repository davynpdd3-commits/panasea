import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { recordMovementInTx } from "@/lib/services/inventory-service";
import { addCustomerPointsInTx } from "@/lib/services/customer-service";

// DRAFT, HELD, OPEN, CANCELLED, COMPLETED
export type OrderStatus = "DRAFT" | "HELD" | "OPEN" | "CANCELLED" | "COMPLETED";

export interface CreateOrderInput {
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

export async function generateOrderNumber(): Promise<string> {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const datePrefix = `PS-${year}${month}${day}`;

  const lastOrder = await db.order.findFirst({
    where: {
      orderNumber: {
        startsWith: datePrefix,
      },
    },
    orderBy: {
      orderNumber: "desc",
    },
  });

  let sequence = 1;
  if (lastOrder) {
    const lastSequence = parseInt(lastOrder.orderNumber.split("-")[2] || "0", 10);
    if (!isNaN(lastSequence)) {
      sequence = lastSequence + 1;
    }
  }

  return `${datePrefix}-${String(sequence).padStart(3, "0")}`;
}

export async function createOrder(input: CreateOrderInput) {
  // Validate and fetch prices from database (do not trust client)
  let subtotal = 0;
  
  const processedItems = await Promise.all(
    input.items.map(async (item) => {
      const product = await db.product.findUniqueOrThrow({
        where: { id: item.productId },
        include: { variants: true },
      });
      
      let unitPrice = product.price;
      if (item.variantId) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (!variant) throw new Error("Variant not found on product");
        unitPrice = variant.price;
      } else if (product.variants.length > 0) {
        throw new Error("Product requires variant selection");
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
          if (!productAddon) throw new Error("Addon not available for product");
          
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

  const orderNumber = await generateOrderNumber();

  const order = await db.order.create({
    data: {
      orderNumber,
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
    },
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

  return order;
}

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  const order = await db.order.update({
    where: { id: orderId },
    data: { status },
  });
  return order;
}

export async function getOrderById(orderId: string) {
  return db.order.findUnique({
    where: { id: orderId },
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

  const where: Prisma.OrderWhereInput = {};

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
    where.createdAt = {};
    if (params.from) {
      const [year, month, day] = params.from.split("-").map(Number);
      const fromDate = new Date(Date.UTC(year!, month! - 1, day!) - 7 * 60 * 60 * 1000);
      where.createdAt.gte = fromDate;
    }
    if (params.to) {
      const [year, month, day] = params.to.split("-").map(Number);
      const toDate = new Date(Date.UTC(year!, month! - 1, day! + 1) - 7 * 60 * 60 * 1000 - 1);
      where.createdAt.lte = toDate;
    }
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

    if (!recipe) {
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
      where: { id: order.id },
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

    // 3. Restock inventory for every item using recipe system
    for (const item of order.items) {
      let recipe = item.variantId
        ? await tx.recipe.findUnique({
            where: {
              productId_variantId: {
                productId: item.productId,
                variantId: item.variantId,
              },
            },
            include: { items: { include: { ingredient: { include: { unit: true } } } } },
          })
        : null;

      if (!recipe) {
        recipe = await tx.recipe.findFirst({
          where: {
            productId: item.productId,
            variantId: null,
            isActive: true,
          },
          include: { items: { include: { ingredient: { include: { unit: true } } } } },
        });
      }

      if (!recipe || !recipe.isActive) continue;

      for (const rItem of recipe.items) {
        const returnQty = rItem.quantity * item.quantity;
        await recordMovementInTx(tx, {
          ingredientId: rItem.ingredientId,
          type: "STOCK_IN",
          quantity: returnQty,
          referenceType: "REFUND",
          referenceId: order.id,
          note: `Pengembalian stok dari refund pesanan ${order.orderNumber}`,
          createdById: params.cashierId,
        });
      }
    }

    // 4. If customer had earned points from this order, rollback points
    if (order.customerId && order.grandTotal > 0) {
      const pointsToDeduct = Math.floor(order.grandTotal / 10000);
      if (pointsToDeduct > 0) {
        await addCustomerPointsInTx(
          tx,
          order.customerId,
          -pointsToDeduct,
          order.id,
          `Pembatalan poin dari refund pesanan ${order.orderNumber}`,
          "REDEEM"
        );
      }
    }

    return updatedOrder;
  });
}

