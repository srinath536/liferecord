import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";
import { loadPatientHealthData } from "@/lib/health-data";

export async function GET() {
  const user = await getSession();
  if (!user || user.role !== "patient") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const [generated, stored] = await Promise.all([loadPatientHealthData(db, user.id), db.collection("healthSummaries").findOne({ patientId: user.id })]);
    return NextResponse.json({ summary: stored || { ...generated.summary, generatedAt: null, status: "not_generated" }, timeline: generated.timeline });
  } catch (error) { console.error("Health summary load failed", error); return NextResponse.json({ message: "Unable to load health summary." }, { status: 500 }); }
}

export async function POST() {
  const user = await getSession();
  if (!user || user.role !== "patient") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const { summary } = await loadPatientHealthData(db, user.id);
    const generatedAt = new Date();
    const record = { patientId: user.id, ...summary, generatedAt, sourceRecordIds: summary.sourceRecordIds, sourceReportIds: summary.sourceReportIds, modelVersion: summary.modelVersion };
    await db.collection("healthSummaries").updateOne({ patientId: user.id }, { $set: record }, { upsert: true });
    return NextResponse.json({ summary: record });
  } catch (error) { console.error("Health summary generation failed", error); return NextResponse.json({ message: "Unable to regenerate health summary." }, { status: 500 }); }
}
