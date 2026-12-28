import { db } from "@/lib/db";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CreateCustomerInput, UpdateCustomerInput } from "@/lib/validation/customer";
import type { Prisma } from "@prisma/client";

export async function listCustomers(params: {
  search?: string;
  page?: number;
  pageSize?: number;
  status?: "all" | "active" | "inactive";
}) {
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 20));

  const where: Prisma.CustomerWhereInput = {
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search } },
            { phone: { contains: params.search } },
            { email: { contains: params.search } },
          ],
        }
      : {}),
    ...(params.status === "active"
      ? { isActive: true }
      : params.status === "inactive"
        ? { isActive: false }
        : {}),
  };

  const [total, items] = await Promise.all([
    db.customer.count({ where }),
    db.customer.findMany({
      where,
      include: {
        _count: { select: { orders: { where: { status: { not: "DELETED" } } } } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { items, total, page, pageSize };
}

export async function getCustomer(id: string) {
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      pointsLog: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      orders: {
        where: { status: { not: "DELETED" } },
        take: 10,
        orderBy: { createdAt: "desc" },
        include: {
          items: {
            include: { product: true },
          },
        },
      },
      _count: { select: { orders: { where: { status: { not: "DELETED" } } }, pointsLog: true } },
    },
  });

  if (!customer) {
    throw new NotFoundError("Pelanggan");
  }

  return customer;
}

export async function createCustomer(input: CreateCustomerInput) {
  // Check unique phone if provided
  if (input.phone) {
    const existingPhone = await db.customer.findFirst({
      where: { phone: input.phone },
    });
    if (existingPhone) {
      throw new ConflictError(`Nomor telepon "${input.phone}" sudah terdaftar pada pelanggan lain.`);
    }
  }

  // Check unique email if provided
  if (input.email) {
    const existingEmail = await db.customer.findFirst({
      where: { email: input.email },
    });
    if (existingEmail) {
      throw new ConflictError(`Email "${input.email}" sudah terdaftar pada pelanggan lain.`);
    }
  }

  return db.customer.create({
    data: {
      name: input.name,
      phone: input.phone || null,
      email: input.email || null,
      notes: input.notes || null,
    },
  });
}

export async function updateCustomer(id: string, input: UpdateCustomerInput) {
  const existing = await db.customer.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError("Pelanggan");
  }

  if (input.phone && input.phone !== existing.phone) {
    const duplicate = await db.customer.findFirst({
      where: { phone: input.phone, NOT: { id } },
    });
    if (duplicate) {
      throw new ConflictError(`Nomor telepon "${input.phone}" sudah terdaftar pada pelanggan lain.`);
    }
  }

  if (input.email && input.email !== existing.email) {
    const duplicate = await db.customer.findFirst({
      where: { email: input.email, NOT: { id } },
    });
    if (duplicate) {
      throw new ConflictError(`Email "${input.email}" sudah terdaftar pada pelanggan lain.`);
    }
  }

  return db.customer.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
      ...(input.email !== undefined ? { email: input.email || null } : {}),
      ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function deleteCustomer(id: string) {
  const customer = await db.customer.findUnique({
    where: { id },
    include: { _count: { select: { orders: true } } },
  });

  if (!customer) {
    throw new NotFoundError("Pelanggan");
  }

  if (customer._count.orders > 0) {
    // Deactivate instead of hard deleting to preserve transaction history
    return db.customer.update({
      where: { id },
      data: { isActive: false },
    });
  }

  return db.customer.delete({ where: { id } });
}

/**
 * Add or deduct customer loyalty points inside an existing Prisma transaction.
 * 1 point is awarded per Rp 10.000 spent.
 */
export async function addCustomerPointsInTx(
  tx: Prisma.TransactionClient,
  customerId: string,
  points: number,
  orderId?: string | null,
  note?: string,
  type: "EARN" | "REDEEM" | "ADJUSTMENT" = "EARN"
) {
  await tx.$queryRaw`SELECT id FROM "Customer" WHERE id = ${customerId} FOR UPDATE`;
  const customer = await tx.customer.findUnique({ where: { id: customerId } });
  if (!customer) return;

  const newTotalPoints = Math.max(0, customer.points + points);

  await tx.customerPoint.create({
    data: {
      customerId,
      points,
      type,
      orderId: orderId || null,
      note: note || `Poin dari transaksi pesanan`,
    },
  });

  await tx.customer.update({
    where: { id: customerId },
    data: { points: newTotalPoints },
  });
}
