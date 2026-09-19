import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";
import { doctorHasApprovedConsent } from "@/lib/reports";
import { loadPatientHealthData } from "@/lib/health-data";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const { id: patientId } = await params;
  if (!ObjectId.isValid(patientId)) return NextResponse.json({ message: "Invalid patient id." }, { status: 400 });
  try {
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const allowed = user.role === "patient" ? user.id === patientId : await doctorHasApprovedConsent(db, user.id, patientId);
    if (!allowed) return NextResponse.json({ message: "You do not have consent to access this patient's health information." }, { status: 403 });
    const data = await loadPatientHealthData(db, patientId);
    const profile = await db.collection("patientProfiles").findOne({ userId: patientId });
    const stored = await db.collection("healthSummaries").findOne({ patientId });
    const query = new URL(request.url).searchParams; const term = query.get("query")?.trim().toLowerCase() || ""; const types = new Set((query.get("types") || "").split(",").filter(Boolean)); const from = query.get("from") || ""; const to = query.get("to") || "";
    const timeline = data.timeline.filter((event) => (!from || event.date >= from) && (!to || event.date <= to) && (!types.size || types.has(event.type)) && (!term || `${event.title} ${event.detail || ""} ${event.type}`.toLowerCase().includes(term)));
    return NextResponse.json({
      summary: stored || { ...data.summary, generatedAt: null, status: "not_generated" },
      timeline,
      recentVitals: profile?.recentVitals || null,
    });
  } catch (error) { console.error("Patient health snapshot failed", error); return NextResponse.json({ message: "Unable to load patient health information." }, { status: 500 }); }
}
