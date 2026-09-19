"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  ClipboardPlus,
  Copy,
  FileText,
  HeartPulse,
  Hospital,
  Pill,
  ShieldCheck,
  Syringe,
} from "lucide-react";
import type { AuthUser, PatientProfile, TimelineKind } from "@/types/auth";
import { cn, formatDisplayDate } from "@/lib/utils";
import HealthIdCard from "@/components/dashboard/HealthIdCard";
import HealthSummaryPanel from "@/components/dashboard/HealthSummaryPanel";
import IntelligentTimeline from "@/components/dashboard/IntelligentTimeline";
import {
  RecentVitalsCard,
  RecentVitalsEditor,
} from "@/components/dashboard/RecentVitalsCard";
import ActionOverlay from "@/components/ui/ActionOverlay";

const eventTypes: {
  value: TimelineKind;
  label: string;
  icon: typeof Hospital;
  color: string;
}[] = [
  {
    value: "hospital_visit",
    label: "Hospital visit",
    icon: Hospital,
    color: "text-primary bg-primary-muted",
  },
  {
    value: "vaccination",
    label: "Vaccination",
    icon: Syringe,
    color: "text-success bg-green-50",
  },
  {
    value: "report",
    label: "Medical report",
    icon: FileText,
    color: "text-indigo-600 bg-indigo-50",
  },
  {
    value: "medication",
    label: "Medication",
    icon: Pill,
    color: "text-warning bg-amber-50",
  },
  {
    value: "allergy",
    label: "Allergy",
    icon: AlertTriangle,
    color: "text-danger bg-red-50",
  },
];

const list = (value?: string[]) =>
  value?.length ? value.join(", ") : "None recorded";

