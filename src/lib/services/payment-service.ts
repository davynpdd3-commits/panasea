import { db } from "@/lib/db";
import { ValidationError, ConflictError, NotFoundError } from "@/lib/errors";
import { checkOrderStock, deductInventoryForOrderInTx } from "@/lib/services/inventory-service";
import { addCustomerPointsInTx } from "@/lib/services/customer-service";

// ─── Types ──────────────────────────────────────

export type PaymentMethod = "CASH" | "QRIS";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "CANCELLED";

export interface CashPaymentInput {
  orderId: string;
  amountTendered: number;
  cashierId: string;
}

export interface QrisPaymentInput {
  orderId: string;
  cashierId: string;
}

export interface ConfirmQrisInput {
  paymentId: string;
  confirmedById: string;
  verifiedAmount: number;
}

// ─── Helpers ────────────────────────────────────

/** Fetch a payable order with full includes, or throw. */
async function getPayableOrder(orderId: string, cashierId: string) {
  const order = await db.order.findUnique({
    where: { id: orderId, cashierId, status: { not: "DELETED" } },
    include: {
      payment: true,
      items: {
        include: {
          product: true,
          variant: true,
          addons: { include: { addon: true } },
        },
      },
    },
  });

  if (!order) throw new NotFoundError("Pesanan");

  // Only OPEN orders can be paid
  if (order.status === "COMPLETED") {
    throw new ConflictError("Pesanan sudah selesai dan sudah dibayar.");
  }
  if (order.status === "CANCELLED") {
    throw new ConflictError("Pesanan sudah dibatalkan.");
  }
  if (order.status !== "DRAFT" && order.status !== "HELD" && order.status !== "OPEN") {
    throw new ConflictError(`Pesanan dengan status "${order.status}" tidak dapat dibayar.`);
  }

  // Double payment protection
  if (order.payment && order.payment.status === "PAID") {
    throw new ConflictError("Pesanan sudah memiliki pembayaran yang berhasil.");
  }

  return order;
}

/** Recalculate order total from DB items and existing discount/tax to never trust frontend values. */
function recalculateOrderTotal(order: {
  discount?: number | null;
  tax?: number | null;
  serviceCharge?: number | null;
  items: { unitPrice: number; quantity: number; addons: { price: number }[] }[];
}) {
  let subtotal = 0;
  for (const item of order.items) {
    const addonsTotal = item.addons.reduce((sum, a) => sum + a.price, 0);
    subtotal += (item.unitPrice + addonsTotal) * item.quantity;
  }
  const discount = Math.min(subtotal, Math.max(0, order.discount || 0));
  const tax = Math.max(0, order.tax || 0);
  const serviceCharge = Math.max(0, order.serviceCharge || 0);
  const grandTotal = Math.max(0, subtotal - discount + tax + serviceCharge);

  if (grandTotal === 0) throw new ValidationError("Total Rp0. Periksa harga dan diskon.");
  return { subtotal, discount, grandTotal, tax, serviceCharge };
}

// ─── Cash Payment (atomic) ──────────────────────

