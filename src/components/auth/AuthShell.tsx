import { ReactNode } from "react";
import Link from "next/link";
import { Shield, FileText, Brain, ArrowLeft } from "lucide-react";
import Logo from "@/components/ui/Logo";

const highlights = [
  {
    icon: Shield,
    title: "Secure & Private",
    description: "End-to-end encrypted health records with audit logs.",
  },
  {
    icon: FileText,
    title: "Unified Records",
    description: "All reports, prescriptions, and visits in one timeline.",
  },
  {
    icon: Brain,
    title: "AI-Powered Insights",
    description: "Smart summaries and medication conflict detection.",
  },
];

interface AuthShellProps {
  children: ReactNode;
  title: string;
  subtitle: string;
}

export default function AuthShell({ children, title, subtitle }: AuthShellProps) {
  return (
    <div className="flex min-h-screen min-h-[100dvh] flex-col lg:flex-row">
      {/* Mobile / tablet branding strip */}
      <div className="relative overflow-hidden bg-gradient-to-r from-primary via-primary-light to-primary-dark px-4 py-6 sm:px-6 lg:hidden">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 mx-auto max-w-lg text-center">
          <Logo showTagline variant="light" className="justify-center" />
          <p className="mt-3 text-sm leading-relaxed text-white/80">
            Securely manage your complete medical history — anytime, anywhere.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {highlights.map((item) => (
              <span
                key={item.title}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs text-white backdrop-blur-sm"
              >
                <item.icon size={12} />
                {item.title}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop left branding panel */}
      <div className="relative hidden w-[42%] overflow-hidden bg-gradient-to-br from-primary via-primary-light to-primary-dark xl:w-[45%] lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 opacity-10">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(circle, white 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
        </div>

        <div className="absolute right-0 top-16 opacity-20">
          <svg
            viewBox="0 0 200 80"
            className="heartbeat-line h-24 w-64 text-white"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M0 40 L30 40 L35 20 L45 60 L55 10 L65 50 L75 40 L200 40"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
        </div>

        <div className="relative z-10 p-8 xl:p-10">
          <Logo showTagline variant="light" />
        </div>

        <div className="relative z-10 flex flex-1 flex-col justify-center px-8 pb-12 xl:px-10 xl:pb-16">
          <h2 className="mb-3 text-2xl font-bold text-white xl:text-3xl">
            Your Health.
            <br />
            Your Lifetime.
          </h2>
          <p className="mb-8 max-w-sm text-sm leading-relaxed text-white/80 xl:mb-10 xl:text-base">
            Securely manage your complete medical history and share it with
            authorized providers — anytime, anywhere.
          </p>

          <div className="space-y-4 xl:space-y-5">
            {highlights.map((item) => (
              <div key={item.title} className="flex items-start gap-3 xl:gap-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm xl:h-10 xl:w-10">
                  <item.icon size={16} className="text-white xl:w-[18px]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-white/70 xl:text-sm">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 border-t border-white/10 px-8 py-5 xl:px-10 xl:py-6">
          <p className="text-xs text-white/50">
            © 2026 LifeRecord. All rights reserved.
          </p>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex min-h-0 flex-1 flex-col bg-surface">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border/50 bg-surface/95 px-4 py-3 backdrop-blur-sm sm:px-6 lg:border-none lg:px-8 lg:py-5 xl:px-10">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-primary sm:gap-2"
          >
            <ArrowLeft size={16} />
            <span className="hidden xs:inline">Back to Home</span>
            <span className="xs:hidden">Back</span>
          </Link>
        </div>

        <div className="flex flex-1 items-start justify-center overflow-y-auto px-4 py-6 sm:items-center sm:px-6 sm:py-8 lg:px-8 xl:px-10">
          <div className="w-full max-w-md pb-safe">
            <div className="mb-5 text-center sm:mb-6 lg:mb-8 lg:text-left">
              <h1 className="text-xl font-bold text-navy xs:text-2xl sm:text-3xl">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500 sm:mt-2">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
