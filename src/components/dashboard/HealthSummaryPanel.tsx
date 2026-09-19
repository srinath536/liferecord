"use client";

import { useState } from "react";
import { Brain, RefreshCw, Sparkles, X } from "lucide-react";
import ActionOverlay from "@/components/ui/ActionOverlay";
import { formatDisplayDateTime } from "@/lib/utils";

type Summary = {
  medicalOverview: string;
  current: { conditions: string[]; medications: string[]; allergies: string[] };
  vaccinations: unknown[];
  procedures: unknown[];
  labFindings: unknown[];
  importantLabFindings?: unknown[];
  abnormalLabFindings?: unknown[];
  hospitalVisits: { date: string; title: string; detail?: string }[];
  uncertainty: string;
  safetyFlags?: { message?: string }[];
  dataQuality?: string[];
  generatedAt?: string | null;
};

function text(values: unknown[]) {
  return values.length
    ? values
        .map((value) => {
          if (typeof value === "string") return value;
          const fact = value as {
            name?: string;
            value?: string;
            unit?: string;
            dose?: string;
            frequency?: string;
            flag?: string;
          };
          return [
            fact.name,
            fact.value && `${fact.value}${fact.unit ? ` ${fact.unit}` : ""}`,
            fact.dose,
            fact.frequency,
            fact.flag && fact.flag !== "not_stated"
              ? fact.flag.replace(/^./, (char) => char.toUpperCase())
              : undefined,
          ]
            .filter(Boolean)
            .join(" · ");
        })
        .join(" · ")
    : "No verified records available";
}

function Values({ label, values }: { label: string; values: unknown[] }) {
  return (
    <article className="h-full rounded-2xl border border-border bg-surface/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-sm leading-6 text-navy">{text(values)}</p>
    </article>
  );
}

