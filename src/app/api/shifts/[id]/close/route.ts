import { NextRequest } from "next/server";
import { z } from "zod";
import { apiHandler, ok } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { closeShift } from "@/lib/services/shift-service";

export const dynamic = "force-dynamic";

const closeShiftSchema = z.object({
  closingCash: z.number().int().min(0, "Jumlah kas akhir fisik tidak boleh negatif"),
  notes: z.string().optional(),
});

export const POST = apiHandler(async (
  request: NextRequest,
  { params }: { params: { id: string } }
) => {
  const session = await requireSession();
  requirePermission(session, "pos.access");

  const body = await request.json();
  const input = closeShiftSchema.parse(body);

  const shift = await closeShift({
    shiftId: params.id,
    cashierId: session.user.id,
    closingCash: input.closingCash,
    notes: input.notes,
  });

  return ok({ shift });
});
