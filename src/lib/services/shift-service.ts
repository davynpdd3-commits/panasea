import { businessDay, dayStart } from "@/lib/business-day";
import { db } from "@/lib/db";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";

export interface OpenShiftInput {
  cashierId: string;
  openingCash: number;
  notes?: string;
}

export interface CloseShiftInput {
  shiftId: string;
  cashierId: string;
  closingCash: number;
  notes?: string;
}

/**
 * Opens a new shift for a cashier.
 */
export async function openShift(input: OpenShiftInput) {
  if (input.openingCash < 0) {
    throw new ValidationError("Modal awal kas (opening cash) tidak boleh negatif.");
  }

  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${input.cashierId} FOR UPDATE`;
    // Check if cashier already has an active OPEN shift
    const existing = await tx.shift.findFirst({
      where: { cashierId: input.cashierId, status: "OPEN" },
    });

    if (existing) {
      throw new ConflictError("Anda sudah memiliki shift yang sedang aktif. Silakan tutup shift sebelumnya terlebih dahulu.");
    }

    return tx.shift.create({
      data: {
        cashierId: input.cashierId,
        openingCash: input.openingCash,
        status: "OPEN",
        notes: input.notes?.trim() || null,
      },
      include: {
        cashier: { select: { id: true, name: true, email: true } },
      },
    });
  });
}

/**
 * Returns a summary of the active shift for a given cashier.
 * Includes opening cash, cash sales amount (sum of CASH payments), expected cash, and status.
 */
export async function getActiveShiftSummary(cashierId: string) {
  const shift = await db.shift.findFirst({
    where: { cashierId, status: "OPEN" },
    include: { cashier: { select: { id: true, name: true, email: true } } },
    orderBy: { openedAt: "desc" },
  });

  if (!shift) return null;

  // Sum of completed CASH payments for this cashier created during this shift
  const cashPayments = await db.payment.aggregate({
    _sum: { amount: true },
    where: {
      paymentMethod: "CASH",
      status: "PAID",
      createdById: cashierId,
      paidAt: {
        gte: shift.openedAt,
        lte: shift.closedAt ?? new Date(),
      },
    },
  });

  // Also calculate QRIS payments for informational display
  const qrisPayments = await db.payment.aggregate({
    _sum: { amount: true },
    where: {
      paymentMethod: "QRIS",
      status: "PAID",
      createdById: cashierId,
      paidAt: {
        gte: shift.openedAt,
        lte: shift.closedAt ?? new Date(),
      },
    },
  });

  const cashSales = cashPayments._sum?.amount ?? 0;
  const qrisSales = qrisPayments._sum?.amount ?? 0;
  const expectedCash = shift.openingCash + cashSales;

  return {
    id: shift.id,
    cashierId: shift.cashierId,
    cashierName: shift.cashier?.name ?? "",
    status: shift.status,
    openedAt: shift.openedAt,
    closedAt: shift.closedAt,
    openingCash: shift.openingCash,
    cashSales,
    qrisSales,
    expectedCash,
    notes: shift.notes,
  };
}

/**
 * Closes an active shift with physical cash count and reconciles discrepancy.
 */
export async function closeShift(input: CloseShiftInput) {
  const shift = await db.shift.findUnique({
    where: { id: input.shiftId },
    include: { cashier: true },
  });

  if (!shift) {
    throw new NotFoundError("Shift kasir");
  }

  if (shift.cashierId !== input.cashierId) throw new ConflictError("Shift ini milik kasir lain.");
  if (shift.status !== "OPEN") {
    throw new ConflictError("Shift ini sudah ditutup.");
  }

  // Calculate actual system cash sales
  const summary = await getActiveShiftSummary(shift.cashierId);
  const expectedCash = summary?.expectedCash ?? shift.openingCash;
  const cashDiff = input.closingCash - expectedCash;
  const now = new Date();

  return db.shift.update({
    where: { id: input.shiftId, status: "OPEN" },
    data: {
      closingCash: input.closingCash,
      cashDiff,
      status: "CLOSED",
      closedAt: now,
      notes: input.notes?.trim() || shift.notes,
    },
    include: {
      cashier: { select: { id: true, name: true, email: true } },
    },
  });
}

/**
 * Paginated list of shift history.
 */
export async function listShifts(params: {
  page?: number;
  pageSize?: number;
  cashierId?: string;
  status?: "OPEN" | "CLOSED";
}) {
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 20));

  const where = {
    ...(params.cashierId ? { cashierId: params.cashierId } : {}),
    ...(params.status ? { status: params.status } : {}),
  };

  const [total, items] = await Promise.all([
    db.shift.count({ where }),
    db.shift.findMany({
      where,
      include: {
        cashier: { select: { id: true, name: true } },
      },
      orderBy: { openedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { items, total, page, pageSize };
}

/** Helper used by dashboard to fetch owner‑only aggregates */
export async function getOwnerDashboardStats() {
  const startOfDay = dayStart(businessDay());

  // Completed (PAID) payments today
  const paymentsToday = await db.payment.aggregate({
    _sum: { amount: true },
    _count: { _all: true },
    where: {
      status: "PAID",
      paidAt: { gte: startOfDay },
    },
  });

  const cashToday = await db.payment.aggregate({
    _sum: { amount: true },
    where: { paymentMethod: "CASH", status: "PAID", paidAt: { gte: startOfDay } },
  });

  const qrisToday = await db.payment.aggregate({
    _sum: { amount: true },
    where: { paymentMethod: "QRIS", status: "PAID", paidAt: { gte: startOfDay } },
  });

  const transactionCount = await db.payment.count({
    where: { status: "PAID", paidAt: { gte: startOfDay } },
  });

  // Top‑selling products today (by quantity)
  const topProductGroups = await db.orderItem.groupBy({
    by: ["productId"],
    _sum: { quantity: true, lineTotal: true },
    where: {
      order: {
        status: "COMPLETED",
        payment: { status: "PAID", paidAt: { gte: startOfDay } },
      },
    },
    orderBy: { _sum: { quantity: "desc" } },
    take: 5,
  });

  const productIds = topProductGroups.map((p) => p.productId);
  const products = await db.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, name: true },
  });

  const productMap = new Map(products.map((p) => [p.id, p.name]));

  return {
    revenueToday: paymentsToday._sum.amount ?? 0,
    transactionCount,
    cashRevenue: cashToday._sum.amount ?? 0,
    qrisRevenue: qrisToday._sum.amount ?? 0,
    topProducts: topProductGroups.map((p) => ({
      productId: p.productId,
      name: productMap.get(p.productId) || "Produk",
      quantity: p._sum?.quantity ?? 0,
      revenue: p._sum?.lineTotal ?? 0,
    })),
  };
}