function LabValues({ values }: { values: unknown[] }) {
  if (!values.length) {
    return (
      <article className="rounded-2xl border border-border bg-surface/40 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Important lab findings
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          No verified abnormal or review-worthy laboratory findings available.
        </p>
      </article>
    );
  }

  return (
    <article className="rounded-2xl border border-border bg-surface/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Important lab findings
      </p>
      <div className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
        {values.map((value, index) => {
          if (typeof value === "string") {
            return (
              <div
                key={`${value}-${index}`}
                className="px-4 py-3 text-sm leading-5 text-navy"
              >
                {value}
              </div>
            );
          }

          const lab = value as {
            name?: string;
            value?: string;
            unit?: string;
            flag?: string;
            referenceRange?: string;
          };

          const status =
            lab.flag && lab.flag !== "not_stated"
              ? lab.flag.replace(/^./, (char) => char.toUpperCase())
              : "";

          return (
            <div
              key={`${lab.name || "lab"}-${lab.value || index}`}
              className="grid grid-cols-1 items-center gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy">
                  {lab.name || "Laboratory result"}
                </p>
                <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                  {status && <span>{status}</span>}
                  {lab.referenceRange && (
                    <span>Reference: {lab.referenceRange}</span>
                  )}
                </div>
              </div>
              <p className="text-sm font-medium text-navy sm:text-right">
                {lab.value || "—"}
                {lab.unit ? ` ${lab.unit}` : ""}
              </p>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default function HealthSummaryPanel({
  patientId,
  patientCanRegenerate = false,
}: {
  patientId?: string;
  patientCanRegenerate?: boolean;
}) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const endpoint = patientId
    ? `/api/patients/${patientId}/health`
    : "/api/patient/summary";

  async function request(regenerate = false) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        regenerate ? "/api/patient/summary" : endpoint,
        regenerate ? { method: "POST" } : undefined,
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to load summary.");
      }
      setSummary(result.summary);
      setOpen(true);
    } catch (issue) {
      setError(
        issue instanceof Error ? issue.message : "Unable to load summary.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary-muted/60 via-white to-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-primary shadow-sm ring-1 ring-primary/10">
              <Brain size={22} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-navy sm:text-xl">
                  AI Health Summary
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-muted px-2.5 py-1 text-[11px] font-semibold text-primary">
                  <Sparkles size={12} />
                  Source-grounded
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
                A structured overview from your profile and verified records.
                Helpful for review — not a diagnosis.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {summary && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-primary/30 hover:text-primary"
              >
                Open summary
              </button>
            )}
            <button
              type="button"
              onClick={() => request(patientCanRegenerate)}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:opacity-60"
            >
              <Brain size={16} />
              {patientCanRegenerate
                ? summary
                  ? "Regenerate summary"
                  : "Generate summary"
                : "View summary"}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}
      </section>

      {loading && (
        <ActionOverlay
          title="Generating your health summary"
          detail="LifeRecord is organizing verified information from your profile and source-linked reports."
          steps={[
            "Reviewing available records",
            "Organizing your timeline",
            "Preparing your summary",
          ]}
        />
      )}

      {open && summary && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-navy/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="health-summary-title"
        >
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-7 sm:py-5">
              <div className="min-w-0 pr-2">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  LifeRecord insight
                </p>
                <h2
                  id="health-summary-title"
                  className="mt-1 text-xl font-bold text-navy sm:text-2xl"
                >
                  AI Health Summary
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Organizational aid only. Verify with your care team.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close summary"
                className="rounded-xl p-2 text-slate-500 transition hover:bg-surface hover:text-navy"
              >
                <X size={20} />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
              <p className="rounded-2xl border border-primary/15 bg-primary-muted/35 p-4 text-sm leading-7 text-slate-700">
                {summary.medicalOverview}
              </p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Values
                  label="Current conditions"
                  values={summary.current?.conditions || []}
                />
                <Values
                  label="Current medications"
                  values={summary.current?.medications || []}
                />
                <Values label="Allergies" values={summary.current?.allergies || []} />
                <Values label="Vaccinations" values={summary.vaccinations || []} />
                <Values label="Procedures" values={summary.procedures || []} />
                <div className="sm:col-span-2 lg:col-span-3">
                  <LabValues
                    values={
                      summary.importantLabFindings ??
                      summary.abnormalLabFindings ??
                      []
                    }
                  />
                </div>
              </div>

              {summary.hospitalVisits?.length > 0 && (
                <section className="mt-6">
                  <h3 className="text-sm font-semibold text-navy">Hospital visits</h3>
                  <div className="mt-3 space-y-2">
                    {summary.hospitalVisits.slice(0, 6).map((visit) => (
                      <article
                        key={`${visit.date}-${visit.title}`}
                        className="rounded-xl border border-border bg-surface/30 px-4 py-3 text-sm text-slate-700"
                      >
                        <span className="font-semibold text-navy">{visit.date}</span>
                        {" · "}
                        {visit.title}
                        {visit.detail ? ` — ${visit.detail}` : ""}
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {summary.safetyFlags?.length ? (
                <section className="mt-6 rounded-2xl border border-warning/25 bg-amber-50 p-4">
                  <h3 className="font-semibold text-navy">Potential safety flags</h3>
                  {summary.safetyFlags.map((flag, index) => (
                    <p key={index} className="mt-2 text-sm text-slate-700">
                      {flag.message || "Potential review flag — review required."}
                    </p>
                  ))}
                  <p className="mt-2 text-xs text-slate-600">
                    AI-generated review flag. Verify with a qualified healthcare
                    professional.
                  </p>
                </section>
              ) : null}

              {summary.dataQuality?.length ? (
                <section className="mt-6">
                  <h3 className="text-sm font-semibold text-navy">
                    Data quality & missing information
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                    {summary.dataQuality.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span className="text-primary">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>

            <div className="flex shrink-0 flex-col gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <p className="text-xs leading-5 text-slate-500">
                {summary.uncertainty}
                {summary.generatedAt
                  ? ` Generated ${formatDisplayDateTime(summary.generatedAt)}.`
                  : ""}
              </p>
              {patientCanRegenerate && (
                <button
                  type="button"
                  onClick={() => request(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary/30 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary-muted"
                >
                  <RefreshCw size={15} />
                  Regenerate
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
