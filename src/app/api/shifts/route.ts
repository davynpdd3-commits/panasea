import { NextRequest } from "next/server";
import { z } from "zod";
import { apiHandler, created, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import {
  openShift,
  getActiveShiftSummary,
  listShifts,
} from "@/lib/services/shift-service";

export const dynamic = "force-dynamic";

const openShiftSchema = z.object({
  openingCash: z.number().int().min(0, "Modal awal kas tidak boleh negatif"),
  notes: z.string().optional(),
});

export const GET = apiHandler(async (request: NextRequest) => {
  const session = await requireSession();
  requirePermission(session, "pos.access");

  const { searchParams } = new URL(request.url);
  const isHistory = searchParams.get("history") === "true";

  if (isHistory) {
    requirePermission(session, "transactions.view");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") || "20", 10)));
    const cashierId = searchParams.get("cashierId") || undefined;
    const status = (searchParams.get("status") as "OPEN" | "CLOSED") || undefined;

    const result = await listShifts({ page, pageSize, cashierId, status });
    return ok(result);
  }

  // Otherwise return active shift summary for current user
  const activeShift = await getActiveShiftSummary(session.user.id);
  return ok({ activeShift });
});

export const POST = apiHandler(async (request: NextRequest) => {
  const session = await requireSession();
  requirePermission(session, "pos.access");

  const body = await request.json();
  const input = openShiftSchema.parse(body);

  const shift = await openShift({
    cashierId: session.user.id,
    openingCash: input.openingCash,
    notes: input.notes,
  });

  return created({ shift });
});
