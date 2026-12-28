import { db } from '@/lib/db';

import { businessDay, DAY, parseDateRange } from "@/lib/business-day";

/** Sales summary based on PAID payments only */
export async function getSalesSummary(params: { from?: string; to?: string }) {
  const { start, end } = parseDateRange(params.from, params.to);

  // Revenue and transaction count from PAID payments
  const payments = await db.payment.findMany({
    where: {
      status: 'PAID',
      paidAt: { gte: start, lt: end },
    },
    select: { amount: true, orderId: true },
  });

  const revenue = payments.reduce((sum, p) => sum + p.amount, 0);
  const transactionCount = payments.length;

  // Total items sold (from order items of orders that have a PAID payment)
  const orderIds = payments.map((p) => p.orderId);
  const items = await db.orderItem.findMany({
    where: { orderId: { in: orderIds } },
    select: { quantity: true },
  });
  const totalItemsSold = items.reduce((sum, i) => sum + i.quantity, 0);

  // Average transaction value
  const avgTransaction = transactionCount ? Math.round(revenue / transactionCount) : 0;

  return { revenue, transactionCount, avgTransaction, totalItemsSold };
}

/** Daily sales trend (revenue per day) */
export async function getDailySales(params: { from?: string; to?: string }) {
  const { start, end } = parseDateRange(params.from, params.to);

  const payments = await db.payment.findMany({
    where: { status: 'PAID', paidAt: { gte: start, lt: end } },
    select: { amount: true, paidAt: true },
  });

  const dailyMap = new Map<string, number>();
  for (const payment of payments) {
    if (!payment.paidAt) continue;
    const day = businessDay(payment.paidAt);
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + payment.amount);
  }
  const daily = [];
  for (let time = start.getTime(); time < end.getTime(); time += DAY) {
    const date = businessDay(new Date(time));
    daily.push({ date, amount: dailyMap.get(date) ?? 0 });
  }
  return daily;
}

/** Top selling products based on quantity sold */
export async function getTopProducts(params: { from?: string; to?: string; limit?: number }) {
  const { start, end } = parseDateRange(params.from, params.to);

  // Get payments to filter orders
  const paidOrders = await db.payment.findMany({
    where: { status: 'PAID', paidAt: { gte: start, lt: end } },
    select: { orderId: true },
  });
  const orderIds = paidOrders.map((p) => p.orderId);

  const items = await db.orderItem.groupBy({
    by: ['productId'],
    where: { orderId: { in: orderIds } },
    _sum: { quantity: true, lineTotal: true },

  });

  const sold = new Map(items.map(item => [item.productId, item._sum]));
  const products = await db.product.findMany({
    where: { OR: [
      { isActive: true, category: { isActive: true }, createdAt: { lt: end } },
      { id: { in: Array.from(sold.keys()) } },
    ] },
    select: { id: true, name: true, sku: true },
  });
  return products.map(product => ({
    productId: product.id,
    name: product.sku ? product.name + " · " + product.sku : product.name,
    quantitySold: sold.get(product.id)?.quantity ?? 0,
    revenue: sold.get(product.id)?.lineTotal ?? 0,
  })).sort((a,b) => b.quantitySold - a.quantitySold || a.name.localeCompare(b.name, "id"))
    .slice(0, params.limit);
}

/** Payment method breakdown for PAID payments */
export async function getPaymentBreakdown(params: { from?: string; to?: string }) {
  const { start, end } = parseDateRange(params.from, params.to);

  const breakdown = await db.payment.groupBy({
    by: ['paymentMethod'],
    where: { status: 'PAID', paidAt: { gte: start, lt: end } },
    _sum: { amount: true },
  });

  return breakdown.map((b) => ({ method: b.paymentMethod, amount: b._sum?.amount ?? 0 }));
}

/** Transaction status counts (independent of payment status) */
export async function getTransactionStatusCounts(params: { from?: string; to?: string }) {
  const { start, end } = parseDateRange(params.from, params.to);

  const counts = await db.order.groupBy({
    by: ['status'],
    where: { status: { not: 'DELETED' }, createdAt: { gte: start, lt: end } },
    _count: { status: true },
  });

  // Ensure all known statuses appear even if zero
  const allStatuses = ['DRAFT', 'HELD', 'OPEN', 'CANCELLED', 'COMPLETED'];
  const map: Record<string, number> = {};
  allStatuses.forEach((s) => (map[s] = 0));
  counts.forEach((c) => {
    map[c.status] = c._count?.status ?? 0;
  });

  return map;
}
