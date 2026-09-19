"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Bell,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Pill,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Sun,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Logo from "@/components/ui/Logo";
import ActionOverlay from "@/components/ui/ActionOverlay";
import type { AuthUser, PatientVitals } from "@/types/auth";
import { cn, formatDisplayDate } from "@/lib/utils";
import HealthSummaryPanel from "@/components/dashboard/HealthSummaryPanel";
import IntelligentTimeline from "@/components/dashboard/IntelligentTimeline";
import { RecentVitalsCard } from "@/components/dashboard/RecentVitalsCard";
import { ClinicalFacts } from "@/components/dashboard/PatientDashboard";

type NavigationLink = [LucideIcon, string, string];

const patientLinks: NavigationLink[] = [
  [LayoutDashboard, "Overview", "overview"],
  [Activity, "Health Timeline", "timeline"],
  [FileText, "Reports", "reports"],
  [Pill, "Medications", "medications"],
  [AlertTriangle, "Allergies", "allergies"],
  [Syringe, "Vaccinations", "vaccinations"],
  [Stethoscope, "Doctors", "doctors"],
  [Settings, "Settings", "settings"],
];
const doctorLinks: NavigationLink[] = [
  [LayoutDashboard, "Overview", "overview"],
  [Search, "Patient Search", "search"],
  [Users, "My Patients", "patients"],
  [FileText, "Uploaded Reports", "reports"],
  [ShieldCheck, "Access Requests", "requests"],
  [Settings, "Settings", "settings"],
];

