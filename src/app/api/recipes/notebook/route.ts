import { apiHandler, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { ValidationError } from "@/lib/errors";
import { notebook, recipeNote } from "@/lib/validation/notebook";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async () => {
  requirePermission(await requireSession(), "recipes.view");
  const [table] = await db.$queryRaw<{present: boolean}[]>`SELECT to_regclass('"RecipeNote"') IS NOT NULL AS present`;
  const rows = table?.present ? await db.recipeNote.findMany({ orderBy: { key: "asc" } }) : [];
  return ok({ recipes: rows.map(row => recipeNote.parse(row.entry)) });
});

export const POST = apiHandler(async (request: Request) => {
  const session = await requireSession();
  requirePermission(session, "recipes.view");
  requirePermission(session, "recipes.manage");
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new ValidationError("Gunakan berkas resep JSON.");
  }
  const body = await request.text();
  if (body.length > 512000) throw new ValidationError("Berkas terlalu besar.");
  let parsed: unknown;
  try { parsed = JSON.parse(body); }
  catch { throw new ValidationError("Format JSON tidak valid."); }
  const { recipes } = notebook.parse(parsed);
  const result = await db.$transaction(async tx => {
    // Production builds run prisma generate only. Bootstrap this single additive
    // migration on the first explicit import if the migration hasn't run yet.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(710028)`;
    const [table] = await tx.$queryRaw<{present: boolean}[]>`SELECT to_regclass('"RecipeNote"') IS NOT NULL AS present`;
    if (!table?.present) {
      await tx.$executeRaw`CREATE TABLE IF NOT EXISTS "RecipeNote" (
        "key" TEXT PRIMARY KEY, "entry" JSONB NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`;
    }
    const saved = await tx.recipeNote.createMany({
      data: recipes.map(entry => ({
        key: entry.kind + "/" + entry.name.toLowerCase().replace(/\s+/g, " "), entry,
      })),
      skipDuplicates: true,
    });
    return { added: saved.count, skipped: recipes.length - saved.count };
  });
  return ok(result);
});
