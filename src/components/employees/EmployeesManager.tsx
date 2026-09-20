"use client";

import { useState } from "react";
import {
  UserCog,
  Shield,
  Mail,
  Calendar,
  CheckCircle2,
  XCircle,
  Plus,
  Edit2,
  KeyRound,
  Power,
  Search,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api-client";

interface Role {
  id: string;
  name: string;
  description?: string | null;
}

interface Employee {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  roleId: string;
  createdAt: string | Date;
  role: string;
  roleDetails?: Role;
}

interface EmployeesManagerProps {
  initialEmployees: Employee[];
  roles: Role[];
  canManage: boolean;
}

export function EmployeesManager({
  initialEmployees,
  roles,
  canManage,
}: EmployeesManagerProps) {
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [search, setSearch] = useState("");
  const { showToast } = useToast();

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<Employee | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    roleId: roles[0]?.id || "",
    isActive: true,
  });

  const [editFormData, setEditFormData] = useState({
    name: "",
    email: "",
    roleId: "",
  });

  const [newPassword, setNewPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filtered employees
  const filteredEmployees = employees.filter((emp) => {
    const q = search.toLowerCase();
    return (
      emp.name.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q) ||
      emp.role.toLowerCase().includes(q)
    );
  });

  // Handle Add Employee
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const created = await apiRequest<Employee>("/api/users", {
        method: "POST",
        body: JSON.stringify(formData),
      });

      setEmployees((prev) => [...prev, created]);
      showToast(`Karyawan ${created.name} berhasil didaftarkan.`, "success");
      setIsAddOpen(false);
      setFormData({
        name: "",
        email: "",
        password: "",
        roleId: roles[0]?.id || "",
        isActive: true,
      });
    } catch (err: any) {
      showToast(err.message || "Gagal mendaftarkan karyawan.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Edit Employee
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;

    setIsSubmitting(true);
    try {
      const updated = await apiRequest<Employee>(`/api/users/${editingEmployee.id}`, {
        method: "PUT",
        body: JSON.stringify(editFormData),
      });

      setEmployees((prev) =>
        prev.map((emp) => (emp.id === updated.id ? updated : emp))
      );
      showToast(`Data ${updated.name} berhasil diperbarui.`, "success");
      setEditingEmployee(null);
    } catch (err: any) {
      showToast(err.message || "Gagal memperbarui data karyawan.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle Active Status
  const handleToggleActive = async (emp: Employee) => {
    try {
      const updated = await apiRequest<Employee>(`/api/users/${emp.id}`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !emp.isActive }),
      });

      setEmployees((prev) =>
        prev.map((e) => (e.id === updated.id ? updated : e))
      );
      showToast(
        `Status ${emp.name} diubah menjadi ${updated.isActive ? "Aktif" : "Nonaktif"}.`,
        "success"
      );
    } catch (err: any) {
      showToast(err.message || "Gagal mengubah status karyawan.", "error");
    }
  };

  // Reset Password
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget) return;

    setIsSubmitting(true);
    try {
      await apiRequest(`/api/users/${passwordTarget.id}/password`, {
        method: "POST",
        body: JSON.stringify({ password: newPassword }),
      });

      showToast(`Password untuk ${passwordTarget.name} berhasil direset.`, "success");
      setPasswordTarget(null);
      setNewPassword("");
    } catch (err: any) {
      showToast(err.message || "Gagal mereset password.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, role..."
            className="pl-9 bg-surface"
          />
        </div>

        {canManage && (
          <Button
            onClick={() => setIsAddOpen(true)}
            className="bg-coffee-600 hover:bg-coffee-700 text-surface flex items-center gap-1.5 shadow-sm self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Karyawan</span>
          </Button>
        )}
      </div>

      {/* Employees Table */}
      <div className="bg-surface rounded-xl border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-cream/70 border-b border-border text-ink-subtle font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Nama</th>
                <th className="py-3.5 px-4">Email</th>
                <th className="py-3.5 px-4">Peran (Role)</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4">Bergabung</th>
                {canManage && <th className="py-3.5 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 6 : 5}
                    className="py-12 text-center text-ink-muted"
                  >
                    <UserCog className="w-8 h-8 mx-auto mb-2 text-ink-muted/40" />
                    Tidak ada data karyawan yang cocok.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-cream/30 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-ink">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-coffee-100 text-coffee-800 font-bold flex items-center justify-center text-xs shrink-0">
                          {emp.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="truncate max-w-[160px]">{emp.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-ink-muted">
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-ink-muted/60 shrink-0" />
                        <span className="truncate max-w-[200px]">{emp.email}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-coffee-50 border border-coffee-200 text-coffee-800">
                        <Shield className="w-3 h-3 text-coffee-600" />
                        {emp.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          emp.isActive
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-zinc-100 border-zinc-200 text-zinc-600"
                        }`}
                      >
                        {emp.isActive ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Aktif
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" /> Nonaktif
                          </>
                        )}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-ink-muted text-xs">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-ink-muted/60" />
                        {new Date(emp.createdAt).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </td>
                    {canManage && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingEmployee(emp);
                              setEditFormData({
                                name: emp.name,
                                email: emp.email,
                                roleId: emp.roleId,
                              });
                            }}
                            className="p-1.5 text-ink-muted hover:text-ink hover:bg-cream"
                            title="Edit Karyawan"
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setPasswordTarget(emp);
                              setNewPassword("");
                            }}
                            className="p-1.5 text-ink-muted hover:text-coffee-700 hover:bg-coffee-50"
                            title="Reset Password"
                          >
                            <KeyRound className="w-4 h-4" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleActive(emp)}
                            className={`p-1.5 ${
                              emp.isActive
                                ? "text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                                : "text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                            }`}
                            title={emp.isActive ? "Nonaktifkan Akun" : "Aktifkan Akun"}
                          >
                            <Power className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Employee Modal */}
      {isAddOpen && (
        <Modal
          open={true}
          onClose={() => setIsAddOpen(false)}
          title="Tambah Karyawan Baru"
        >
          <form onSubmit={handleAddSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Nama Lengkap
              </label>
              <Input
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="Contoh: Budi Pratama"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Email
              </label>
              <Input
                type="email"
                required
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                placeholder="nama@panasea.id"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Password
              </label>
              <Input
                type="password"
                required
                minLength={6}
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                placeholder="Minimal 6 karakter"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Peran (Role)
              </label>
              <select
                value={formData.roleId}
                onChange={(e) =>
                  setFormData({ ...formData, roleId: e.target.value })
                }
                className="w-full text-sm rounded-lg border border-border bg-surface px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-coffee-500"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} {r.description ? `— ${r.description}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsAddOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-coffee-600 hover:bg-coffee-700 text-surface"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                ) : null}
                Simpan Karyawan
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Employee Modal */}
      {editingEmployee && (
        <Modal
          open={true}
          onClose={() => setEditingEmployee(null)}
          title={`Edit Karyawan: ${editingEmployee.name}`}
        >
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Nama Lengkap
              </label>
              <Input
                required
                value={editFormData.name}
                onChange={(e) =>
                  setEditFormData({ ...editFormData, name: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Email
              </label>
              <Input
                type="email"
                required
                value={editFormData.email}
                onChange={(e) =>
                  setEditFormData({ ...editFormData, email: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Peran (Role)
              </label>
              <select
                value={editFormData.roleId}
                onChange={(e) =>
                  setEditFormData({ ...editFormData, roleId: e.target.value })
                }
                className="w-full text-sm rounded-lg border border-border bg-surface px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-coffee-500"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} {r.description ? `— ${r.description}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditingEmployee(null)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-coffee-600 hover:bg-coffee-700 text-surface"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                ) : null}
                Simpan Perubahan
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reset Password Modal */}
      {passwordTarget && (
        <Modal
          open={true}
          onClose={() => setPasswordTarget(null)}
          title={`Reset Password: ${passwordTarget.name}`}
        >
          <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
            <p className="text-xs text-ink-muted">
              Masukkan password baru untuk akun <strong>{passwordTarget.email}</strong>.
            </p>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Password Baru
              </label>
              <Input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setPasswordTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || newPassword.length < 6}
                className="bg-coffee-600 hover:bg-coffee-700 text-surface"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                ) : null}
                Simpan Password Baru
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
