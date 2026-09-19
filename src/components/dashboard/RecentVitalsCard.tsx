"use client";

import { useState } from "react";
import {
  Activity,
  Droplets,
  Heart,
  Thermometer,
  Weight,
  Wind,
} from "lucide-react";
import type { PatientVitals } from "@/types/auth";
import { formatDisplayDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

const vitalFields: {
  key: keyof PatientVitals;
  label: string;
  placeholder: string;
  icon: typeof Heart;
}[] = [
  {
    key: "bloodPressure",
    label: "Blood pressure",
    placeholder: "120/80 mmHg",
    icon: Activity,
  },
  { key: "pulse", label: "Pulse", placeholder: "72 bpm", icon: Heart },
  {
    key: "bloodSugar",
    label: "Blood sugar",
    placeholder: "98 mg/dL",
    icon: Droplets,
  },
  { key: "weight", label: "Weight", placeholder: "70 kg", icon: Weight },
  { key: "height", label: "Height", placeholder: "170 cm", icon: Activity },
  {
    key: "temperature",
    label: "Temperature",
    placeholder: "98.6 °F",
    icon: Thermometer,
  },
  {
    key: "oxygenSaturation",
    label: "SpO₂",
    placeholder: "98%",
    icon: Wind,
  },
];

function hasAnyVitals(vitals?: PatientVitals) {
  if (!vitals) return false;
  return vitalFields.some(({ key }) => Boolean(vitals[key]?.trim()));
}

export function RecentVitalsCard({
  vitals,
  className,
}: {
  vitals?: PatientVitals;
  className?: string;
}) {
  const items = vitalFields
    .map(({ key, label, icon: Icon }) => ({
      label,
      Icon,
      value: vitals?.[key]?.trim(),
    }))
    .filter((item) => item.value);

  return (
    <article
      className={cn(
        "rounded-2xl border border-border bg-white p-5 shadow-sm",
        className,
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-navy">Recent vitals</h2>
          <p className="mt-1 text-sm text-slate-500">
            Latest readings visible to you and consenting doctors.
          </p>
        </div>
        {vitals?.recordedAt && (
          <p className="text-xs font-medium text-slate-400">
            Recorded {formatDisplayDate(vitals.recordedAt)}
          </p>
        )}
      </div>

      {!hasAnyVitals(vitals) ? (
        <p className="mt-4 rounded-xl bg-surface px-4 py-3 text-sm text-slate-500">
          No recent vitals recorded yet. Add them in Profile settings.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {items.map(({ label, Icon, value }) => (
            <div
              key={label}
              className="rounded-xl border border-border/80 bg-surface/50 p-3"
            >
              <div className="flex items-center gap-2 text-primary">
                <Icon size={16} />
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {label}
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-navy">{value}</p>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

export function RecentVitalsEditor({
  initialVitals,
  onSaved,
}: {
  initialVitals?: PatientVitals;
  onSaved?: (vitals: PatientVitals) => void;
}) {
  const [form, setForm] = useState<PatientVitals>({
    bloodPressure: initialVitals?.bloodPressure || "",
    pulse: initialVitals?.pulse || "",
    bloodSugar: initialVitals?.bloodSugar || "",
    weight: initialVitals?.weight || "",
    height: initialVitals?.height || "",
    temperature: initialVitals?.temperature || "",
    oxygenSaturation: initialVitals?.oxygenSaturation || "",
    recordedAt:
      initialVitals?.recordedAt || new Date().toISOString().slice(0, 10),
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    const response = await fetch("/api/patient/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recentVitals: form }),
    });
    const result = await response.json();
    setSaving(false);
    if (!response.ok) {
      setError(result.message || "Unable to save vitals.");
      return;
    }
    const saved = result.recentVitals as PatientVitals;
    setForm(saved);
    setMessage("Recent vitals saved.");
    onSaved?.(saved);
  }

  return (
    <form
      onSubmit={save}
      className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"
    >
      <h2 className="text-lg font-semibold text-navy">Recent vitals</h2>
      <p className="mt-1 text-sm text-slate-500">
        Blood pressure, pulse, sugar, and other common readings for quick
        clinical review.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {vitalFields.map(({ key, label, placeholder }) => (
          <label key={key} className="block">
            <span className="mb-1.5 block text-sm font-medium text-navy">
              {label}
            </span>
            <input
              value={form[key] || ""}
              onChange={(event) =>
                setForm((current) => ({ ...current, [key]: event.target.value }))
              }
              placeholder={placeholder}
              className="w-full rounded-xl border border-border px-3.5 py-3 text-sm outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
        ))}
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-navy">
            Recorded on
          </span>
          <input
            type="date"
            value={form.recordedAt || ""}
            onChange={(event) =>
              setForm((current) => ({ ...current, recordedAt: event.target.value }))
            }
            className="w-full rounded-xl border border-border px-3.5 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </label>
      </div>
      <button
        type="submit"
        disabled={saving}
        className="mt-5 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-70"
      >
        {saving ? "Saving..." : "Save recent vitals"}
      </button>
      {message && <p className="mt-3 text-sm text-primary">{message}</p>}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </form>
  );
}
