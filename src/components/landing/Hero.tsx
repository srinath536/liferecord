import {
  Shield,
  FileText,
  Brain,
  Users,
  CheckCircle2,
} from "lucide-react";
import CTAButtons from "./CTAButtons";
import DashboardPreview from "./DashboardPreview";

const features = [
  { icon: Shield, label: "Secure & Private" },
  { icon: FileText, label: "All Records in One Place" },
  { icon: Brain, label: "AI-Powered Insights" },
  { icon: Users, label: "You're in Control" },
];

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-primary-subtle/30 to-primary-muted/40">
      {/* Decorative background elements */}
      <div className="pointer-events-none absolute right-0 top-0 h-64 w-64 opacity-40">
        <svg
          viewBox="0 0 200 80"
          className="heartbeat-line h-full w-full text-primary/30"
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

      <div
        className="pointer-events-none absolute bottom-0 left-0 right-0 h-32 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle, #006d77 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto flex max-w-7xl flex-col items-center gap-12 px-6 py-16 lg:flex-row lg:gap-8 lg:py-20 xl:gap-16">
        {/* Left Content */}
        <div className="max-w-xl flex-1 lg:max-w-none lg:flex-[1.1]">
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-primary-light">
            A Patient-Centric Platform
          </p>

          <h1 className="text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.15]">
            All Your Health.
            <br />
            All in{" "}
            <span className="text-primary-light">One Place.</span>
          </h1>

          <p className="mt-6 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
            LifeRecord is a unified electronic health record system that keeps
            your medical history secure, organized, and accessible — anytime,
            anywhere.
          </p>

          {/* Feature Icons Row */}
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-3">
            {features.map((feature) => (
              <div
                key={feature.label}
                className="flex flex-col items-center text-center"
              >
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary-muted">
                  <feature.icon size={20} className="text-primary" />
                </div>
                <span className="text-xs font-medium leading-tight text-slate-700">
                  {feature.label}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-10">
            <CTAButtons />
          </div>

          <div className="mt-6 flex items-center gap-2 text-sm text-slate-500">
            <CheckCircle2 size={16} className="shrink-0 text-primary" />
            <span>Trusted by Patients. Preferred by Doctors.</span>
          </div>
        </div>

        {/* Right Content - Dashboard Preview */}
        <div className="w-full flex-1 pb-12 lg:pb-0">
          <DashboardPreview />
        </div>
      </div>
    </section>
  );
}
