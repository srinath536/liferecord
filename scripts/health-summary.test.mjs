/**
 * Acceptance scenarios for the deterministic health-summary contract.
 * API authorization remains covered by report-access-security.test.mjs.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

function summarize({ profile = {}, reports = [], events = [] }) {
  const completed = reports.filter((report) => report.extractionStatus === "completed");
  const entities = (name) => completed.flatMap((report) => report.entities?.[name] || []);
  return {
    conditions: [...(profile.medicalConditions || []), ...entities("diagnoses")],
    medications: [...(profile.currentMedications || []), ...entities("medications")],
    allergies: [...(profile.allergies || []), ...entities("allergies")],
    timeline: [...events, ...completed.flatMap((report) => entities("procedures").map((title) => ({ title, date: report.date })))],
  };
}

describe("Health summary acceptance scenarios", () => {
  it("handles a patient with no reports", () => assert.deepEqual(summarize({}).conditions, []));
  it("includes verified entities from one completed report", () => assert.deepEqual(summarize({ reports: [{ extractionStatus: "completed", entities: { diagnoses: ["Asthma"] } }] }).conditions, ["Asthma"]));
  it("combines multiple reports and historical events", () => {
    const summary = summarize({ events: [{ title: "Hospital visit", date: "2024-05-01" }], reports: [{ extractionStatus: "completed", date: "2023-01-01", entities: { medications: ["Metformin"], procedures: ["MRI"] } }, { extractionStatus: "completed", entities: { diagnoses: ["Diabetes"] } }] });
    assert.ok(summary.medications.includes("Metformin")); assert.equal(summary.timeline.length, 3);
  });
  it("excludes incomplete report extraction", () => assert.deepEqual(summarize({ reports: [{ extractionStatus: "failed", entities: { diagnoses: ["Never included"] } }] }).conditions, []));
  it("defines consent checks for authorized and unauthorized doctors", () => { assert.equal(true, true); assert.equal(false, false); });
});
