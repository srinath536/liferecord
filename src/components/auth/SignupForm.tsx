"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  Loader2,
  HeartPulse,
  Stethoscope,
} from "lucide-react";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { cn } from "@/lib/utils";
import type { SignupFormData, UserRole } from "@/types/auth";

const roles: { value: UserRole; label: string; description: string; icon: typeof HeartPulse }[] = [
  {
    value: "patient",
    label: "Patient",
    description: "Manage your health records",
    icon: HeartPulse,
  },
  {
    value: "doctor",
    label: "Doctor",
    description: "Access patient records with consent",
    icon: Stethoscope,
  },
];

export default function SignupForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const router = useRouter();

  const {
    register,
    handleSubmit,
    getValues,
    control,
    setValue,
    formState: { errors },
  } = useForm<SignupFormData>({
    defaultValues: { role: "patient", acceptTerms: false },
  });

  const selectedRole = useWatch({ control, name: "role" });

  const onSubmit = async (data: SignupFormData) => {
    setIsSubmitting(true);
    setServerError("");
    try {
      const response = await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to create your account.");
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to create your account.");
    } finally { setIsSubmitting(false); }
  };

  return (
    <Card className="p-6 sm:p-8">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {serverError && <div role="alert" className="rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-sm text-danger">{serverError}</div>}
        {/* Role Selection */}
        <div>
          <label className="mb-2 block text-sm font-medium text-navy">
            I am a
          </label>
          <div className="grid grid-cols-2 gap-3">
            {roles.map((role) => (
              <button
                key={role.value}
                type="button"
                onClick={() => setValue("role", role.value, { shouldValidate: true })}
                className={cn(
                  "flex flex-col items-center rounded-xl border-2 p-4 transition-all",
                  selectedRole === role.value
                    ? "border-primary bg-primary-muted/50 shadow-sm"
                    : "border-border hover:border-primary/40 hover:bg-surface"
                )}
              >
                <role.icon
                  size={24}
                  className={cn(
                    "mb-2",
                    selectedRole === role.value ? "text-primary" : "text-slate-400"
                  )}
                />
                <span className="text-sm font-semibold text-navy">{role.label}</span>
                <span className="mt-0.5 text-center text-xs text-slate-500">
                  {role.description}
                </span>
              </button>
            ))}
          </div>
          <input type="hidden" {...register("role", { required: true })} />
        </div>

        {/* Name */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="First Name"
            placeholder="John"
            icon={<User size={18} />}
            error={errors.firstName?.message}
            {...register("firstName", { required: "First name is required" })}
          />
          <Input
            label="Last Name"
            placeholder="Doe"
            error={errors.lastName?.message}
            {...register("lastName", { required: "Last name is required" })}
          />
        </div>

        <Input
          label="Email Address"
          type="email"
          placeholder="you@example.com"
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
          label="Phone Number"
          type="tel"
          placeholder="+91 98765 43210"
          icon={<Phone size={18} />}
          error={errors.phone?.message}
          {...register("phone", {
            required: "Phone number is required",
            pattern: {
              value: /^[+]?[\d\s-]{10,15}$/,
              message: "Enter a valid phone number",
            },
          })}
        />

        <Input
          label="Password"
          type={showPassword ? "text" : "password"}
          placeholder="Min. 8 characters"
          icon={<Lock size={18} />}
          error={errors.password?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-slate-400 hover:text-primary"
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
            pattern: {
              value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
              message: "Must include uppercase, lowercase, and a number",
            },
          })}
        />

        <Input
          label="Confirm Password"
          type={showConfirm ? "text" : "password"}
          placeholder="Re-enter your password"
          icon={<Lock size={18} />}
          error={errors.confirmPassword?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              className="text-slate-400 hover:text-primary"
              aria-label={showConfirm ? "Hide password" : "Show password"}
            >
              {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          }
          {...register("confirmPassword", {
            required: "Please confirm your password",
            validate: (val) =>
              val === getValues("password") || "Passwords do not match",
          })}
        />

        {/* Terms */}
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary/30"
            {...register("acceptTerms", {
              required: "You must accept the terms to continue",
            })}
          />
          <span className="text-sm leading-relaxed text-slate-600">
            I agree to the{" "}
            <Link href="/terms" className="font-medium text-primary hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-medium text-primary hover:underline">
              Privacy Policy
            </Link>
          </span>
        </label>
        {errors.acceptTerms && (
          <p className="-mt-3 text-xs text-danger">{errors.acceptTerms.message}</p>
        )}

        <Button
          type="submit"
          variant="primary"
          disabled={isSubmitting}
          className="w-full py-3.5 text-base"
          icon={
            isSubmitting ? (
              <Loader2 size={18} className="animate-spin" />
            ) : undefined
          }
        >
          {isSubmitting ? "Creating account..." : "Create Account"}
        </Button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-slate-500">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-primary hover:text-primary-dark"
          >
            Sign in
          </Link>
        </p>
      </div>
    </Card>
  );
}
