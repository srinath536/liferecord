import { PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import clientPromise from "@/lib/mongodb";
import { b2Bucket, b2Client, deleteReportObject } from "@/lib/b2";
import { getSession } from "@/lib/session";
import { inferReportCategory } from "@/lib/report-access";
import { serializeReport, type StoredReport } from "@/lib/reports";

const allowedTypes = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const maxFileSize = 10 * 1024 * 1024;

export async function GET() {
  const user = await getSession();
  if (!user || user.role !== "patient") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const reports = await db
      .collection("reportDocuments")
      .find({ userId: user.id })
      .sort({ uploadedAt: -1 })
      .toArray();

    return NextResponse.json({
      reports: reports.map((report) => serializeReport(report as StoredReport)),
    });
  } catch (error) {
    console.error("Report list failed", error);
    return NextResponse.json(
      { message: "Unable to load your reports." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const user = await getSession();
  if (!user || user.role !== "patient") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  let uploadedObjectKey: string | null = null;
  let insertedReportId: import("mongodb").ObjectId | null = null;

  try {
    const form = await request.formData();
    const file = form.get("file");
    const provider = String(form.get("provider") || "").trim();
    const reportDate = String(form.get("reportDate") || "");
    const category = String(form.get("category") || "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { message: "Choose a report file to upload." },
        { status: 400 },
      );
    }
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { message: "Upload a PDF, image, DOC, or DOCX report." },
        { status: 400 },
      );
    }
    if (file.size > maxFileSize) {
      return NextResponse.json(
        { message: "Reports must be 10 MB or smaller." },
        { status: 400 },
      );
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectKey = `patients/${user.id}/reports/${randomUUID()}-${safeName}`;

    await b2Client.send(
      new PutObjectCommand({
        Bucket: b2Bucket(),
        Key: objectKey,
        Body: Buffer.from(await file.arrayBuffer()),
        ContentType: file.type,
        Metadata: { patientid: user.id },
      }),
    );
    uploadedObjectKey = objectKey;

    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const uploadedAt = new Date();
    const resolvedCategory = inferReportCategory(file.type, category);

    const result = await db.collection("reportDocuments").insertOne({
      userId: user.id,
      fileName: file.name,
      objectKey,
      contentType: file.type,
      size: file.size,
      provider,
      reportDate,
      category: resolvedCategory,
      ocrStatus: "pending",
      extractionStatus: "pending",
      extractedText: "",
      extractedEntities: {},
      processingError: null,
      uploadedAt,
    });
    insertedReportId = result.insertedId;

    await db.collection("timelineEvents").insertOne({
      userId: user.id,
      kind: "report",
      title: file.name,
      date: reportDate || uploadedAt.toISOString().slice(0, 10),
      provider,
      notes: "Secure report uploaded",
      reportId: result.insertedId.toString(),
      createdAt: uploadedAt,
    });

    return NextResponse.json({ id: result.insertedId.toString() }, { status: 201 });
  } catch (error) {
    console.error("Report upload failed", error);
    // Best-effort compensation prevents a database failure from leaving an
    // unreachable object in the private bucket.
    if (uploadedObjectKey) {
      try {
        await deleteReportObject(uploadedObjectKey);
      } catch (cleanupError) {
        console.error("Failed to clean up orphaned B2 report object", cleanupError);
      }
    }
    if (insertedReportId) {
      try {
        const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
        await db.collection("reportDocuments").deleteOne({ _id: insertedReportId });
      } catch (cleanupError) {
        console.error("Failed to clean up incomplete report metadata", cleanupError);
      }
    }
    return NextResponse.json(
      {
        message:
          "Unable to upload the report. Check your private B2 configuration and try again.",
      },
      { status: 500 },
    );
  }
}
