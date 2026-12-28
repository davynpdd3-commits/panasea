import { db } from "@/lib/db";
import { PosLayout } from "@/components/pos/PosLayout";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { getActiveShiftSummary } from "@/lib/services/shift-service";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function PosPage() {
  const session = await requireSession();

  if (!hasPermission(session, "pos.access")) {
    redirect("/");
  }

  const [categories, products, addons, heldOrders, storeSettings, activeShift] = await Promise.all([
    db.category.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    db.product.findMany({
      where: { isActive: true },
      include: {
        variants: {
          where: { isActive: true },
          orderBy: { price: "asc" },
        },
        addons: {
          where: { addon: { isActive: true } },
          include: { addon: true },
        },
      },
      orderBy: { name: "asc" },
    }),
    db.addon.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    db.order.findMany({
      where: { cashierId: session.user.id, status: { in: ["HELD", "OPEN", "DRAFT"] } },
      orderBy: { updatedAt: "desc" },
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
      },
    }),
    db.storeSetting.findFirst(),
    getActiveShiftSummary(session.user.id),
  ]);

  return (
    <div className="-m-4 flex h-[calc(100vh-theme(spacing.16)-theme(spacing.8))] flex-col md:-m-8 md:h-[calc(100vh-theme(spacing.16)-theme(spacing.16))]">
      <PosLayout
        categories={categories}
        products={products}
        addons={addons}
        initialHeldOrders={heldOrders}
        storeSettings={storeSettings}
        initialActiveShift={activeShift}
      />
    </div>
  );
}

