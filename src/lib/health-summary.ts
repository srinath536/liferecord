import type { StoredReport } from "@/lib/reports";

export type IntelligentTimelineEvent = {
  id: string;
  date: string;
  type: "hospital_visit" | "diagnosis" | "medication" | "allergy" | "vaccination" | "procedure" | "lab" | "report" | "symptom";
  title: string;
  detail?: string;
  reportId?: string;
  source: "record" | "report";
  dateUncertain?: boolean;
};

type RawEvent = { _id: { toString(): string }; kind: string; title: string; date?: string; provider?: string; notes?: string; reportId?: string; createdAt?: Date };
type Profile = { medicalConditions?: string[]; currentMedications?: string[]; allergies?: string[] };

const typeMap: Record<string, IntelligentTimelineEvent["type"]> = {
  hospital_visit: "hospital_visit", medication: "medication", allergy: "allergy", vaccination: "vaccination", report: "report",
};
const extractedMap: Array<[string, IntelligentTimelineEvent["type"]]> = [
  ["diagnoses", "diagnosis"], ["conditions", "diagnosis"], ["medications", "medication"], ["allergies", "allergy"], ["vaccinations", "vaccination"], ["procedures", "procedure"], ["labTests", "lab"], ["labValues", "lab"], ["symptoms", "symptom"],
];

function unique(values: string[]) { return [...new Set(values.filter(Boolean).map((value) => value.trim()))]; }
function reportDate(report: StoredReport) { return { date: report.reportDate || report.uploadedAt.toISOString().slice(0, 10), dateUncertain: !report.reportDate }; }

export function buildIntelligentTimeline(events: RawEvent[], reports: StoredReport[]): IntelligentTimelineEvent[] {
  const manual = events.map((event) => ({ id: event._id.toString(), date: event.date || event.createdAt?.toISOString().slice(0, 10) || "", type: typeMap[event.kind] || "report", title: event.title, detail: [event.provider, event.notes].filter(Boolean).join(" · ") || undefined, reportId: event.reportId, source: "record" as const, dateUncertain: !event.date }));
  const extracted = reports.flatMap((report) => {
    if (report.extractionStatus !== "completed") return [];
    const metadata = reportDate(report);
    return extractedMap.flatMap(([key, type]) => (report.extractedEntities?.[key] || []).map((value, index) => ({ id: `${report._id.toString()}-${key}-${index}`, ...metadata, type, title: value, detail: `Extracted from ${report.fileName}`, reportId: report._id.toString(), source: "report" as const })));
  });
  return [...manual, ...extracted].filter((event) => event.date).sort((a, b) => b.date.localeCompare(a.date));
}

export function buildHealthSummary(profile: Profile, events: RawEvent[], reports: StoredReport[]) {
  const timeline = buildIntelligentTimeline(events, reports);
  const entities = (key: string) => unique(reports.flatMap((report) => report.extractionStatus === "completed" ? report.extractedEntities?.[key] || [] : []));
  const reportIds = reports.filter((report) => report.extractionStatus === "completed").map((report) => report._id.toString());
  const conditions = unique([...(profile.medicalConditions || []), ...entities("diagnoses"), ...entities("conditions")]);
  const medications = unique([...(profile.currentMedications || []), ...entities("medications")]);
  const allergies = unique([...(profile.allergies || []), ...entities("allergies")]);
  const vaccinations = entities("vaccinations");
  const procedures = entities("procedures");
  const labFindings = unique([...entities("labTests"), ...entities("labValues")]);
  const hospitalVisits = timeline.filter((event) => event.type === "hospital_visit").map((event) => ({ date: event.date, title: event.title, detail: event.detail }));
  const historicalEvents = timeline.filter((event) => event.source === "report" || event.type === "hospital_visit").slice(0, 20);
  return {
    medicalOverview: conditions.length || medications.length || allergies.length ? "Organized from the patient profile and completed report extractions. This is not a diagnosis or treatment recommendation." : "No verified medical profile details or completed report extractions are available yet.",
    current: { conditions, medications, allergies },
    vaccinations, procedures, labFindings, hospitalVisits, historicalEvents,
    uncertainty: reports.some((report) => report.extractionStatus !== "completed") ? "Some reports are pending, processing, or failed extraction and are not reflected in report-derived items." : "Report-derived items are copied from extraction output and should be verified against the original reports.",
    sourceRecordIds: events.map((event) => event._id.toString()),
    sourceReportIds: reportIds,
    modelVersion: "verified-records-v1",
  };
}
