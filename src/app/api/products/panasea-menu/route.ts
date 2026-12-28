import { apiHandler, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { menu } from "@/lib/panasea-menu";

export const dynamic = "force-dynamic";
const key = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

export const POST = apiHandler(async () => {
  const session = await requireSession();
  requirePermission(session, "products.manage");

  const result = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(710028)`;
    const products = await tx.product.findMany({
      select: { id: true, name: true, price: true, isActive: true, categoryId: true,
        variants: { where: { isActive: true }, select: { price: true } } },
      orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    });
    let added = 0;
    let updated = 0;
    const duplicates: string[] = [];
    for (const group of menu) {
      const category = await tx.category.upsert({
        where: { name: group.category }, update: { isActive: true }, create: { name: group.category },
      });
      for (const [name, price] of group.items) {
        const matches = products.filter(p => key(p.name) === key(name) ||
          (name === "One Peach Americano" && key(p.name) === "one piece americano"));
        if (matches.length > 1) duplicates.push(name);
        // Prefer an exact existing offer. Keep product IDs, recipes and order history.
        const current = (name === "One Peach Americano" ? matches.find(p => key(p.name) === key(name)) : undefined) ?? matches.find(p => p.isActive && (p.price === price ||
          p.variants.some(v => v.price === price))) ?? matches[0];
        if (!current) {
          await tx.product.create({ data: { name, categoryId: category.id, price: price ?? 0, isActive: price !== null } });
          added++;
          continue;
        }
        // Never reset a price the owner has filled in for an unpriced menu item.
        if (price === null) {
          for (const item of matches.filter(p => !p.price && p.isActive)) {
            await tx.product.update({ where: { id: item.id }, data: { isActive: false } });
            updated++;
          }
          continue;
        }
        const addOption = current.variants.length > 0 && !current.variants.some(v => v.price === price);
        const rename = name === "One Peach Americano" && current.name !== name;
        if (!rename && current.price === price && current.isActive && current.categoryId === category.id && !addOption) continue;
        await tx.product.update({
          where: { id: current.id },
          data: { ...(rename ? { name } : {}), categoryId: category.id, price, isActive: true,
            variants: addOption ? { create: { name: "Menu Panasea", price } } : undefined },
        });
        updated++;
      }
    }
    return { added, updated, duplicates };
  }, { timeout: 30000 });
  return ok(result);
});
