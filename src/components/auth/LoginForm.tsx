"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Mail, Lock, Eye, EyeOff, Loader2 } from "lucide-react";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ActionOverlay from "@/components/ui/ActionOverlay";
import type { LoginFormData } from "@/types/auth";

export default function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    defaultValues: { rememberMe: false },
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsSubmitting(true);
    setServerError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to sign in.");
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      setServerError(
        error instanceof Error ? error.message : "Unable to sign in.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Card className="p-4 xs:p-5 sm:p-6 md:p-8">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4 sm:space-y-5"
        >
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-sm text-danger"
            >
              {serverError}
            </div>
          )}
          <Input
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            icon={<Mail size={18} />}
            error={errors.email?.message}
            {...register("email", {
              required: "Email is required",
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: "Enter a valid email address",
              },
            })}
          />

          <Input
            label="Password"
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            autoComplete="current-password"
            icon={<Lock size={18} />}
            error={errors.password?.message}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="p-1 text-slate-400 hover:text-primary"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            }
            {...register("password", {
              required: "Password is required",
              minLength: {
                value: 8,
                message: "Password must be at least 8 characters",
              },
            })}
          />

          <div className="flex flex-col gap-3 xs:flex-row xs:items-center xs:justify-between sm:gap-2">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 shrink-0 rounded border-border text-primary focus:ring-primary/30"
                {...register("rememberMe")}
              />
              <span className="text-sm text-slate-600">Remember me</span>
            </label>
            <Link
              href="/forgot-password"
              className="text-sm font-medium text-primary hover:text-primary-dark"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            className="w-full py-3 text-sm sm:py-3.5 sm:text-base"
            icon={
              isSubmitting ? (
                <Loader2 size={18} className="animate-spin" />
              ) : undefined
            }
          >
            {isSubmitting ? "Signing in..." : "Sign In"}
          </Button>
        </form>

        <div className="mt-5 text-center sm:mt-6">
          <p className="text-sm text-slate-500">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="font-semibold text-primary hover:text-primary-dark"
            >
              Create one
            </Link>
          </p>
        </div>

        <div className="mt-5 rounded-xl bg-primary-muted/60 px-3 py-2.5 text-center sm:mt-6 sm:px-4 sm:py-3">
          <p className="text-xs leading-relaxed text-slate-500">
            <span className="font-medium text-primary">Secure Login</span> —
            Your health data is protected with JWT authentication and encrypted
            storage.
          </p>
        </div>
      </Card>
      {isSubmitting && (
        <ActionOverlay
          title="Signing you in securely"
          detail="Verifying your account and preparing your LifeRecord dashboard."
          steps={[
            "Checking your credentials",
            "Securing your session",
            "Opening your dashboard",
          ]}
        />
      )}
    </>
  );
}
