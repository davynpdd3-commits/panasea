import { db } from "@/lib/db";
import { AppError, NotFoundError, ValidationError } from "@/lib/errors";
import { ADJUSTMENT_REASONS, type AdjustStockInput } from "@/lib/validation/inventory";
import type { Prisma } from "@prisma/client";

type MovementType = "STOCK_IN" | "STOCK_OUT" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";

const INCREASING_TYPES = new Set<MovementType>(["STOCK_IN", "ADJUSTMENT_IN"]);

interface RecordMovementInput {
  ingredientId: string;
  type: MovementType;
  quantity: number;
  referenceType?: string;
  referenceId?: string;
  note?: string | null;
  createdById: string;
}

/**
 * The ONLY function that writes an InventoryMovement row and mutates
 * Ingredient.currentStock — always together, inside one DB transaction,
 * so it's impossible for a movement to be recorded without the stock
 * actually changing, or vice versa (BATCH 3 brief section 9).
 *
 * Ready to be called with type "PURCHASE"/"SALE"/etc. once those flows
 * exist in a later batch — the ledger mechanics don't need to change.
 */
export async function recordMovement(input: RecordMovementInput) {
  return db.$transaction(async (tx) => {
    return recordMovementInTx(tx, input);
  });
}

/**
 * Same as recordMovement but accepts an existing Prisma transaction client,
 * so it can be composed inside a larger atomic operation (e.g. payment +
 * order completion + inventory deduction all in one transaction).
 */
export async function recordMovementInTx(
  tx: Prisma.TransactionClient,
  input: RecordMovementInput
) {
  await tx.$queryRaw`SELECT id FROM "Ingredient" WHERE id = ${input.ingredientId} FOR UPDATE`;
  const ingredient = await tx.ingredient.findUnique({
    where: { id: input.ingredientId },
    include: { unit: true },
  });
  if (!ingredient) throw new NotFoundError("Bahan baku");

  const delta = INCREASING_TYPES.has(input.type) ? input.quantity : -input.quantity;
  const nextStock = balance(ingredient.currentStock, delta);

  if (nextStock < 0) {
    throw insufficient([shortage(ingredient, input.quantity)]);
  }

  const movement = await tx.inventoryMovement.create({
    data: {
      ingredientId: input.ingredientId,
      type: input.type,
      quantity: input.quantity,
      unitId: ingredient.unitId,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      note: input.note ?? null,
      createdById: input.createdById,
    },
  });

  const updatedIngredient = await tx.ingredient.update({
    where: { id: input.ingredientId },
    data: { currentStock: nextStock },
    include: { unit: true },
  });

  return { movement, ingredient: updatedIngredient };
}

const REASON_LABELS: Record<(typeof ADJUSTMENT_REASONS)[number], string> = {
  DAMAGED: "Rusak",
  EXPIRED: "Kedaluwarsa",
  WASTE: "Terbuang",
  COUNTING_CORRECTION: "Koreksi hitung fisik",
  SYSTEM_CORRECTION: "Koreksi sistem",
};

export async function adjustStock(ingredientId: string, input: AdjustStockInput, userId: string) {
  const type: MovementType = input.direction === "IN" ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT";
  const reasonLabel = REASON_LABELS[input.reason];
  const note = input.note ? `${reasonLabel} — ${input.note}` : reasonLabel;

  return recordMovement({
    ingredientId,
    type,
    quantity: input.quantity,
    referenceType: "ADJUSTMENT",
    note,
    createdById: userId,
  });
}

export async function getMovementHistory(ingredientId: string, page: number, pageSize: number) {
  const [total, items] = await Promise.all([
    db.inventoryMovement.count({ where: { ingredientId } }),
    db.inventoryMovement.findMany({
      where: { ingredientId },
      include: { unit: true, createdBy: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { items, total, page, pageSize };
}

/** Used by the main dashboard for a quick "N bahan stok menipis" summary. */
export async function countLowStock() {
  const ingredients = await db.ingredient.findMany({
    where: { isActive: true },
    select: { currentStock: true, minimumStock: true },
  });
  return ingredients.filter((i) => i.currentStock <= i.minimumStock).length;
}

// ─── Recipe-based inventory deduction ───────────

interface OrderItemForDeduction {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

type Stock = { name: string; currentStock: number; unit: { symbol: string } };

// Avoid a phantom shortage from floating point subtraction, e.g. 0.3 - 0.1 - 0.2.
function balance(stock: number, delta: number) {
  const result = stock + delta;
  return Math.abs(result) <= Number.EPSILON * Math.max(Math.abs(stock), Math.abs(delta)) * 8 ? 0 : result;
}

function shortage(ingredient: Stock, needed: number) {
  const qty = (n: number) => n.toLocaleString("id-ID", { maximumSignificantDigits: 12 }) + " " + ingredient.unit.symbol;
  return ingredient.name + " kurang " + qty(needed - ingredient.currentStock) +
    ". Perlu " + qty(needed) + ", tersedia " + qty(ingredient.currentStock) + ".";
}

function insufficient(messages: string[]) {
  return new AppError(messages.join("\n"), { statusCode: 422, code: "INSUFFICIENT_STOCK" });
}

// Use the same variant fallback and totals at checkout and when recording the sale.
// A preflight is not a reservation. recordMovementInTx locks and rechecks before writing.
export async function checkOrderStock(tx: Prisma.TransactionClient, items: OrderItemForDeduction[]) {
  const recipes = await tx.recipe.findMany({
    where: { isActive: true, productId: { in: [...new Set(items.map(i => i.productId))] } },
    select: { productId: true, variantId: true, items: {
      select: { quantity: true, ingredient: { select: {
        id: true, name: true, currentStock: true, unit: { select: { symbol: true } },
      } } },
    } },
    orderBy: { createdAt: "asc" },
  });
  const totals = new Map<string, { ingredient: Stock; quantity: number }>();
  for (const item of items) {
    const variants = recipes.filter(r => r.productId === item.productId);
    const recipe = variants.find(r => r.variantId === item.variantId) ?? variants.find(r => !r.variantId);
    for (const { ingredient, quantity } of recipe?.items ?? []) {
      const previous = totals.get(ingredient.id)?.quantity ?? 0;
      totals.set(ingredient.id, { ingredient, quantity: previous + quantity * item.quantity });
    }
  }
  const missing: string[] = [];
  for (const { ingredient, quantity } of totals.values()) {
    if (balance(ingredient.currentStock, -quantity) < 0) missing.push(shortage(ingredient, quantity));
  }
  if (missing.length) throw insufficient(missing);
  return totals;
}

export async function deductInventoryForOrderInTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  items: OrderItemForDeduction[],
  cashierId: string
) {
  const totals = await checkOrderStock(tx, items);
  // Orders sharing multiple ingredients acquire locks in the same order.
  for (const ingredientId of [...totals.keys()].sort()) {
    await recordMovementInTx(tx, {
      ingredientId,
      type: "STOCK_OUT",
      quantity: totals.get(ingredientId)!.quantity,
      referenceType: "SALE",
      referenceId: orderId,
      note: "Penjualan pesanan",
      createdById: cashierId,
    });
  }
}