export async function processCashPayment(input: CashPaymentInput) {
  const order = await getPayableOrder(input.orderId, input.cashierId);

  // Recalculate total server-side
  const { subtotal, discount, grandTotal, tax, serviceCharge } = recalculateOrderTotal(order);

  // Validate cash amount
  if (input.amountTendered < grandTotal) {
    throw new ValidationError(
      `Jumlah uang tidak mencukupi. Total yang harus dibayar: Rp ${grandTotal.toLocaleString("id-ID")}, diterima: Rp ${input.amountTendered.toLocaleString("id-ID")}.`
    );
  }

  const changeAmount = input.amountTendered - grandTotal;
  const now = new Date();

  // Atomic: deduct inventory + create payment + complete order
  const result = await db.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: order.id, updatedAt: order.updatedAt, status: order.status },
      data: { status: "COMPLETED" },
    });
    if (!claimed.count) throw new ConflictError("Pesanan sudah berubah. Muat ulang sebelum membayar.");

    // Deduct inventory based on order items using recipe system FIRST inside transaction
    await deductInventoryForOrderInTx(tx, order.id, order.items.map(item => ({
      productId: item.productId,
      variantId: item.variantId ?? null,
      quantity: item.quantity,
    })), input.cashierId);

    // Award loyalty points if order is linked to a customer (1 point per Rp 10.000)
    if (order.customerId && grandTotal > 0) {
      const earnedPoints = Math.floor(grandTotal / 10000);
      if (earnedPoints > 0) {
        await addCustomerPointsInTx(
          tx,
          order.customerId,
          earnedPoints,
          order.id,
          `Poin dari transaksi ${order.orderNumber}`
        );
      }
    }

    const cash = {
        paymentMethod: "CASH",
        status: "PAID",
        amount: grandTotal,
        amountTendered: input.amountTendered,
        changeAmount,
        paidAt: now,
        createdById: input.cashierId,
    };
    const payment = order.payment
      ? await tx.payment.update({ where: { id: order.payment.id, status: {not: "PAID"} }, data: cash })
      : await tx.payment.create({ data: { ...cash, orderId: order.id } });

    // Mark order completed
    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "COMPLETED",
        subtotal,
        discount,
        tax,
        serviceCharge,
        grandTotal,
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

    return { payment, order: updatedOrder };
  });

  return result;
}

// ─── QRIS Initiate (create PENDING payment) ─────

export async function initiateQrisPayment(input: QrisPaymentInput) {
  const order = await getPayableOrder(input.orderId, input.cashierId);
  const { subtotal, discount, grandTotal, tax, serviceCharge } = recalculateOrderTotal(order);

  return db.$transaction(async tx => {
    await checkOrderStock(tx, order.items);
    const claimed = await tx.order.updateMany({
      where: { id: order.id, updatedAt: order.updatedAt, status: order.status },
      data: { status: "OPEN", subtotal, discount, tax, serviceCharge, grandTotal },
    });
    if (!claimed.count) throw new ConflictError("Pesanan sudah berubah. Muat ulang sebelum membayar.");
    const data = {
      paymentMethod: "QRIS", status: "PENDING", amount: grandTotal, createdById: input.cashierId,
    };
    const payment = order.payment
      ? await tx.payment.update({ where: { id: order.payment.id, status: {not: "PAID"} }, data })
      : await tx.payment.create({ data: { ...data, orderId: order.id } });
    return { payment, order: await tx.order.findUniqueOrThrow({ where: { id: order.id }, include: { customer: true, payment: true, items: { include: { addons: true } } } }) };
  });
}

// ─── QRIS Confirm (atomic) ──────────────────────