export default function PatientDashboard({
  user,
  profile,
}: {
  user: AuthUser;
  profile: PatientProfile;
}) {
  const router = useRouter();
  const tab = useSearchParams().get("tab") || "overview";
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveProfile(form: FormData) {
    setSaving(true);
    setError("");
    const response = await fetch("/api/patient/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form)),
    });
    const result = await response.json();
    setSaving(false);
    if (!response.ok) {
      setError(result.message || "Unable to save your profile.");
      return;
    }
    router.refresh();
  }

  async function addEvent(form: FormData) {
    setSaving(true);
    setError("");
    const response = await fetch("/api/patient/timeline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form)),
    });
    const result = await response.json();
    setSaving(false);
    if (!response.ok) {
      setError(result.message || "Unable to add this health event.");
      return;
    }
    setAdding(false);
    router.refresh();
  }

  if (!profile.profileComplete)
    return (
      <Onboarding
        healthId={profile.healthId}
        error={error}
        saving={saving}
        onSave={saveProfile}
      />
    );

  if (tab !== "overview")
    return (
      <PatientSection
        tab={tab}
        user={user}
        profile={profile}
        adding={adding}
        saving={saving}
        error={error}
        onAdd={() => setAdding(!adding)}
        onSubmit={addEvent}
      />
    );

  const counts = [
    {
      label: "Timeline events",
      value: profile.timeline.length,
      icon: Activity,
      tone: "text-primary",
    },
    {
      label: "Vaccinations",
      value: profile.timeline.filter((event) => event.kind === "vaccination")
        .length,
      icon: Syringe,
      tone: "text-success",
    },
    {
      label: "Medications",
      value: profile.currentMedications.length,
      icon: Pill,
      tone: "text-warning",
    },
    {
      label: "Allergies",
      value: profile.allergies.length,
      icon: AlertTriangle,
      tone: "text-danger",
    },
  ];
  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">
            Good morning, {user.firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Your complete health story, safely in one place.
          </p>
        </div>
        <button
          onClick={() => setAdding(!adding)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark"
        >
          <ClipboardPlus size={18} />
          {adding ? "Close" : "Add health event"}
        </button>
      </div>
      <section className="mb-6 rounded-2xl border border-primary/20 bg-gradient-to-r from-primary to-primary-light p-5 text-white shadow-lg shadow-primary/10 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm text-white/75">
              Your shareable LifeRecord Health ID
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tracking-wide">
              {profile.healthId}
            </p>
            <p className="mt-2 max-w-xl text-sm text-white/80">
              Share this ID with a healthcare provider so they can request
              secure access to your medical record. You stay in control.
            </p>
          </div>
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(profile.healthId);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-primary hover:bg-primary-muted"
          >
            <Copy size={17} />
            {copied ? "Copied" : "Copy ID"}
          </button>
        </div>
      </section>
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}
      {adding && <EventForm saving={saving} onSubmit={addEvent} />}
      <HealthSummaryPanel patientCanRegenerate />
      <RecentVitalsCard vitals={profile.recentVitals} className="mt-6" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {counts.map(({ label, value, icon: Icon, tone }) => (
          <article
            key={label}
            className="rounded-2xl border border-border bg-white p-5 shadow-sm"
          >
            <Icon className={tone} size={22} />
            <p className="mt-4 text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-3xl font-bold text-navy">{value}</p>
          </article>
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-navy">
            Your health timeline
          </h2>
          {profile.timeline.length === 0 ? (
            <EmptyTimeline onAdd={() => setAdding(true)} />
          ) : (
            <div className="mt-5 space-y-5">
              {profile.timeline.map((event) => {
                const type = eventTypes.find(
                  (item) => item.value === event.kind,
                )!;
                const Icon = type.icon;
                return (
                  <div key={event.id} className="flex gap-3">
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        type.color,
                      )}
                    >
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0 flex-1 border-b border-border pb-5 last:border-0">
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="font-semibold text-navy">{event.title}</p>
                        <time
                          className="text-xs text-slate-400"
                          dateTime={event.date}
                        >
                          {formatDisplayDate(event.date)}
                        </time>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">
                        {type.label}
                        {event.provider ? ` · ${event.provider}` : ""}
                      </p>
                      {event.notes && (
                        <p className="mt-1 text-sm text-slate-500">
                          {event.notes}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        <section className="space-y-4">
          <article className="rounded-2xl border border-border bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-navy">
              Medical snapshot
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <Detail label="Blood group" value={profile.bloodGroup} />
              <Detail
                label="Conditions"
                value={list(profile.medicalConditions)}
              />
              <Detail
                label="Medications"
                value={list(profile.currentMedications)}
              />
              <Detail label="Allergies" value={list(profile.allergies)} />
            </dl>
          </article>
          <article className="rounded-2xl border border-primary/20 bg-primary-muted/50 p-5">
            <div className="flex gap-3">
              <ShieldCheck className="shrink-0 text-primary" size={22} />
              <div>
                <h2 className="font-semibold text-navy">Private by design</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Your Health ID does not grant access on its own. Providers
                  must request your consent.
                </p>
              </div>
            </div>
          </article>
        </section>
      </div>
      <div className="mt-6">
        <IntelligentTimeline />
      </div>
    </>
  );
}

function PatientSection({
  tab,
  user,
  profile,
  adding,
  saving,
  error,
  onAdd,
  onSubmit,
}: {
  tab: string;
  user: AuthUser;
  profile: PatientProfile;
  adding: boolean;
  saving: boolean;
  error: string;
  onAdd: () => void;
  onSubmit: (data: FormData) => void;
}) {
  const config: Record<
    string,
    { title: string; text: string; kinds?: TimelineKind[] }
  > = {
    timeline: {
      title: "Health timeline",
      text: "All your hospital visits, reports, medications, vaccinations, and allergy events.",
      kinds: [
        "hospital_visit",
        "vaccination",
        "report",
        "medication",
        "allergy",
      ],
    },
    reports: {
      title: "Medical reports",
      text: "Keep a concise history of investigations, scans, and laboratory reports.",
      kinds: ["report"],
    },
    medications: {
      title: "Medications",
      text: "Review your current medicines and add medication-related health events.",
      kinds: ["medication"],
    },
    allergies: {
      title: "Allergies",
      text: "Record allergies and reactions so they are visible when it matters.",
      kinds: ["allergy"],
    },
    vaccinations: {
      title: "Vaccinations",
      text: "Maintain an accessible immunization history.",
      kinds: ["vaccination"],
    },
    doctors: {
      title: "Doctors & access",
      text: "Providers can request access with your shareable Health ID. Your consent is required before any record is shared.",
    },
    settings: {
      title: "Profile settings",
      text: "Your saved personal and medical information.",
    },
  };
  const item = config[tab] || config.timeline;
  if (tab === "timeline")
    return (
      <>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">
            {item.title}
          </h1>
          <p className="mt-1 text-slate-500">{item.text}</p>
        </div>
        <IntelligentTimeline />
      </>
    );
  const events = item.kinds
    ? profile.timeline.filter((event) => item.kinds?.includes(event.kind))
    : [];
  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">
            {item.title}
          </h1>
          <p className="mt-1 text-slate-500">{item.text}</p>
        </div>
        {item.kinds && tab !== "reports" && (
          <button
            onClick={onAdd}
            className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-dark"
          >
            {adding ? "Close form" : "Add record"}
          </button>
        )}
      </div>
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}
      {adding && item.kinds && (
        <EventForm saving={saving} onSubmit={onSubmit} />
      )}{" "}
      {tab === "settings" ? (
        <ProfileSettings user={user} profile={profile} />
      ) : tab === "doctors" ? (
        <AccessScreen healthId={profile.healthId} />
      ) : tab === "reports" ? (
        <ReportManager reports={profile.reports} />
      ) : (
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
          {tab === "medications" && (
            <ListCard
              title="Current medications"
              values={profile.currentMedications}
            />
          )}{" "}
          {tab === "allergies" && (
            <ListCard title="Known allergies" values={profile.allergies} />
          )}
          <h2 className="mt-5 text-lg font-semibold text-navy">
            Recorded events
          </h2>
          {events.length ? (
            <div className="mt-4 divide-y divide-border">
              {events.map((event) => (
                <div key={event.id} className="py-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-semibold text-navy">{event.title}</p>
                    <p className="text-sm text-slate-400">{event.date}</p>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {event.provider || "Personal health record"}
                    {event.notes ? ` — ${event.notes}` : ""}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-surface p-5 text-sm text-slate-500">
              No records here yet. Use “Add record” to add one.
            </p>
          )}
        </section>
      )}
    </>
  );
}

function ReportManager({
  reports: initialReports,
}: {
  reports: PatientProfile["reports"];
}) {
  const router = useRouter();
  const [reports, setReports] = useState(initialReports);
  const [uploading, setUploading] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<{
    reportId: string;
    text: string;
    entities: Record<string, unknown[]>;
    error?: string;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function refreshReports() {
    setLoading(true);
    const response = await fetch("/api/patient/reports");
    const result = await response.json();
    setLoading(false);
    if (response.ok) setReports(result.reports || []);
  }

  async function upload(form: FormData) {
    setUploading(true);
    setMessage("");
    setError("");
    const response = await fetch("/api/patient/reports", {
      method: "POST",
      body: form,
    });
    const result = await response.json();
    setUploading(false);
    if (!response.ok) {
      setError(result.message || "Unable to upload the report.");
      return;
    }
    setMessage("Report uploaded securely.");
    setUploadOpen(false);
    await refreshReports();
    router.refresh();
  }

  async function removeReport(reportId: string, fileName: string) {
    if (!window.confirm(`Delete "${fileName}"? This cannot be undone.`)) return;
    setDeletingId(reportId);
    setError("");
    const response = await fetch(`/api/reports/${reportId}`, {
      method: "DELETE",
    });
    const result = await response.json();
    setDeletingId(null);
    if (!response.ok) {
      setError(result.message || "Unable to delete this report.");
      return;
    }
    setMessage("Report deleted.");
    await refreshReports();
    router.refresh();
  }

  async function processReport(reportId: string) {
    setProcessingId(reportId);
    setError("");
    const response = await fetch(`/api/reports/${reportId}/processing`, {
      method: "POST",
    });
    const result = await response.json();
    setProcessingId(null);
    if (!response.ok) {
      setError(result.message || "Unable to process this report.");
      return;
    }
    setMessage(
      result.extractionStatus === "completed"
        ? "Extraction completed. Review the reported information below."
        : "Extraction failed. You can try again after checking the file.",
    );
    await refreshReports();
    router.refresh();
  }

  async function loadExtraction(reportId: string) {
    const response = await fetch(`/api/reports/${reportId}/processing`);
    const result = await response.json();
    if (!response.ok) {
      setError(result.message || "Unable to load extracted information.");
      return;
    }
    setExtraction({
      reportId,
      text: result.extractedText || "",
      entities: result.extractedEntities || {},
      error: result.processingError,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary-muted/40 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-navy">
            Secure report upload
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Add a PDF, scanned report, image, DOC, or DOCX whenever you are
            ready.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          Upload report
        </button>
      </div>
      {uploadOpen && (
        <form
          action={upload}
          className="rounded-2xl border border-primary/20 bg-primary-muted/40 p-5 transition"
        >
          <h2 className="text-lg font-semibold text-navy">
            Upload a secure medical report
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            PDF, image, DOC, or DOCX up to 10 MB. Files stay in a private bucket
            and are never shared via permanent public links.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-navy">
                Report file
              </span>
              <span className="mt-2 inline-flex cursor-pointer items-center rounded-xl border border-primary bg-white px-4 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white">
                {selectedFileName || "Choose file"}
                <input
                  name="file"
                  required
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,application/pdf,image/jpeg,image/png"
                  onChange={(event) =>
                    setSelectedFileName(event.target.files?.[0]?.name || "")
                  }
                  className="sr-only"
                />
              </span>
              <span className="ml-2 text-xs text-slate-500">
                {selectedFileName ? "File selected" : "No file selected"}
              </span>
            </label>
            <Field
              label="Hospital / lab"
              name="provider"
              placeholder="Optional"
            />
            <Field label="Report date" name="reportDate" type="date" />
            <Select
              label="Category"
              name="category"
              options={[
                "Laboratory report",
                "Prescription",
                "Discharge summary",
                "Radiology / imaging",
                "Vaccination record",
                "Consultation note",
                "Other",
              ]}
            />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              disabled={uploading}
              className="rounded-xl border border-primary/30 px-4 py-3 text-sm font-semibold text-primary disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              disabled={uploading}
              className="mt-5 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-70"
            >
              {uploading ? "Uploading securely..." : "Upload report"}
            </button>
          </div>
          {message && <p className="mt-3 text-sm text-primary">{message}</p>}
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        </form>
      )}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-navy">
            Your uploaded reports
          </h2>
          <button
            onClick={refreshReports}
            disabled={loading}
            className="rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-primary"
          >
            {loading ? "Refreshing..." : "Refresh list"}
          </button>
        </div>

        {reports.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">
            No reports uploaded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="pb-3 pr-4 font-medium">Filename</th>
                  <th className="pb-3 pr-4 font-medium">Type</th>
                  <th className="pb-3 pr-4 font-medium">Size</th>
                  <th className="pb-3 pr-4 font-medium">Uploaded</th>
                  <th className="pb-3 pr-4 font-medium">Category</th>
                  <th className="pb-3 pr-4 font-medium">Processing</th>
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reports.map((report) => (
                  <tr key={report.id}>
                    <td className="py-4 pr-4 font-medium text-navy">
                      {report.fileName}
                    </td>
                    <td className="py-4 pr-4 text-slate-600">{report.type}</td>
                    <td className="py-4 pr-4 text-slate-600">
                      {(report.size / 1024 / 1024).toFixed(2)} MB
                    </td>
                    <td className="py-4 pr-4 text-slate-600">
                      {formatDisplayDate(report.uploadedAt)}
                    </td>
                    <td className="py-4 pr-4 text-slate-600">
                      {report.category || "—"}
                    </td>
                    <td className="py-4 pr-4">
                      <span className="rounded-full bg-primary-muted px-2 py-1 text-xs font-medium text-primary">
                        {report.extractionStatus || "pending"}
                      </span>
                    </td>
                    <td className="py-4">
                      <div className="flex flex-wrap gap-2">
                        {(report.contentType === "application/pdf" ||
                          report.contentType.startsWith("image/")) && (
                          <a
                            href={`/api/reports/${report.id}/view`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-primary px-2.5 py-1.5 text-xs font-semibold text-primary"
                          >
                            View
                          </a>
                        )}
                        <a
                          href={`/api/reports/${report.id}/download`}
                          className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Download
                        </a>
                        <button
                          type="button"
                          onClick={() => processReport(report.id)}
                          disabled={
                            processingId === report.id ||
                            report.extractionStatus === "processing"
                          }
                          className="rounded-lg border border-primary/30 px-2.5 py-1.5 text-xs font-semibold text-primary disabled:opacity-60"
                        >
                          {processingId === report.id ||
                          report.extractionStatus === "processing"
                            ? "Processing..."
                            : "Extract"}
                        </button>
                        {report.extractionStatus === "completed" && (
                          <button
                            type="button"
                            onClick={() => loadExtraction(report.id)}
                            className="rounded-lg border border-primary px-2.5 py-1.5 text-xs font-semibold text-primary"
                          >
                            Extracted data
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            removeReport(report.id, report.fileName)
                          }
                          disabled={deletingId === report.id}
                          className="rounded-lg border border-danger/30 px-2.5 py-1.5 text-xs font-semibold text-danger disabled:opacity-60"
                        >
                          {deletingId === report.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {extraction && (
        <section className="fixed inset-4 z-[70] overflow-y-auto rounded-3xl border border-primary/20 bg-white p-5 shadow-2xl shadow-navy/20 sm:inset-x-12 sm:inset-y-10 sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-navy">
              Extracted report information
            </h2>
            <button
              onClick={() => setExtraction(null)}
              className="text-sm font-semibold text-primary"
            >
              Close
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Informational extraction only. Verify against the original report;
            this is not a diagnosis.
          </p>
          {extraction.error ? (
            <p className="mt-4 text-sm text-danger">{extraction.error}</p>
          ) : (
            <>
              <ClinicalFacts
                entities={extraction.entities}
                reportId={extraction.reportId}
              />
              <div className="hidden mt-4 grid gap-3 sm:grid-cols-2">
                {Object.entries(extraction.entities)
                  .filter(
                    ([, values]) => Array.isArray(values) && values.length,
                  )
                  .map(([label, values]) => (
                    <div key={label} className="rounded-xl bg-white p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {label}
                      </p>
                      <p className="mt-1 text-sm text-navy">
                        {values.join(" · ")}
                      </p>
                    </div>
                  ))}
              </div>
              <details className="mt-4 rounded-xl bg-white p-3">
                <summary className="cursor-pointer text-sm font-semibold text-primary">
                  View extracted text
                </summary>
                <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-slate-700">
                  {extraction.text || "No text extracted."}
                </pre>
              </details>
            </>
          )}
        </section>
      )}
      {loading && (
        <ActionOverlay
          title="Refreshing your reports"
          detail="Loading the latest private report information."
          steps={["Checking your report list", "Updating statuses"]}
        />
      )}{" "}
      {uploading && (
        <ActionOverlay
          title="Uploading your report securely"
          detail="Your document is being placed in your private health record."
          steps={[
            "Encrypting upload request",
            "Saving private report",
            "Updating your report list",
          ]}
        />
      )}{" "}
      {processingId && (
        <ActionOverlay
          title="Understanding your report"
          detail="LifeRecord is reading the document and organizing the information it can verify."
          steps={[
            "Reading report",
            "Extracting medical information",
            "Organizing your timeline",
          ]}
        />
      )}
    </div>
  );
}

export function ClinicalFacts({
  entities,
  reportId,
}: {
  entities: Record<string, unknown[]>;
  reportId: string;
}) {
  const groups = [
    ["diagnoses", "Diagnoses & conditions"],
    ["medications", "Medications"],
    ["labs", "Laboratory results"],
    ["imaging", "Imaging & investigations"],
    ["allergies", "Allergies & reactions"],
    ["vaccinations", "Vaccinations"],
    ["procedures", "Procedures"],
    ["symptoms", "Symptoms"],
    ["vitals", "Vitals"],
  ] as const;
  const available = groups.filter(
    ([key]) => Array.isArray(entities[key]) && entities[key].length,
  );
  if (!available.length)
    return (
      <p className="mt-4 rounded-xl bg-white p-4 text-sm text-slate-500">
        No reliably identifiable medical information was found. You can still
        view the original report.
      </p>
    );
  return (
    <div className="mt-5 space-y-5">
      {available.map(([key, label]) => (
        <div key={key}>
          <h3 className="text-sm font-semibold text-navy">{label}</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {entities[key].map((entry, index) => {
              const fact =
                typeof entry === "string"
                  ? { name: entry }
                  : (entry as {
                      name?: string;
                      originalText?: string;
                      value?: string;
                      unit?: string;
                      dose?: string;
                      frequency?: string;
                      status?: string;
                      flag?: string;
                      referenceRange?: string;
                      context?: string;
                      source?: { documentName?: string; confidence?: string };
                    });
              const details = [
                fact.value &&
                  `${fact.value}${fact.unit ? ` ${fact.unit}` : ""}`,
                fact.dose,
                fact.frequency,
                fact.status && fact.status !== "unknown" ? fact.status : "",
                fact.flag && fact.flag !== "not_stated" ? fact.flag : "",
                fact.referenceRange && `Reference: ${fact.referenceRange}`,
                fact.context && fact.context !== "documented"
                  ? fact.context.replaceAll("_", " ")
                  : "",
              ].filter(Boolean);
              return (
                <article
                  key={index}
                  className="rounded-xl border border-border bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-semibold text-navy">
                      {fact.name ||
                        fact.originalText ||
                        "Identified information"}
                    </p>
                    <span className="rounded-full bg-primary-muted px-2 py-1 text-[11px] font-semibold text-primary">
                      {fact.source?.confidence === "high"
                        ? "High confidence"
                        : "Review suggested"}
                    </span>
                  </div>
                  {details.length > 0 && (
                    <p className="mt-2 text-sm text-slate-600">
                      {details.join(" · ")}
                    </p>
                  )}
                  <a
                    href={`/api/reports/${reportId}/view`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex text-xs font-semibold text-primary hover:underline"
                  >
                    Source: {fact.source?.documentName || "original report"}
                  </a>
                </article>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function ListCard({ title, values }: { title: string; values: string[] }) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-navy">{title}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {values.length ? (
          values.map((value) => (
            <span
              key={value}
              className="rounded-full bg-primary-muted px-3 py-1.5 text-sm text-primary"
            >
              {value}
            </span>
          ))
        ) : (
          <p className="text-sm text-slate-500">
            None recorded in your profile.
          </p>
        )}
      </div>
    </div>
  );
}
function AccessScreen({ healthId }: { healthId: string }) {
  const [requests, setRequests] = useState<
    { id: string; doctorName: string; status: string }[]
  >([]);
  const [loading, setLoading] = useState(false);
  async function load() {
    setLoading(true);
    const response = await fetch("/api/patient/access-requests");
    const result = await response.json();
    setRequests(result.requests || []);
    setLoading(false);
  }
  async function respond(requestId: string, action: "approved" | "declined") {
    await fetch("/api/patient/access-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, action }),
    });
    await load();
  }
  return (
    <section className="rounded-2xl border border-border bg-white p-6 shadow-sm">
      <ShieldCheck className="text-primary" size={28} />
      <h2 className="mt-4 text-lg font-semibold text-navy">
        You control access
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
        Give your Health ID{" "}
        <span className="font-semibold text-primary">{healthId}</span> to a
        doctor. They can locate your record and send you a secure access
        request. No provider can see your medical details without your approval.
      </p>
      <button
        onClick={load}
        disabled={loading}
        className="mt-5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white"
      >
        {loading ? "Loading..." : "Load access requests"}
      </button>
      <div className="mt-5 divide-y divide-border">
        {requests.map((request) => (
          <div
            key={request.id}
            className="flex flex-wrap items-center justify-between gap-3 py-4"
          >
            <div>
              <p className="font-semibold text-navy">{request.doctorName}</p>
              <p className="text-sm text-slate-500">
                Request status: {request.status}
              </p>
            </div>
            {request.status === "pending" && (
              <div className="flex gap-2">
                <button
                  onClick={() => respond(request.id, "declined")}
                  className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-slate-600"
                >
                  Decline
                </button>
                <button
                  onClick={() => respond(request.id, "approved")}
                  className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white"
                >
                  Approve
                </button>
              </div>
            )}
          </div>
        ))}
        {!loading && requests.length === 0 && (
          <p className="py-4 text-sm text-slate-500">
            No access requests loaded yet.
          </p>
        )}
      </div>
    </section>
  );
}
function ProfileSettings({
  user,
  profile,
}: {
  user: AuthUser;
  profile: PatientProfile;
}) {
  const router = useRouter();
  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
      <div className="space-y-6">
        <HealthIdCard
          name={`${user.firstName} ${user.lastName}`}
          healthId={profile.healthId}
          bloodGroup={profile.bloodGroup}
          dateOfBirth={profile.dateOfBirth}
        />
        <RecentVitalsEditor
          initialVitals={profile.recentVitals}
          onSaved={() => router.refresh()}
        />
      </div>
      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-navy">Personal information</h2>
        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
          <Detail label="Date of birth" value={profile.dateOfBirth} />
          <Detail label="Gender" value={profile.gender} />
          <Detail label="Blood group" value={profile.bloodGroup} />
          <Detail
            label="Emergency contact"
            value={
              profile.emergencyName
                ? `${profile.emergencyName} · ${profile.emergencyPhone}`
                : undefined
            }
          />
          <Detail label="Address" value={profile.address} />
          <Detail label="Health ID" value={profile.healthId} />
        </dl>
      </section>
    </div>
  );
}

function Onboarding({
  healthId,
  error,
  saving,
  onSave,
}: {
  healthId: string;
  error: string;
  saving: boolean;
  onSave: (data: FormData) => void;
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary-muted px-3 py-1 text-xs font-semibold text-primary">
          <HeartPulse size={14} /> Step 1 of 1
        </span>
        <h1 className="mt-3 text-2xl font-bold text-navy sm:text-3xl">
          Complete your health profile
        </h1>
        <p className="mt-2 text-slate-500">
          This gives you a safer, more useful lifelong health record. You can
          update these details anytime.
        </p>
      </div>
      <div className="mb-5 rounded-2xl border border-primary/20 bg-primary-muted p-4">
        <p className="text-sm text-slate-600">Your secure Health ID</p>
        <p className="mt-1 font-heading text-xl font-bold tracking-wide text-primary">
          {healthId}
        </p>
      </div>
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}
      <form
        action={onSave}
        className="space-y-6 rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-7"
      >
        <section>
          <h2 className="font-semibold text-navy">Personal details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Date of birth *" name="dateOfBirth" type="date" />
            <Select
              label="Gender *"
              name="gender"
              options={["Female", "Male", "Non-binary", "Prefer not to say"]}
            />
            <Select
              label="Blood group *"
              name="bloodGroup"
              options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]}
            />
            <Field label="Address" name="address" placeholder="City, State" />
          </div>
        </section>
        <section>
          <h2 className="font-semibold text-navy">Emergency contact</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field
              label="Contact name *"
              name="emergencyName"
              placeholder="Full name"
            />
            <Field
              label="Contact phone *"
              name="emergencyPhone"
              type="tel"
              placeholder="+91 98765 43210"
            />
          </div>
        </section>
        <section>
          <h2 className="font-semibold text-navy">Medical information</h2>
          <p className="mt-1 text-sm text-slate-500">
            Separate multiple entries with commas.
          </p>
          <div className="mt-4 space-y-4">
            <Field
              label="Existing conditions"
              name="medicalConditions"
              placeholder="e.g. Asthma, hypertension"
            />
            <Field
              label="Known allergies"
              name="allergies"
              placeholder="e.g. Penicillin, peanuts"
            />
            <Field
              label="Current medications"
              name="currentMedications"
              placeholder="e.g. Metformin 500mg"
            />
          </div>
        </section>
        <button
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 font-semibold text-white hover:bg-primary-dark disabled:opacity-70"
        >
          {saving ? "Saving your profile..." : "Save profile and continue"}
        </button>
      </form>
    </div>
  );
}
function EventForm({
  saving,
  onSubmit,
}: {
  saving: boolean;
  onSubmit: (data: FormData) => void;
}) {
  return (
    <form
      action={onSubmit}
      className="mb-6 rounded-2xl border border-primary/20 bg-primary-muted/40 p-5"
    >
      <h2 className="font-semibold text-navy">Add to your timeline</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          label="Event type"
          name="kind"
          options={eventTypes.map((type) => ({
            label: type.label,
            value: type.value,
          }))}
        />
        <Field
          label="Title"
          name="title"
          placeholder="e.g. Metformin or COVID-19 vaccination"
          list="common-health-records"
        />
        <Field label="Date" name="date" type="date" />
        <Field
          label="Hospital / provider"
          name="provider"
          placeholder="Optional"
        />
      </div>
      <Field
        label="Notes"
        name="notes"
        placeholder="Optional details, diagnosis, or follow-up"
        className="mt-4"
      />
      <datalist id="common-health-records">
        <option value="Metformin" />
        <option value="Paracetamol" />
        <option value="Amoxicillin" />
        <option value="Atorvastatin" />
        <option value="Amlodipine" />
        <option value="Insulin" />
        <option value="COVID-19 vaccination" />
        <option value="Influenza vaccination" />
        <option value="Hepatitis B vaccination" />
        <option value="Tetanus vaccination" />
        <option value="MMR vaccination" />
      </datalist>
      <button
        disabled={saving}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
      >
        {saving ? "Adding..." : "Add event"}
      </button>
    </form>
  );
}
function EmptyTimeline({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="mt-5 rounded-xl border border-dashed border-border p-8 text-center">
      <CalendarDays className="mx-auto text-primary" size={28} />
      <p className="mt-3 font-medium text-navy">Your timeline starts here</p>
      <p className="mt-1 text-sm text-slate-500">
        Add hospital visits, vaccinations, reports, and other important health
        events.
      </p>
      <button
        onClick={onAdd}
        className="mt-4 text-sm font-semibold text-primary"
      >
        Add your first event
      </button>
    </div>
  );
}
function Detail({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 text-slate-700">{value || "Not added"}</dd>
    </div>
  );
}
function Field({
  label,
  name,
  type = "text",
  placeholder,
  className = "",
  list,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  className?: string;
  list?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-medium text-navy">
        {label}
      </span>
      <input
        required={label.includes("*")}
        name={name}
        type={type}
        list={list}
        placeholder={placeholder}
        className="w-full rounded-xl border border-border px-3.5 py-3 text-sm outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
    </label>
  );
}
function Select({
  label,
  name,
  options,
}: {
  label: string;
  name: string;
  options: (string | { label: string; value: string })[];
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-navy">
        {label}
      </span>
      <select
        required
        name={name}
        defaultValue=""
        className="w-full rounded-xl border border-border bg-white px-3.5 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
      >
        <option value="" disabled>
          Select an option
        </option>
        {options.map((option) => {
          const value = typeof option === "string" ? option : option.value;
          const text = typeof option === "string" ? option : option.label;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </label>
  );
}
