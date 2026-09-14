import { NextResponse } from "next/server";
import type { StoredReport } from "@/lib/reports";
import { readPrivateReportObject } from "@/lib/b2";

function configured(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

export async function processPrivateReport(report: StoredReport) {
  const serviceUrl = configured("MEDICAL_NLP_SERVICE_URL");
  const token = configured("MEDICAL_NLP_SERVICE_TOKEN");
  const file = await readPrivateReportObject(report.objectKey);
  const form = new FormData();
  form.append(
    "file",
    new Blob([Uint8Array.from(file)], { type: report.contentType }),
    report.fileName,
  );
  const response = await fetch(`${serviceUrl.replace(/\/$/, "")}/process`, {
    method: "POST",
    headers: { "X-Internal-Token": token },
    body: form,
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Medical extraction service failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  return response.json() as Promise<{
    ocrStatus: "completed" | "failed";
    extractionStatus: "completed" | "failed";
    extractedText?: string;
    extractedEntities?: Record<string, string[]>;
    processedAt: string;
    modelVersion?: string;
    processingError?: string;
  }>;
}

export function processingUnavailableResponse() {
  return NextResponse.json(
    { message: "Medical report processing is not configured." },
    { status: 503 },
  );
}
