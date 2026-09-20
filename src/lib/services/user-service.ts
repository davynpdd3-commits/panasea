import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { NotFoundError, ValidationError, ConflictError } from "@/lib/errors";

export async function listUsers() {
  const users = await db.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      roleId: true,
      createdAt: true,
      role: { select: { id: true, name: true, description: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    isActive: u.isActive,
    roleId: u.roleId,
    createdAt: u.createdAt,
    role: u.role.name,
    roleDetails: u.role,
  }));
}

export async function listRoles() {
  return db.role.findMany({
    orderBy: { name: "asc" },
  });
}

export async function createUser(data: {
  name: string;
  email: string;
  password: string;
  roleId: string;
  isActive?: boolean;
}) {
  const normalizedEmail = data.email.trim().toLowerCase();

  if (!data.name || data.name.trim().length === 0) {
    throw new ValidationError("Nama karyawan wajib diisi.");
  }
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    throw new ValidationError("Format email tidak valid.");
  }
  if (!data.password || data.password.length < 6) {
    throw new ValidationError("Password minimal 6 karakter.");
  }
  if (!data.roleId) {
    throw new ValidationError("Peran (Role) wajib dipilih.");
  }

  const existing = await db.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (existing) {
    throw new ConflictError("Email sudah terdaftar untuk pengguna lain.");
  }

  const role = await db.role.findUnique({
    where: { id: data.roleId },
  });
  if (!role) {
    throw new NotFoundError("Role");
  }

  const passwordHash = await hashPassword(data.password);

  const newUser = await db.user.create({
    data: {
      name: data.name.trim(),
      email: normalizedEmail,
      passwordHash,
      roleId: data.roleId,
      isActive: data.isActive !== undefined ? data.isActive : true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      roleId: true,
      createdAt: true,
      role: { select: { id: true, name: true, description: true } },
    },
  });

  return {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    isActive: newUser.isActive,
    roleId: newUser.roleId,
    createdAt: newUser.createdAt,
    role: newUser.role.name,
    roleDetails: newUser.role,
  };
}

export async function updateUser(
  id: string,
  data: {
    name?: string;
    email?: string;
    roleId?: string;
    isActive?: boolean;
  }
) {
  const user = await db.user.findUnique({
    where: { id },
  });
  if (!user) {
    throw new NotFoundError("Karyawan");
  }

  const updateData: any = {};

  if (data.name !== undefined) {
    if (!data.name.trim()) throw new ValidationError("Nama karyawan tidak boleh kosong.");
    updateData.name = data.name.trim();
  }

  if (data.email !== undefined) {
    const normalizedEmail = data.email.trim().toLowerCase();
    if (!normalizedEmail.includes("@")) throw new ValidationError("Format email tidak valid.");
    if (normalizedEmail !== user.email) {
      const existing = await db.user.findUnique({
        where: { email: normalizedEmail },
      });
      if (existing && existing.id !== id) {
        throw new ConflictError("Email sudah terdaftar untuk pengguna lain.");
      }
      updateData.email = normalizedEmail;
    }
  }

  if (data.roleId !== undefined) {
    const role = await db.role.findUnique({
      where: { id: data.roleId },
    });
    if (!role) throw new NotFoundError("Role");
    updateData.roleId = data.roleId;
  }

  if (data.isActive !== undefined) {
    updateData.isActive = data.isActive;
  }

  const updated = await db.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      roleId: true,
      createdAt: true,
      role: { select: { id: true, name: true, description: true } },
    },
  });

  return {
    id: updated.id,
    name: updated.name,
    email: updated.email,
    isActive: updated.isActive,
    roleId: updated.roleId,
    createdAt: updated.createdAt,
    role: updated.role.name,
    roleDetails: updated.role,
  };
}

export async function resetUserPassword(id: string, newPassword: string) {
  if (!newPassword || newPassword.length < 6) {
    throw new ValidationError("Password baru minimal 6 karakter.");
  }

  const user = await db.user.findUnique({
    where: { id },
  });
  if (!user) {
    throw new NotFoundError("Karyawan");
  }

  const passwordHash = await hashPassword(newPassword);

  await db.user.update({
    where: { id },
    data: { passwordHash },
  });

  return { success: true };
}