export function PatientContent({ user }: { user: AuthUser }) {
  const cards = [
    ["Health score", "86", "Good", HeartPulse, "text-success"],
    ["Medical reports", "24", "3 new this year", FileText, "text-primary"],
    ["Active medications", "3", "No conflicts found", Pill, "text-success"],
    ["Allergies", "2", "Keep doctors informed", AlertTriangle, "text-warning"],
  ] as const;
  return (
    <>
      <Header
        title={`Good morning, ${user.firstName}`}
        subtitle="Here is a clear view of your health today."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([title, value, note, Icon, color]) => (
          <article
            key={title}
            className="rounded-2xl border border-border bg-white p-5 shadow-sm"
          >
            <Icon className={cn("mb-4", color)} size={22} />
            <p className="text-sm text-slate-500">{title}</p>
            <p className="mt-1 text-3xl font-bold text-navy">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{note}</p>
          </article>
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.45fr_1fr]">
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
          <SectionTitle title="Health timeline" action="View all" />
          <div className="mt-5 space-y-5">
            {[
              ["Blood test", "Mar 12, 2026", "Results normal", "bg-success"],
              ["MRI scan", "Feb 28, 2026", "Report available", "bg-primary"],
              [
                "General consultation",
                "Feb 15, 2026",
                "Completed",
                "bg-warning",
              ],
            ].map(([title, date, status, color]) => (
              <div key={title} className="flex gap-3">
                <span
                  className={cn(
                    "mt-1.5 h-3 w-3 shrink-0 rounded-full ring-4 ring-primary-muted",
                    color,
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap justify-between gap-1">
                    <p className="font-semibold text-navy">{title}</p>
                    <p className="text-xs text-slate-400">{date}</p>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{status}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border border-primary/20 bg-primary-muted/50 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white p-2.5 text-primary shadow-sm">
              <ShieldCheck size={21} />
            </div>
            <div>
              <h2 className="font-semibold text-navy">
                Your record is protected
              </h2>
              <p className="text-xs text-slate-500">
                You control who can access it.
              </p>
            </div>
          </div>
          <div className="mt-5 rounded-xl bg-white/80 p-4">
            <p className="text-sm font-medium text-navy">
              Medication safety check
            </p>
            <p className="mt-1 text-sm text-slate-500">
              No potential drug or allergy conflicts detected.
            </p>
          </div>
          <button className="mt-5 text-sm font-semibold text-primary">
            Manage access permissions →
          </button>
        </section>
      </div>
    </>
  );
}

export function DoctorContent({ user }: { user: AuthUser }) {
  const tab = useSearchParams().get("tab") || "overview";
  if (tab !== "overview") return <DoctorSection tab={tab} />;
  const stats = [
    ["Patients under care", "48", Users, "text-primary"],
    ["Access requests", "5", ShieldCheck, "text-warning"],
    ["New reports", "12", FileText, "text-success"],
    ["Safety alerts", "2", AlertTriangle, "text-danger"],
  ] as const;
  return (
    <>
      <Header
        title={`Welcome, Dr. ${user.lastName}`}
        subtitle="Review your patients and make informed care decisions."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([title, value, Icon, color]) => (
          <article
            key={title}
            className="rounded-2xl border border-border bg-white p-5 shadow-sm"
          >
            <Icon className={color} size={22} />
            <p className="mt-4 text-sm text-slate-500">{title}</p>
            <p className="mt-1 text-3xl font-bold text-navy">{value}</p>
          </article>
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
          <SectionTitle
            title="Recent patient activity"
            action="Search patients"
          />
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="pb-3 font-medium">Patient</th>
                  <th className="pb-3 font-medium">Latest update</th>
                  <th className="pb-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {[
                  ["Ananya Sharma", "Blood report uploaded", "Review needed"],
                  ["Rahul Mehta", "Medication updated", "No alerts"],
                  ["Priya Nair", "Access request sent", "Awaiting consent"],
                ].map(([name, update, status]) => (
                  <tr key={name}>
                    <td className="py-4 font-semibold text-navy">{name}</td>
                    <td className="py-4 text-slate-500">{update}</td>
                    <td className="py-4">
                      <span className="rounded-full bg-primary-muted px-2.5 py-1 text-xs font-medium text-primary">
                        {status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
          <SectionTitle title="Clinical safety alerts" />
          <div className="mt-5 space-y-3">
            <div className="rounded-xl border border-danger/20 bg-red-50 p-4">
              <p className="font-medium text-navy">
                Potential drug interaction
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Review required before confirming prescription.
              </p>
            </div>
            <div className="rounded-xl border border-warning/20 bg-amber-50 p-4">
              <p className="font-medium text-navy">
                Allergy information available
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Check patient records before treatment.
              </p>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

function DoctorSection({ tab }: { tab: string }) {
  const [query, setQuery] = useState("");
  const [patients, setPatients] = useState<
    { id: string; name: string; healthId: string }[]
  >([]);
  const [requests, setRequests] = useState<
    { id: string; patientName: string; healthId: string; status: string }[]
  >([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const config: Record<string, [string, string]> = {
    search: [
      "Patient search",
      "Search by patient name or LifeRecord Health ID and send a consent request.",
    ],
    patients: [
      "My patients",
      "Patients whose access requests have been approved will appear here.",
    ],
    reports: [
      "Uploaded reports",
      "Review reports only after a patient grants access.",
    ],
    requests: [
      "Access requests",
      "Track record-access requests that are waiting for patient consent.",
    ],
    settings: ["Doctor settings", "Your secure clinical workspace settings."],
  };
  const [title, subtitle] = config[tab] || config.search;
  async function search() {
    setLoading(true);
    setMessage("");
    const response = await fetch(
      `/api/doctor/patients?query=${encodeURIComponent(query)}`,
    );
    const result = await response.json();
    setPatients(result.patients || []);
    setLoading(false);
  }
  async function requestAccess(healthId: string) {
    setLoading(true);
    const response = await fetch("/api/doctor/access-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ healthId }),
    });
    const result = await response.json();
    setMessage(
      response.ok
        ? "Access request sent. The patient must approve it before any record is shared."
        : result.message,
    );
    setLoading(false);
  }
  async function loadRequests() {
    setLoading(true);
    const response = await fetch("/api/doctor/access-requests");
    const result = await response.json();
    setRequests(result.requests || []);
    setLoading(false);
  }
  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
        <p className="mt-1 text-slate-500">{subtitle}</p>
      </div>
      {message && (
        <div className="mb-5 rounded-xl border border-primary/20 bg-primary-muted px-4 py-3 text-sm text-primary">
          {message}
        </div>
      )}
      {tab === "search" ? (
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && search()}
              placeholder="Enter a name, Health ID, or scanned QR value"
              className="flex-1 rounded-xl border border-border px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <button
              onClick={search}
              disabled={loading}
              className="rounded-xl bg-primary px-5 py-3 font-semibold text-white hover:bg-primary-dark"
            >
              {loading ? "Searching..." : "Search"}
            </button>
          </div>
          <QrScanner
            onScan={(value) => {
              setQuery(value);
              setMessage("QR code scanned. Select Search to find the patient.");
            }}
          />
          <div className="mt-5 divide-y divide-border">
            {patients.map((patient) => (
              <div
                key={patient.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-navy">{patient.name}</p>
                  <p className="text-sm text-slate-500">{patient.healthId}</p>
                </div>
                <button
                  onClick={() => requestAccess(patient.healthId)}
                  className="rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-primary"
                >
                  Request access
                </button>
              </div>
            ))}
            {!loading && query && patients.length === 0 && (
              <p className="py-5 text-sm text-slate-500">
                No matching patient found.
              </p>
            )}
          </div>
        </section>
      ) : tab === "requests" ? (
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <button
            onClick={loadRequests}
            disabled={loading}
            className="mb-3 rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-primary"
          >
            {loading ? "Loading..." : "Load requests"}
          </button>
          <div className="divide-y divide-border">
            {requests.map((request) => (
              <div
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div>
                  <p className="font-semibold text-navy">
                    {request.patientName}
                  </p>
                  <p className="text-sm text-slate-500">{request.healthId}</p>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-warning">
                  {request.status}
                </span>
              </div>
            ))}
            {!loading && requests.length === 0 && (
              <p className="py-5 text-sm text-slate-500">
                No requests loaded yet.
              </p>
            )}
          </div>
        </section>
      ) : tab === "patients" || tab === "reports" ? (
        <DoctorDataPanel tab={tab} />
      ) : (
        <section className="rounded-2xl border border-border bg-white p-6 shadow-sm">
          <ShieldCheck className="text-primary" size={28} />
          <h2 className="mt-4 text-lg font-semibold text-navy">
            Secure clinical workspace
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Update account preferences and use Patient Search to locate a
            patient through their Health ID.
          </p>
        </section>
      )}
    </>
  );
}

function QrScanner({ onScan }: { onScan: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!open) return;
    const Detector = (
      window as Window & {
        BarcodeDetector?: new (options: { formats: string[] }) => {
          detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
        };
      }
    ).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const detector = new Detector({ formats: ["qr_code"] });
    void navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((media) => {
        stream = media;
        if (videoRef.current) {
          videoRef.current.srcObject = media;
          void videoRef.current.play();
          timer = setInterval(() => {
            if (!videoRef.current) return;
            void detector.detect(videoRef.current).then((codes) => {
              if (codes[0]?.rawValue) {
                onScan(codes[0].rawValue);
                setOpen(false);
              }
            });
          }, 500);
        }
      })
      .catch(() => setMessage("Camera permission was not granted."));
    return () => {
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [open, onScan]);
  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const Detector = (window as Window & { BarcodeDetector?: unknown })
      .BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setMessage(
        "Camera QR scanning is not supported by this browser. Use a QR scanner that enters the code into the search box.",
      );
      return;
    }
    setMessage("");
    setOpen(true);
  }
  return (
    <div className="mt-3">
      <button
        onClick={toggle}
        className="rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-primary"
      >
        {open ? "Close scanner" : "Scan patient QR"}
      </button>
      {open && (
        <div className="mt-3 max-w-sm overflow-hidden rounded-xl bg-navy p-2">
          <video
            ref={videoRef}
            className="aspect-square w-full rounded-lg object-cover"
            muted
            playsInline
          />
        </div>
      )}
      {message && <p className="mt-2 text-sm text-slate-500">{message}</p>}
    </div>
  );
}

function DoctorDataPanel({ tab }: { tab: "patients" | "reports" }) {
  const [patients, setPatients] = useState<
    { id: string; name: string; healthId: string }[]
  >([]);
  const [reports, setReports] = useState<
    {
      id: string;
      fileName: string;
      type: string;
      size: number;
      uploadedAt: string;
      category?: string;
      patientName?: string;
      contentType: string;
      extractionStatus?: string;
    }[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [patientVitals, setPatientVitals] = useState<PatientVitals | undefined>();
  const [extraction, setExtraction] = useState<{
    text: string;
    entities: Record<string, unknown[]>;
    reportId: string;
    error?: string;
  } | null>(null);

  async function load() {
    setLoading(true);
    setMessage("");
    const response = await fetch(
      tab === "patients" ? "/api/doctor/my-patients" : "/api/doctor/reports",
    );
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.message || "Unable to load data.");
      setLoading(false);
      return;
    }
    if (tab === "patients") setPatients(result.patients || []);
    else setReports(result.reports || []);
    setLoading(false);
  }

  async function loadExtraction(reportId: string) {
    const response = await fetch(`/api/reports/${reportId}/processing`);
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.message || "Unable to load extracted information.");
      return;
    }
    setExtraction({
      text: result.extractedText || "",
      entities: result.extractedEntities || {},
      reportId,
      error: result.processingError,
    });
  }

  useEffect(() => {
    if (!selectedPatient) {
      setPatientVitals(undefined);
      return;
    }
    let cancelled = false;
    void fetch(`/api/patients/${selectedPatient.id}/health`)
      .then((response) => response.json())
      .then((result) => {
        if (!cancelled) {
          setPatientVitals(result.recentVitals || undefined);
        }
      })
      .catch(() => {
        if (!cancelled) setPatientVitals(undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPatient]);

  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
      <button
        onClick={load}
        disabled={loading}
        className="mb-4 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white"
      >
        {loading
          ? "Loading..."
          : `Load ${tab === "patients" ? "patients" : "reports"}`}
      </button>
      {message && <p className="mb-4 text-sm text-danger">{message}</p>}

      {tab === "patients" ? (
        <div className="divide-y divide-border">
          {patients.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div>
                <p className="font-semibold text-navy">{item.name}</p>
                <p className="mt-1 text-sm text-slate-500">{item.healthId}</p>
              </div>
              <button
                onClick={() =>
                  setSelectedPatient({ id: item.id, name: item.name })
                }
                className="rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-primary"
              >
                View health snapshot
              </button>
            </div>
          ))}
          {!loading && patients.length === 0 && (
            <p className="py-4 text-sm text-slate-500">
              No approved patients loaded yet.
            </p>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          {reports.length === 0 && !loading ? (
            <p className="py-4 text-sm text-slate-500">
              No approved patient reports loaded yet. Reports appear only after
              a patient approves your access request.
            </p>
          ) : (
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="pb-3 pr-4 font-medium">Patient</th>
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
                    <td className="py-4 pr-4 text-slate-600">
                      {report.patientName || "Patient"}
                    </td>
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
                      {report.category || "-"}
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
                        {report.extractionStatus === "completed" && (
                          <button
                            type="button"
                            onClick={() => loadExtraction(report.id)}
                            className="rounded-lg border border-primary px-2.5 py-1.5 text-xs font-semibold text-primary"
                          >
                            Extracted data
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {selectedPatient && (
        <div className="mt-6 space-y-6 border-t border-border pt-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-navy">
              {selectedPatient.name}&apos;s health snapshot
            </h2>
            <button
              onClick={() => setSelectedPatient(null)}
              className="text-sm font-semibold text-primary"
            >
              Close
            </button>
          </div>
          <HealthSummaryPanel patientId={selectedPatient.id} />
          <RecentVitalsCard vitals={patientVitals} />
          <IntelligentTimeline patientId={selectedPatient.id} />
        </div>
      )}
      {extraction && (
        <section className="fixed inset-4 z-[70] overflow-y-auto rounded-3xl border border-primary/20 bg-white p-5 shadow-2xl shadow-navy/20 sm:inset-x-12 sm:inset-y-10 sm:p-7">
          <div className="flex items-center justify-between gap-3">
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
            Informational extraction only. Verify every item against the
            original report.
          </p>
          {extraction.error ? (
            <p className="mt-3 text-sm text-danger">{extraction.error}</p>
          ) : (
            <>
              <ClinicalFacts
                entities={extraction.entities}
                reportId={extraction.reportId}
              />
              <div className="hidden mt-4 grid gap-3 sm:grid-cols-2">
                {Object.entries(extraction.entities)
                  .filter(([, values]) => values.length)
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
            </>
          )}
        </section>
      )}
    </section>
  );
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-slate-500 sm:text-base">{subtitle}</p>
    </div>
  );
}
function SectionTitle({ title, action }: { title: string; action?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-lg font-semibold text-navy">{title}</h2>
      {action && (
        <button className="shrink-0 text-sm font-semibold text-primary">
          {action} →
        </button>
      )}
    </div>
  );
}

export default function DashboardShell({
  user,
  children,
}: {
  user: AuthUser;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dark, setDark] = useState(false);
  const router = useRouter();
  const activeTab = useSearchParams().get("tab") || "overview";
  const links = user.role === "patient" ? patientLinks : doctorLinks;
  useEffect(() => {
    const saved = window.localStorage.getItem("liferecord-theme");
    const enabled = saved === "dark";
    setDark(enabled);
    document.documentElement.classList.toggle("dark", enabled);
  }, []);
  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("liferecord-theme", next ? "dark" : "light");
  }
  async function logout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }
  return (
    <div className="min-h-screen bg-surface">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-navy p-5 text-white transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="mb-8">
          <Logo variant="light" />
          <p className="mt-8 px-3 text-xs font-semibold uppercase tracking-widest text-white/45">
            {user.role} portal
          </p>
        </div>
        <nav className="space-y-1">
          {links.map(([Icon, label, tab]) => (
            <Link
              onClick={() => setOpen(false)}
              key={label}
              href={`/dashboard?tab=${tab}`}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition",
                activeTab === tab
                  ? "bg-white/15 font-semibold text-white"
                  : "text-white/65 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-white/10 pt-4">
          <div className="mb-4 flex items-center gap-3 px-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-bold">
              {user.firstName[0]}
              {user.lastName[0]}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {user.firstName} {user.lastName}
              </p>
              <p className="truncate text-xs text-white/55">{user.email}</p>
            </div>
          </div>
          <button
            onClick={logout}
            disabled={busy}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/70 hover:bg-white/10 hover:text-white"
          >
            <LogOut size={18} />
            {busy ? "Signing out..." : "Log out"}
          </button>
        </div>
      </aside>
      {open && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-navy/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <main className="min-h-screen lg:ml-72">
        <div className="flex h-16 items-center justify-between border-b border-border bg-white px-4 sm:px-6 lg:px-8">
          <button
            onClick={() => setOpen(!open)}
            className="rounded-lg p-2 text-navy lg:hidden"
            aria-label="Open navigation"
          >
            {open ? <X /> : <Menu />}
          </button>
          <div className="lg:hidden">
            <Logo showTagline={false} />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-surface"
              aria-label={
                dark ? "Switch to light theme" : "Switch to dark theme"
              }
            >
              {dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button className="rounded-lg p-2 text-slate-500 hover:bg-surface">
              <Bell size={20} />
            </button>
            <span className="hidden text-sm text-slate-500 sm:block">
              {user.role === "patient"
                ? "Your personal health record"
                : "Secure clinical workspace"}
            </span>
          </div>
        </div>
        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          {children ??
            (user.role === "patient" ? (
              <PatientContent user={user} />
            ) : (
              <DoctorContent user={user} />
            ))}
        </div>
      </main>
      {busy && (
        <ActionOverlay
          title="Signing you out securely"
          detail="Ending your LifeRecord session and returning to sign in."
          steps={["Closing your secure session", "Protecting your record"]}
        />
      )}
    </div>
  );
}
