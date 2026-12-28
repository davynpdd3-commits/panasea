import { db } from '@/lib/db';

/**
 * Parse a YYYY-MM-DD string as LOCAL time (not UTC) to avoid Asia/Jakarta off-by-one.
 * new Date("2024-01-01") parses as UTC midnight → Dec 31 17:00 WIB.
 * This version constructs the date in local time.
 */
function parseLocalDate(iso: string): Date {
  const [y = 2026, m = 1, d = 1] = iso.split('-').map(Number);
  // Report dates are selected in Asia/Jakarta. Avoid depending on server TZ.
  return new Date(Date.UTC(y, m - 1, d) - 7 * 60 * 60 * 1000);
}

/**
 * Helper to parse optional ISO date strings and default to a range.
 * Returns start and end Date objects inclusive (local time).
 */
function parseDateRange(from?: string, to?: string) {
  const now = new Date();
  const jakartaToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  const [year, month, day] = jakartaToday.split("-").map(Number);
  const defaultFrom = new Date(Date.UTC(year!, month! - 1, day! - 30) - 7 * 60 * 60 * 1000);
  const start = from ? parseLocalDate(from) : defaultFrom;
  const end = to
    ? new Date(parseLocalDate(to).getTime() + 24 * 60 * 60 * 1000 - 1)
    : now;
  return { start, end };
}

/** Sales summary based on PAID payments only */
export async function getSalesSummary(params: { from?: string; to?: string }) {
  const { start, end } = parseDateRange(params.from, params.to);

  // Revenue and transaction count from PAID payments
  const payments = await db.payment.findMany({
    where: {
      status: 'PAID',
      createdAt: { gte: start, lte: end },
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
    where: { status: 'PAID', createdAt: { gte: start, lte: end } },
    select: { amount: true, createdAt: true },
  });

  // Explicitly type the map to avoid TS index errors
  const dailyMap: { [key: string]: number } = {};
  payments.forEach((p) => {
    if (!p.createdAt) return; // safety check
    const day = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(p.createdAt);
    dailyMap[day] = (dailyMap[day] ?? 0) + p.amount;
  });

  // Include days without sales so averages and chart dates match the selected period.
  const daily: { date: string; amount: number }[] = [];
  const lastDay = new Date(end);
  const startDay = new Date(start);
  for (let cursor = startDay; cursor <= lastDay; cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000)) {
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(cursor);
    daily.push({ date, amount: dailyMap[date] ?? 0 });
  }

  return daily;
}

/** Top selling products based on quantity sold */
export async function getTopProducts(params: { from?: string; to?: string; limit?: number }) {
  const { start, end } = parseDateRange(params.from, params.to);

  // Get payments to filter orders
  const paidOrders = await db.payment.findMany({
    where: { status: 'PAID', createdAt: { gte: start, lte: end } },
    select: { orderId: true },
  });
  const orderIds = paidOrders.map((p) => p.orderId);

  const items = await db.orderItem.groupBy({
    by: ['productId'],
    where: { orderId: { in: orderIds } },
    _sum: { quantity: true, lineTotal: true },
    orderBy: { _sum: { quantity: 'desc' } },
    take: params.limit ?? 10,
  });

  // Populate product names
  const products = await db.product.findMany({
    where: { id: { in: items.map((i) => i.productId) } },
    select: { id: true, name: true },
  });

  const result = items.map((i) => {
    const prod = products.find((p) => p.id === i.productId);
    return {
      productId: i.productId,
      name: prod?.name ?? 'Unknown',
      quantitySold: i._sum?.quantity ?? 0,
      revenue: i._sum?.lineTotal ?? 0,
    };
  });

  return result;
}

/** Payment method breakdown for PAID payments */
export async function getPaymentBreakdown(params: { from?: string; to?: string }) {
  const { start, end } = parseDateRange(params.from, params.to);

  const breakdown = await db.payment.groupBy({
    by: ['paymentMethod'],
    where: { status: 'PAID', createdAt: { gte: start, lte: end } },
    _sum: { amount: true },
  });

  return breakdown.map((b) => ({ method: b.paymentMethod, amount: b._sum?.amount ?? 0 }));
}

/** Transaction status counts (independent of payment status) */
export async function getTransactionStatusCounts(params: { from?: string; to?: string }) {
  const { start, end } = parseDateRange(params.from, params.to);

  const counts = await db.order.groupBy({
    by: ['status'],
    where: { createdAt: { gte: start, lte: end } },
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
