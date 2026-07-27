import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  showTagline?: boolean;
  className?: string;
  variant?: "default" | "light";
}

export default function Logo({
  showTagline = true,
  className = "",
  variant = "default",
}: LogoProps) {
  const isLight = variant === "light";

  return (
    <Link href="/" className={cn("flex items-center gap-3", className)}>
      <div
        className={cn(
          "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-md",
          isLight ? "bg-white/20 backdrop-blur-sm" : "bg-primary"
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
        <span className="absolute text-xs font-bold leading-none">+</span>
      </div>

      <div>
        <span
          className={cn(
            "block text-xl font-bold",
            isLight ? "text-white" : "text-primary"
          )}
        >
          LifeRecord
        </span>
        {showTagline && (
          <span
            className={cn(
              "block text-xs",
              isLight ? "text-white/70" : "text-slate-500"
            )}
          >
            Your Health. Your Lifetime.
          </span>
        )}
      </div>
    </Link>
  );
}
