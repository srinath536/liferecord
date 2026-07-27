import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign In — LifeRecord",
  description: "Sign in to your LifeRecord account to access your health records.",
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome Back"
      subtitle="Sign in to access your health records and timeline."
    >
      <LoginForm />
    </AuthShell>
  );
}
