"use client";

import { Loader2, Sparkles } from "lucide-react";

export default function ActionOverlay({
  title,
  detail,
  steps = [],
}: {
  title: string;
  detail?: string;
  steps?: string[];
}) {
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-navy/35 p-4 backdrop-blur-sm"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-sm rounded-3xl border border-white/70 bg-white p-6 text-center shadow-2xl shadow-navy/20">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-muted text-primary">
          <Loader2 className="animate-spin" size={27} />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-navy">{title}</h2>
        {detail && (
          <p className="mt-2 text-sm leading-6 text-slate-600">{detail}</p>
        )}
        {steps.length > 0 && (
          <div className="mt-5 space-y-2 rounded-2xl bg-surface p-4 text-left">
            {steps.map((step, index) => (
              <p
                key={step}
                className="flex items-center gap-2 text-sm text-slate-600"
              >
                <Sparkles
                  size={14}
                  className={
                    index === steps.length - 1
                      ? "animate-pulse text-primary"
                      : "text-primary"
                  }
                />
                {step}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
