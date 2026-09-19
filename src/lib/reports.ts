import { ObjectId, type Db } from "mongodb";
import { NextResponse } from "next/server";
import type { AuthUser } from "@/types/auth";
import {
  inferReportCategory,
  reportTypeLabel,
  resolveReportAccess,
} from "@/lib/report-access";
import {
  deleteReportObject,
  presignReportObject,
  reportObjectExists,
  REPORT_PRESIGN_TTL_SECONDS,
} from "@/lib/b2";

export interface StoredReport {
  _id: ObjectId;
  userId: string;
  fileName: string;
  objectKey: string;
  contentType: string;
  size: number;
  uploadedAt: Date;
  provider?: string;
  reportDate?: string;
  category?: string;
  ocrStatus?: "pending" | "processing" | "completed" | "failed";
  extractionStatus?: "pending" | "processing" | "completed" | "failed";
  extractedText?: string;
  // Structured, source-grounded clinical facts. Older reports may still hold
  // the previous string-array shape and are supported by the summary reader.
  extractedEntities?: Record<string, unknown>;
  processedAt?: Date;
  modelVersion?: string;
  processingError?: string;
}

export function parseReportObjectId(id: string): ObjectId | null {
  if (!ObjectId.isValid(id)) return null;
  return new ObjectId(id);
}

export async function findReportById(
  db: Db,
  id: string,
): Promise<StoredReport | null> {
  const objectId = parseReportObjectId(id);
  if (!objectId) return null;
  const report = await db
    .collection("reportDocuments")
    .findOne({ _id: objectId });
  return report as StoredReport | null;
}

export async function doctorHasApprovedConsent(
  db: Db,
  doctorId: string,
  patientId: string,
): Promise<boolean> {
  const request = await db.collection("accessRequests").findOne({
    doctorId,
    patientId,
    status: "approved",
  });
  return Boolean(request);
}

export async function authorizeReportForUser(
  user: AuthUser | null,
  report: StoredReport,
  db: Db,
): Promise<
  | { ok: true }
  | { ok: false; response: NextResponse }
> {
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ message: "Unauthorized" }, { status: 401 }),
    };
  }

  const hasConsent =
    user.role === "doctor"
      ? await doctorHasApprovedConsent(db, user.id, report.userId)
      : false;

  const access = resolveReportAccess(user, report.userId, hasConsent);
  if (!access.allowed) {
    return {
      ok: false,
      response: NextResponse.json({ message: access.message }, { status: 403 }),
    };
  }

  return { ok: true };
}

export function serializeReport(report: StoredReport) {
  return {
    id: report._id.toString(),
    fileName: report.fileName,
    contentType: report.contentType,
    type: reportTypeLabel(report.contentType),
    category: inferReportCategory(report.contentType, report.category),
    size: report.size,
    uploadedAt: report.uploadedAt.toISOString(),
    provider: report.provider,
    reportDate: report.reportDate,
    ocrStatus: report.ocrStatus || "pending",
    extractionStatus: report.extractionStatus || "pending",
    processedAt: report.processedAt?.toISOString(),
    modelVersion: report.modelVersion,
  };
}

export async function createPresignedAccess(
  report: StoredReport,
  disposition: "inline" | "attachment",
) {
  const exists = await reportObjectExists(report.objectKey);
  if (!exists) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          message:
            "Report file is missing from secure storage. Contact support if this persists.",
        },
        { status: 404 },
      ),
    };
  }

  try {
    const url = await presignReportObject(
      report.objectKey,
      report.fileName,
      disposition,
      report.contentType,
    );
    const expiresAt = new Date(
      Date.now() + REPORT_PRESIGN_TTL_SECONDS * 1000,
    ).toISOString();
    return { ok: true as const, url, expiresAt };
  } catch (error) {
    console.error("Failed to create presigned report URL", error);
    return {
      ok: false as const,
      response: NextResponse.json(
        { message: "Unable to prepare secure report access." },
        { status: 500 },
      ),
    };
  }
}

export async function deleteReportRecord(db: Db, report: StoredReport) {
  const reportId = report._id.toString();

  try {
    await deleteReportObject(report.objectKey);
  } catch (error: unknown) {
    const missing =
      error &&
      typeof error === "object" &&
      ("name" in error &&
        (error.name === "NotFound" || error.name === "NoSuchKey"));
    if (!missing) {
      console.error("B2 delete failed", error);
      return {
        ok: false as const,
        response: NextResponse.json(
          { message: "Unable to delete the report file from secure storage." },
          { status: 500 },
        ),
      };
    }
  }

  try {
    await db.collection("reportDocuments").deleteOne({ _id: report._id });
    await db.collection("timelineEvents").deleteMany({ reportId });
    return { ok: true as const };
  } catch (error) {
    console.error("Mongo delete failed after B2 delete", error);
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          message:
            "Report file was removed but metadata cleanup failed. Please retry or contact support.",
        },
        { status: 500 },
      ),
    };
  }
}
