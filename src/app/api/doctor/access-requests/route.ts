import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";

export async function GET() {
  const doctor = await getSession();
  if (!doctor || doctor.role !== "doctor") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  const requests = await db.collection("accessRequests").find({ doctorId: doctor.id }).sort({ createdAt: -1 }).toArray();
  return NextResponse.json({ requests: requests.map((request) => ({ id: request._id.toString(), patientName: request.patientName, healthId: request.healthId, status: request.status, createdAt: request.createdAt })) });
}

export async function POST(request: Request) {
  const doctor = await getSession();
  if (!doctor || doctor.role !== "doctor") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const { healthId } = await request.json();
  if (typeof healthId !== "string" || !healthId.trim()) return NextResponse.json({ message: "Health ID is required." }, { status: 400 });
  const normalizedHealthId = healthId.trim().replace(/^LIFERECORD:/i, "").toUpperCase();
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  const patient = await db.collection("users").findOne({ role: "patient", healthId: normalizedHealthId }, { projection: { firstName: 1, lastName: 1, healthId: 1 } });
  if (!patient) return NextResponse.json({ message: "No patient was found with that Health ID." }, { status: 404 });
  const existing = await db.collection("accessRequests").findOne({ doctorId: doctor.id, patientId: patient._id.toString(), status: "pending" });
  if (existing) return NextResponse.json({ message: "A request is already awaiting this patient's response." }, { status: 409 });
  await db.collection("accessRequests").insertOne({ doctorId: doctor.id, doctorName: `${doctor.firstName} ${doctor.lastName}`, patientId: patient._id.toString(), patientName: `${patient.firstName} ${patient.lastName}`, healthId: patient.healthId, status: "pending", createdAt: new Date() });
  return NextResponse.json({ success: true }, { status: 201 });
}
