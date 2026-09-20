import { requireSession } from "@/lib/auth/session";
import { requirePermission, hasPermission } from "@/lib/auth/permissions";
import { listUsers, listRoles } from "@/lib/services/user-service";
import { EmployeesManager } from "@/components/employees/EmployeesManager";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const session = await requireSession();
  requirePermission(session, "employees.view");

  const canManage = hasPermission(session, "employees.manage");
  const [employees, roles] = await Promise.all([listUsers(), listRoles()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Data Karyawan</h1>
        <p className="text-sm text-ink-muted mt-0.5">
          Kelola data staf, peran hak akses (Role), dan status aktif akun karyawan PANASEA.
        </p>
      </div>

      <EmployeesManager
        initialEmployees={employees}
        roles={roles}
        canManage={canManage}
      />
    </div>
  );
}
