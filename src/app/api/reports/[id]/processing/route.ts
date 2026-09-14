import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";
import { authorizeReportForUser, findReportById, parseReportObjectId } from "@/lib/reports";
import { processPrivateReport } from "@/lib/report-processing";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  const { id } = await params;
  if (!parseReportObjectId(id)) return NextResponse.json({ message: "Invalid report id." }, { status: 400 });
  try {
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const report = await findReportById(db, id);
    if (!report) return NextResponse.json({ message: "Report not found." }, { status: 404 });
    const auth = await authorizeReportForUser(user, report, db);
    if (!auth.ok) return auth.response;
    return NextResponse.json({ ocrStatus: report.ocrStatus || "pending", extractionStatus: report.extractionStatus || "pending", extractedText: report.extractedText || "", extractedEntities: report.extractedEntities || {}, processedAt: report.processedAt || null, modelVersion: report.modelVersion || null, processingError: report.processingError || null });
  } catch (error) { console.error("Report processing status failed", error); return NextResponse.json({ message: "Unable to load processing status." }, { status: 500 }); }
}

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user || user.role !== "patient") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!parseReportObjectId(id)) return NextResponse.json({ message: "Invalid report id." }, { status: 400 });
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  const report = await findReportById(db, id);
  if (!report) return NextResponse.json({ message: "Report not found." }, { status: 404 });
  if (report.userId !== user.id) return NextResponse.json({ message: "You can only process your own reports." }, { status: 403 });
  try {
    await db.collection("reportDocuments").updateOne({ _id: report._id, userId: user.id }, { $set: { ocrStatus: "processing", extractionStatus: "processing", processingError: null, processingStartedAt: new Date() } });
    const result = await processPrivateReport(report);
    const status = result.extractionStatus === "completed" ? "completed" : "failed";
    await db.collection("reportDocuments").updateOne({ _id: report._id, userId: user.id }, { $set: { ocrStatus: result.ocrStatus, extractionStatus: result.extractionStatus, extractedText: result.extractedText || "", extractedEntities: result.extractedEntities || {}, processedAt: new Date(result.processedAt), modelVersion: result.modelVersion || null, processingError: result.processingError || null } });
    return NextResponse.json({ status, ocrStatus: result.ocrStatus, extractionStatus: result.extractionStatus });
  } catch (error) {
    console.error("Report processing failed", error);
    await db.collection("reportDocuments").updateOne({ _id: report._id, userId: user.id }, { $set: { ocrStatus: "failed", extractionStatus: "failed", processingError: error instanceof Error ? error.message : "Processing failed.", processedAt: new Date() } });
    return NextResponse.json({ message: "Unable to process this report." }, { status: 502 });
  }
}
