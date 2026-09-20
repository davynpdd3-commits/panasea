import { requireSession } from "@/lib/auth/session";
import { requirePermission, hasPermission } from "@/lib/auth/permissions";
import { CustomersManager } from "@/components/customers/CustomersManager";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const session = await requireSession();
  requirePermission(session, "customers.view");

  const canManage = Boolean(session && hasPermission(session, "customers.manage"));

  return <CustomersManager canManage={canManage} />;
}

