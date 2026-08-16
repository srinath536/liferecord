import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";

export async function GET() {
  const doctor = await getSession();
  if (!doctor || doctor.role !== "doctor") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  const granted = await db.collection("accessRequests").find({ doctorId: doctor.id, status: "approved" }).toArray();
  const names = new Map(granted.map((request) => [request.patientId, request.patientName]));
  const reports = granted.length ? await db.collection("reportDocuments").find({ userId: { $in: [...names.keys()] } }).sort({ uploadedAt: -1 }).toArray() : [];
  return NextResponse.json({ reports: reports.map((report) => ({ id: report._id.toString(), patientName: names.get(report.userId), title: report.fileName, date: report.reportDate || report.uploadedAt.toISOString().slice(0, 10), provider: report.provider })) });
}
