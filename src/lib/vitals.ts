import type { PatientVitals } from "@/types/auth";

export function normalizeVitals(input: unknown): PatientVitals | undefined {
  if (!input || typeof input !== "object") return undefined;
  const raw = input as Record<string, unknown>;
  const pick = (key: keyof PatientVitals) =>
    typeof raw[key] === "string" ? raw[key].trim() : undefined;

  const vitals: PatientVitals = {
    bloodPressure: pick("bloodPressure"),
    pulse: pick("pulse"),
    bloodSugar: pick("bloodSugar"),
    weight: pick("weight"),
    height: pick("height"),
    temperature: pick("temperature"),
    oxygenSaturation: pick("oxygenSaturation"),
    recordedAt: pick("recordedAt"),
  };

  const hasValue = Object.values(vitals).some(Boolean);
  return hasValue ? vitals : undefined;
}

export function serializeVitalsFromProfile(profile: Record<string, unknown> | null | undefined) {
  return normalizeVitals(profile?.recentVitals);
}
