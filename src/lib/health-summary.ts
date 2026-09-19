import type { StoredReport } from "@/lib/reports";

export type IntelligentTimelineEvent = {
  id: string;
  date: string;
  type:
    | "hospital_visit"
    | "diagnosis"
    | "medication"
    | "allergy"
    | "vaccination"
    | "procedure"
    | "lab"
    | "report"
    | "symptom";
  title: string;
  detail?: string;
  reportId?: string;
  source: "record" | "report";
  dateUncertain?: boolean;
  context?: string;
};

export type RawHealthEvent = {
  _id: { toString(): string };
  kind: string;
  title: string;
  date?: string;
  provider?: string;
  notes?: string;
  reportId?: string;
  createdAt?: Date;
};

export type HealthProfileInput = {
  medicalConditions?: string[];
  currentMedications?: string[];
  allergies?: string[];
};

type Fact = {
  name?: string;
  originalText?: string;
  context?: string;
  date?: string;
  value?: string;
  unit?: string;
  dose?: string;
  frequency?: string;
  duration?: string;
  status?: string;
  flag?: string;
  referenceRange?: string;
  source?: {
    reportId?: string;
    documentName?: string;
    snippet?: string;
    confidence?: string;
  };
};

const typeMap: Record<string, IntelligentTimelineEvent["type"]> = {
  hospital_visit: "hospital_visit",
  encounter: "hospital_visit",
  encounters: "hospital_visit",

  diagnosis: "diagnosis",
  diagnoses: "diagnosis",

  medication: "medication",
  medications: "medication",

  allergy: "allergy",
  allergies: "allergy",

  vaccination: "vaccination",
  vaccinations: "vaccination",

  procedure: "procedure",
  procedures: "procedure",

  symptom: "symptom",
  symptoms: "symptom",

  lab: "lab",
  labs: "lab",

  report: "report",
  imaging: "report",
};

const map: Array<[string, IntelligentTimelineEvent["type"]]> = [
  ["diagnoses", "diagnosis"],
  ["medications", "medication"],
  ["allergies", "allergy"],
  ["vaccinations", "vaccination"],
  ["procedures", "procedure"],
  ["encounters", "hospital_visit"],
  ["labs", "lab"],
  ["symptoms", "symptom"],
  ["imaging", "report"],
];

const unique = (values: string[]) => [
  ...new Set(
    values
      .filter(Boolean)
      .map((value) => value.trim())
      .filter(Boolean),
  ),
];

const normalize = (value?: string) =>
  value
    ?.trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const usable = (fact: Fact) =>
  fact.context !== "negated" && fact.context !== "family_history";

const isAbnormalLab = (fact: Fact) =>
  fact.flag === "high" ||
  fact.flag === "low" ||
  fact.flag === "abnormal";

const medication = (fact: Fact) =>
  [
    fact.name,
    fact.dose,
    fact.frequency,
    fact.duration,
    fact.status && fact.status !== "unknown" ? fact.status : "",
  ]
    .filter(Boolean)
    .join(" · ");

const labLabel = (fact: Fact) =>
  [
    fact.name,
    fact.value,
    fact.unit,
    fact.flag && fact.flag !== "not_stated"
      ? fact.flag === "high"
        ? "High"
        : fact.flag === "low"
          ? "Low"
          : fact.flag
      : "",
  ]
    .filter(Boolean)
    .join(" ");

const labReference = (fact: Fact) =>
  fact.referenceRange ? `Reference ${fact.referenceRange}` : "";

const factDate = (fact: Fact, report: StoredReport) =>
  fact.date ||
  report.reportDate ||
  report.uploadedAt.toISOString().slice(0, 10);

function facts(report: StoredReport, key: string): Fact[] {
  const value = report.extractedEntities?.[key];

  if (!Array.isArray(value)) return [];

  return value
    .map((item) =>
      typeof item === "string"
        ? {
            name: item,
            source: {
              reportId: report._id.toString(),
              documentName: report.fileName,
              confidence: "review_suggested",
            },
          }
        : (item as Fact),
    )
    .map((item) => ({
      ...item,
      source: {
        reportId: report._id.toString(),
        documentName: report.fileName,
        confidence: "review_suggested",
        ...item.source,
      },
    }));
}

function latestFact(factsList: Fact[]): Fact | undefined {
  return [...factsList]
    .filter(usable)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
}

function reportDate(report: StoredReport): string {
  return (
    report.reportDate ||
    report.uploadedAt.toISOString().slice(0, 10)
  );
}

