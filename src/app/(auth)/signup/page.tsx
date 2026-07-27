import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import SignupForm from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Sign Up — LifeRecord",
  description: "Create your LifeRecord account to manage your lifetime health records.",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Create Your Account"
      subtitle="Join LifeRecord and take control of your health journey."
    >
      <SignupForm />
    </AuthShell>
  );
}