export async function confirmQrisPayment(input: ConfirmQrisInput) {
  const payment = await db.payment.findUnique({
    where: { id: input.paymentId, createdById: input.confirmedById },
    include: {
      order: {
        include: {
          items: {
            include: {
              product: true,
              variant: true,
              addons: { include: { addon: true } },
            },
          },
        },
      },
    },
  });

  if (!payment) throw new NotFoundError("Pembayaran");

  if (payment.status === "PAID") {
    throw new ConflictError("Pembayaran sudah dikonfirmasi.");
  }
  if (payment.status !== "PENDING") {
    throw new ConflictError(`Pembayaran dengan status "${payment.status}" tidak dapat dikonfirmasi.`);
  }
  if (payment.amount !== input.verifiedAmount || payment.order.grandTotal !== payment.amount) {
    throw new ConflictError("Nominal berubah. Periksa kembali pesanan dan dana yang masuk.");
  }
  if (payment.order.status !== "OPEN" || payment.paymentMethod !== "QRIS") {
    throw new ConflictError("Pesanan tidak lagi menunggu QRIS.");
  }

  const now = new Date();

  const result = await db.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: payment.orderId, status: "OPEN" },
      data: { status: "COMPLETED" },
    });
    if (!claimed.count) throw new ConflictError("Pesanan sudah berubah.");
    const updatedPayment = await tx.payment.update({
      where: { id: payment.id, status: "PENDING", updatedAt: payment.updatedAt },
      data: {
        status: "PAID",
        paidAt: now,
        confirmedById: input.confirmedById,
      },
    });

    const updatedOrder = await tx.order.update({
      where: { id: payment.orderId },
      data: { status: "COMPLETED" },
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

    // Deduct inventory using recipe system after payment confirmation
    await deductInventoryForOrderInTx(tx, payment.orderId, updatedOrder.items.map(item => ({
      productId: item.productId,
      variantId: item.variantId ?? null,
      quantity: item.quantity,
    })), input.confirmedById);

    // Award loyalty points if order is linked to a customer
    if (payment.order.customerId && payment.order.grandTotal > 0) {
      const earnedPoints = Math.floor(payment.order.grandTotal / 10000);
      if (earnedPoints > 0) {
        await addCustomerPointsInTx(
          tx,
          payment.order.customerId,
          earnedPoints,
          payment.order.id,
          `Poin dari transaksi ${payment.order.orderNumber}`
        );
      }
    }

    return { payment: updatedPayment, order: updatedOrder };
  });

  return result;
}

// ─── Cancel QRIS (from PENDING) ─────────────────

export async function cancelQrisPayment(paymentId: string, cashierId: string) {
  const payment = await db.payment.findUnique({
    where: { id: paymentId, createdById: cashierId },
  });

  if (!payment) throw new NotFoundError("Pembayaran");

  if (payment.status !== "PENDING") {
    throw new ConflictError("Hanya pembayaran PENDING yang dapat dibatalkan.");
  }

  const result = await db.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: payment.orderId, status: "OPEN" },
      data: { status: "OPEN" },
    });
    if (!claimed.count) throw new ConflictError("Pesanan sudah berubah.");
    const updatedPayment = await tx.payment.update({
      where: { id: paymentId, status: "PENDING", updatedAt: payment.updatedAt },
      data: { status: "CANCELLED" },
      include: { order: { include: { customer: true, items: { include: { addons: true } } } } },
    });

    return updatedPayment;
  });

  return result;
}

// ─── Get payment by ID ──────────────────────────

export async function getPaymentById(paymentId: string) {
  return db.payment.findUnique({
    where: { id: paymentId, order: { status: { not: "DELETED" } } },
    include: {
      createdBy: { select: { id: true, name: true } },
      confirmedBy: { select: { id: true, name: true } },
      order: {
        include: {
          items: {
            include: {
              product: true,
              variant: true,
              addons: { include: { addon: true } },
            },
          },
          payment: true,
          cashier: { select: { id: true, name: true } },
        },
      },
    },
  });
}

// ─── Get payment by order ID ────────────────────

export async function getPaymentByOrderId(orderId: string) {
  return db.payment.findUnique({
    where: { orderId, order: { status: { not: "DELETED" } } },
    include: {
      createdBy: { select: { id: true, name: true } },
      confirmedBy: { select: { id: true, name: true } },
      order: {
        select: {
          orderNumber: true,
          grandTotal: true,
          status: true,
        },
      },
    },
  });
}

// ─── Payment history ────────────────────────────

export async function listPayments(params: {
  page: number;
  pageSize: number;
  status?: PaymentStatus;
  method?: PaymentMethod;
}) {
  const where = {
    order: { status: { not: "DELETED" } },
    ...(params.status ? { status: params.status } : {}),
    ...(params.method ? { paymentMethod: params.method } : {}),
  };

  const [total, items] = await Promise.all([
    db.payment.count({ where }),
    db.payment.findMany({
      where,
      include: {
        order: {
          select: {
            orderNumber: true,
            grandTotal: true,
            status: true,
            cashier: { select: { name: true } },
          },
        },
        createdBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
  ]);

  return { items, total, page: params.page, pageSize: params.pageSize };
}
