"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Mail, Lock, AlertCircle, Loader2 } from "lucide-react";
import { Brand } from "@/components/layout/Brand";
import { MotionCard } from "@/components/ui/motion-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ApiBody } from "@/types/api";

interface LoginResponseData {
  user: { id: string; name: string; email: string; role: string };
}

interface FieldErrors {
  email?: string;
  password?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates destination paths to prevent Open Redirect vulnerabilities.
 * Ensures the target is strictly an internal path (starts with '/', not '//', no protocol).
 */
function getSafeRedirectUrl(target: string | null | undefined): string {
  if (!target) return "/";
  const trimmed = target.trim();

  // Must start with single '/', reject protocol-relative URLs (//) and backslash tricks (/\)
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/";
  }

  // Reject scheme delimiters or null bytes
  if (trimmed.includes(":") || trimmed.includes("\0")) {
    return "/";
  }

  // Prevent redirect loops to login
  if (trimmed === "/login" || trimmed.startsWith("/login?")) {
    return "/";
  }

  return trimmed;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Client-side validation helper
  function validateClient(): boolean {
    const errors: FieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = "Email wajib diisi.";
    } else if (trimmedEmail.includes("..") || !EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Format email tidak valid (contoh: nama@panasea.com).";
    }

    if (!password) {
      errors.password = "Password wajib diisi.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Prevent double-submit
    if (submitting) return;

    // Run client validation first
    if (!validateClient()) {
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const body = (await res.json()) as ApiBody<LoginResponseData>;

      if (body.success) {
        // Safe internal redirect
        const rawTarget =
          searchParams.get("from") ||
          searchParams.get("callbackUrl") ||
          searchParams.get("redirect");
        const safeDestination = getSafeRedirectUrl(rawTarget);

        router.push(safeDestination);
        router.refresh();
        return;
      }

      // Handle validation errors from server
      if (body.error.code === "VALIDATION_ERROR") {
        const details = body.error.details as
          | { fieldErrors?: Record<string, string[]> }
          | undefined;
        const emailError = details?.fieldErrors?.email?.[0];
        const passwordError = details?.fieldErrors?.password?.[0];
        setFieldErrors({ email: emailError, password: passwordError });
        if (!emailError && !passwordError) {
          setFormError(body.error.message || "Data yang dikirim tidak valid.");
        }
        return;
      }

      // Safe, generic messages for credential failures (avoid user enumeration)
      if (body.error.code === "INVALID_CREDENTIALS") {
        setFormError("Email atau password salah. Silakan periksa kembali.");
        return;
      }

      // Clear UX message for deactivated accounts
      if (body.error.code === "ACCOUNT_INACTIVE") {
        setFormError("Akun Anda tidak aktif. Silakan hubungi pemilik kafe atau admin.");
        return;
      }

      // Fallback for any other defined errors
      setFormError(body.error.message || "Terjadi kesalahan saat masuk. Silakan coba lagi.");
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <MotionCard className="login-card">
        <div className="mb-8 flex items-center gap-3">
          <Brand className="h-12 w-12 text-white" />
          <span className="font-display text-2xl tracking-tight">Panasea Coffee</span>
        </div>
        <h1 className="mb-6 text-sm text-ink-muted">Masuk ke akun kedai</h1>
        {/* Global Error Alert */}
        {formError && (
          <div
            role="alert"
            aria-live="polite"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger-bg p-3 text-sm text-danger animate-in fade-in duration-150"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={2} />
            <div className="leading-snug">{formError}</div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="nama@panasea.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              if (formError) setFormError(null);
            }}
            error={fieldErrors.email}
            disabled={submitting}
            required
            leftElement={<Mail className="h-4 w-4" strokeWidth={1.75} />}
          />

          <Input
            label="Kata sandi"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Masukkan kata sandi"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
              if (formError) setFormError(null);
            }}
            error={fieldErrors.password}
            disabled={submitting}
            required
            leftElement={<Lock className="h-4 w-4" strokeWidth={1.75} />}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="rounded p-1 text-ink-subtle hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-coffee-600 transition-colors"
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                tabIndex={0}
                disabled={submitting}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            }
          />

          <Button
            type="submit"
            className="mt-4 h-11 w-full text-base font-medium shadow-subtle transition-all active:scale-[0.99]"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
                <span>Memeriksa akun…</span>
              </>
            ) : (
              "Masuk"
            )}
          </Button>
        </form>

    </MotionCard>
  );
}

export default function LoginPage() {
  return (
    <main className="login-scene">
      <Suspense fallback={<Loader2 aria-label="Memuat" className="animate-spin text-white" />}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
