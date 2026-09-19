import type { Db } from "mongodb";
import type { StoredReport } from "@/lib/reports";
import { buildHealthSummary, buildIntelligentTimeline, type HealthProfileInput, type RawHealthEvent } from "@/lib/health-summary";

export async function loadPatientHealthData(db: Db, patientId: string) {
  const [profile, events, reports] = await Promise.all([
    db.collection("patientProfiles").findOne({ userId: patientId }),
    db.collection("timelineEvents").find({ userId: patientId }).toArray(),
    db.collection("reportDocuments").find({ userId: patientId }).toArray(),
  ]);
  const typedReports = reports as StoredReport[];
  return {
    summary: buildHealthSummary((profile || {}) as HealthProfileInput, events as unknown as RawHealthEvent[], typedReports),
    timeline: buildIntelligentTimeline(events as unknown as RawHealthEvent[], typedReports),
  };
}
