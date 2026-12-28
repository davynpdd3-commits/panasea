import { z } from "zod";

const title = z.string().trim().min(1).max(120);
const amount = z.number().nonnegative().int().max(2147483647);
export const recipeNote = z.object({
  name: title,
  product: title.optional(),
  kind: z.enum(["Minuman", "Persiapan", "Catatan HPP"]),
  notes: z.string().trim().max(1200),
  items: z.array(z.object({
    name: title,
    qty: z.number().positive().finite().max(1000000).nullable(),
    unit: z.string().trim().max(24),
    cost: amount.optional(),
  })).min(1).max(50),
  hpp: amount.optional(),
  price: amount.optional(),
});
export const notebook = z.object({ version: z.literal(1), recipes: z.array(recipeNote).min(1).max(100) });
export type RecipeNote = z.infer<typeof recipeNote>;