function formatDate(date?: string): string {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function describeReport(report: StoredReport): string {
  const date = formatDate(reportDate(report));

  return date
    ? `${report.fileName} (${date})`
    : report.fileName;
}

function buildMedicalOverview(input: {
  conditions: string[];
  medications: string[];
  allergies: string[];
  abnormalLabs: Fact[];
  allLabs: Fact[];
  procedures: Fact[];
  vaccinations: Fact[];
  hospitalVisits: Array<{
    date: string;
    title: string;
    detail?: string;
  }>;
  completedReports: StoredReport[];
  incompleteReports: StoredReport[];
  safetyFlags: Array<Record<string, unknown>>;
}): string {
  const {
    conditions,
    medications,
    allergies,
    abnormalLabs,
    allLabs,
    procedures,
    vaccinations,
    hospitalVisits,
    completedReports,
    incompleteReports,
    safetyFlags,
  } = input;

  if (
    !completedReports.length &&
    !conditions.length &&
    !medications.length &&
    !allergies.length
  ) {
    return (
      "No verified medical profile details or completed report " +
      "extractions are available yet. Upload or add a health record " +
      "to build the longitudinal overview."
    );
  }

  const sentences: string[] = [];

  if (conditions.length) {
    const visible = conditions.slice(0, 5);

    sentences.push(
      `Reported conditions include ${joinNatural(visible)}${
        conditions.length > visible.length
          ? ` and ${conditions.length - visible.length} additional item${
              conditions.length - visible.length === 1 ? "" : "s"
            }`
          : ""
      }.`,
    );
  }

  if (medications.length) {
    const visible = medications.slice(0, 4);

    sentences.push(
      `Medication information available in the records includes ${joinNatural(
        visible,
      )}${
        medications.length > visible.length
          ? ` and ${medications.length - visible.length} additional entr${
              medications.length - visible.length === 1 ? "y" : "ies"
            }`
          : ""
      }.`,
    );
  }

  if (allergies.length) {
    sentences.push(
      `Recorded allergies include ${joinNatural(allergies.slice(0, 5))}.`,
    );
  } else {
    sentences.push(
      "No allergy information was identified in the available profile or completed uploaded reports.",
    );
  }

  if (abnormalLabs.length) {
    const abnormalDescriptions = abnormalLabs
      .slice(0, 4)
      .map((lab) => {
        const label = lab.name || "Laboratory result";
        const value = [lab.value, lab.unit].filter(Boolean).join(" ");
        const direction =
          lab.flag === "high"
            ? "high"
            : lab.flag === "low"
              ? "low"
              : "abnormal";

        return `${label}${value ? ` ${value}` : ""} (${direction})`;
      });

    sentences.push(
      `Recent extracted laboratory results include ${joinNatural(
        abnormalDescriptions,
      )}. These are report findings and are not, by themselves, diagnoses.`,
    );
  } else if (allLabs.length) {
    sentences.push(
      `The available reports contain ${allLabs.length} laboratory result${
        allLabs.length === 1 ? "" : "s"
      } without a result currently flagged as high, low, or abnormal.`,
    );
  }

  if (procedures.length) {
    sentences.push(
      `Recorded procedures include ${joinNatural(
        procedures
          .map((fact) => fact.name || fact.originalText || "")
          .filter(Boolean)
          .slice(0, 4),
      )}.`,
    );
  }

  if (vaccinations.length) {
    sentences.push(
      `Vaccination information is available for ${vaccinations.length} recorded item${
        vaccinations.length === 1 ? "" : "s"
      }.`,
    );
  }

  if (hospitalVisits.length) {
    sentences.push(
      `The timeline contains ${hospitalVisits.length} recorded clinical visit${
        hospitalVisits.length === 1 ? "" : "s"
      }.`,
    );
  }

  if (completedReports.length) {
    const latest = [...completedReports].sort((a, b) =>
      reportDate(b).localeCompare(reportDate(a)),
    )[0];

    sentences.push(
      `The latest completed source record is ${describeReport(latest)}.`,
    );
  }

  if (safetyFlags.length) {
    sentences.push(
      `${safetyFlags.length} medication-related item${
        safetyFlags.length === 1 ? " is" : "s are"
      } marked for review.`,
    );
  }

  if (incompleteReports.length) {
    sentences.push(
      `${incompleteReports.length} uploaded report${
        incompleteReports.length === 1 ? " is" : "s are"
      } not fully reflected because processing is incomplete.`,
    );
  }

  sentences.push(
    "This overview organizes patient-entered information and source-linked extracted facts. It is informational and should be checked against the original records and a qualified healthcare professional.",
  );

  return sentences.join(" ");
}

function joinNatural(values: string[]): string {
  const cleaned = unique(values);

  if (cleaned.length === 0) return "";

  if (cleaned.length === 1) return cleaned[0];

  if (cleaned.length === 2) {
    return `${cleaned[0]} and ${cleaned[1]}`;
  }

  return `${cleaned.slice(0, -1).join(", ")}, and ${
    cleaned[cleaned.length - 1]
  }`;
}

function buildDataQuality(
  completedReports: StoredReport[],
  incompleteReports: StoredReport[],
  allergies: string[],
  medications: string[],
): string[] {
  return unique([
    ...completedReports.flatMap((report) =>
      Array.isArray(report.extractedEntities?.dataQuality)
        ? report.extractedEntities.dataQuality.filter(
            (item): item is string => typeof item === "string",
          )
        : [],
    ),

    !allergies.length
      ? "No allergy information was found in the available profile or uploaded documents."
      : "",

    !medications.length
      ? "No medication information has been identified yet."
      : "",

    ...incompleteReports.map(
      (report) =>
        `${report.fileName} is ${
          report.extractionStatus || "pending"
        } and is not reflected in report-derived items.`,
    ),
  ]);
}

function buildMedicationSafetyFlags(
  medicationsFound: Fact[],
  allergiesFound: Fact[],
): Array<Record<string, unknown>> {
  const safetyFlags: Array<Record<string, unknown>> = [];

  const usableMedications = medicationsFound.filter(usable);
  const usableAllergies = allergiesFound.filter(usable);

  const groups = usableMedications.reduce<Record<string, Fact[]>>(
    (accumulator, fact) => {
      const key = normalize(fact.name);

      if (!key) return accumulator;

      (accumulator[key] ||= []).push(fact);

      return accumulator;
    },
    {},
  );

  for (const group of Object.values(groups)) {
    const uniqueSources = new Set(
      group
        .map((fact) => fact.source?.reportId)
        .filter(Boolean),
    );

    /*
     * Only flag repeated medication information when it appears
     * across multiple source records. The same report may legitimately
     * mention a medication more than once.
     */
    if (uniqueSources.size > 1) {
      safetyFlags.push({
        type: "possible_duplicate_medication",
        medication: group[0].name,
        message: `Potential duplicate medication entries for ${group[0].name} across source records — review required.`,
        sources: group.map((fact) => fact.source),
        confidence: "review_suggested",
      });
    }
  }

  for (const medicationFact of usableMedications) {
    for (const allergyFact of usableAllergies) {
      const medicationName = normalize(medicationFact.name);
      const allergyName = normalize(allergyFact.name);

      if (
        medicationName &&
        allergyName &&
        medicationName === allergyName
      ) {
        safetyFlags.push({
          type: "potential_medication_allergy_conflict",
          medication: medicationFact.name,
          allergy: allergyFact.name,
          message:
            `Potential medication/allergy conflict — review required. ` +
            `${medicationFact.name} appears in both source records.`,
          sources: [
            medicationFact.source,
            allergyFact.source,
          ],
          confidence: "review_suggested",
        });
      }
    }
  }

  return safetyFlags;
}

export function buildIntelligentTimeline(
  events: RawHealthEvent[],
  reports: StoredReport[],
): IntelligentTimelineEvent[] {
  const manual = events.map((event) => ({
    id: event._id.toString(),
    date:
      event.date ||
      event.createdAt?.toISOString().slice(0, 10) ||
      "",
    type: typeMap[event.kind] || "report",
    title: event.title,
    detail:
      [event.provider, event.notes]
        .filter(Boolean)
        .join(" · ") || undefined,
    reportId: event.reportId,
    source: "record" as const,
    dateUncertain: !event.date,
  }));

  const extracted: IntelligentTimelineEvent[] = [];

  for (const report of reports) {
    if (report.extractionStatus !== "completed") {
      continue;
    }

    for (const [key, type] of map) {
      const extractedFacts = facts(report, key).filter(usable);

      extractedFacts.forEach((item, index) => {
        const date = factDate(item, report);

        const detail =
          type === "medication"
            ? medication(item)
            : type === "lab"
              ? [
                  item.value,
                  item.unit,
                  labReference(item),
                  item.flag && item.flag !== "not_stated"
                    ? item.flag
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : item.source?.snippet ||
                `Extracted from ${report.fileName}`;

        extracted.push({
          id: `${report._id.toString()}-${key}-${index}`,
          date,
          type,
          title:
            item.name ||
            item.originalText ||
            key,
          detail,
          reportId: report._id.toString(),
          source: "report",
          dateUncertain:
            !item.date && !report.reportDate,
          context: item.context,
        });
      });
    }
  }

  return [...manual, ...extracted]
    .filter((event) => event.date)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function buildHealthSummary(
  profile: HealthProfileInput,
  events: RawHealthEvent[],
  reports: StoredReport[],
) {
  const completedReports = reports.filter(
    (report) => report.extractionStatus === "completed",
  );

  const incompleteReports = reports.filter(
    (report) => report.extractionStatus !== "completed",
  );

  const get = (key: string) =>
    completedReports.flatMap((report) => facts(report, key));

  const diagnoses = get("diagnoses");
  const medicationsFound = get("medications");
  const allergiesFound = get("allergies");
  const labs = get("labs");

  const vaccinations = get("vaccinations").filter(usable);
  const procedures = get("procedures").filter(usable);
  const imaging = get("imaging").filter(usable);
  const symptoms = get("symptoms").filter(usable);

  const timeline = buildIntelligentTimeline(
    events,
    reports,
  );

  /*
   * Profile information is patient-entered information.
   * Extracted information is source-linked report information.
   * We keep both, while removing explicitly negated/family-history
   * extracted facts from the active snapshot.
   */
  const conditions = unique([
    ...(profile.medicalConditions || []),
    ...diagnoses
      .filter(usable)
      .map((fact) => fact.name || ""),
  ]);

  const medications = unique([
    ...(profile.currentMedications || []),
    ...medicationsFound
      .filter(usable)
      .map(medication),
  ]);

  const allergies = unique([
    ...(profile.allergies || []),
    ...allergiesFound
      .filter(usable)
      .map((fact) => fact.name || ""),
  ]);

  /*
   * Abnormal laboratory results are source findings.
   * They must not be converted into diagnoses.
   */
  const importantLabFindings = labs
    .filter(usable)
    .filter(isAbnormalLab)
    .sort((a, b) =>
      (b.date || "").localeCompare(a.date || ""),
    );

  const allLabFindings = labs
    .filter(usable)
    .sort((a, b) =>
      (b.date || "").localeCompare(a.date || ""),
    );

  const safetyFlags = buildMedicationSafetyFlags(
    medicationsFound,
    allergiesFound,
  );

  const hospitalVisits = timeline
    .filter(
      (event) =>
        event.type === "hospital_visit",
    )
    .map((event) => ({
      date: event.date,
      title: event.title,
      detail: event.detail,
    }));

  const recentConditions = diagnoses
    .filter(usable)
    .sort((a, b) =>
      (b.date || "").localeCompare(a.date || ""),
    );

  const medicalOverview = buildMedicalOverview({
    conditions,
    medications,
    allergies,
    abnormalLabs: importantLabFindings,
    allLabs: allLabFindings,
    procedures,
    vaccinations,
    hospitalVisits,
    completedReports,
    incompleteReports,
    safetyFlags,
  });

  const dataQuality = buildDataQuality(
    completedReports,
    incompleteReports,
    allergies,
    medications,
  );

  /*
   * Keep the historical timeline intentionally bounded so that the
   * dashboard remains responsive even when a patient has many reports.
   */
  const historicalEvents = timeline
    .filter(
      (event) =>
        event.source === "report" ||
        event.type === "hospital_visit",
    )
    .slice(0, 50);

  /*
   * Keep source IDs so every generated summary can be traced back
   * to the records that produced it.
   */
  const sourceRecordIds = unique(
    events.map((event) => event._id.toString()),
  );

  const sourceReportIds = unique(
    completedReports.map((report) =>
      report._id.toString(),
    ),
  );

  return {
    medicalOverview,

    overallSnapshot: {
      conditions,
      medications,
      allergies,
    },

    current: {
      conditions,
      medications,
      allergies,
    },

    activeRecentConditions: recentConditions,

    medicationDetails: medicationsFound.filter(usable),

    allergyDetails: allergiesFound.filter(usable),

    vaccinations,

    procedures,

    importantLabFindings,

    /*
     * All extracted labs are retained for the detailed laboratory
     * section. UI can separately use importantLabFindings for
     * highlighted results.
     */
    labFindings: allLabFindings.map(labLabel),

    /*
     * More structured lab information for future UI improvements.
     * Existing consumers can continue using labFindings above.
     */
    recentLabFindings: allLabFindings.slice(0, 20).map((lab) => ({
      name: lab.name,
      value: lab.value,
      unit: lab.unit,
      flag: lab.flag,
      referenceRange: lab.referenceRange,
      date: lab.date,
      source: lab.source,
    })),

    abnormalLabFindings: importantLabFindings.map((lab) => ({
      name: lab.name,
      value: lab.value,
      unit: lab.unit,
      flag: lab.flag,
      referenceRange: lab.referenceRange,
      date: lab.date,
      source: lab.source,
    })),

    imaging,

    symptoms,

    hospitalVisits,

    historicalEvents,

    safetyFlags,

    dataQuality,

    uncertainty:
      "Extracted information is informational and may be incomplete. " +
      "OCR and automated extraction can contain errors. Verify important " +
      "details against the linked original report and a qualified " +
      "healthcare professional.",

    sourceRecordIds,

    sourceReportIds,

    modelVersion: "clinical-facts-v2",

    generatedAt: new Date().toISOString(),
  };
}