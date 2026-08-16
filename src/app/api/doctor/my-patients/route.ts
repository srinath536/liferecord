import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";

export async function GET() {
  const doctor = await getSession();
  if (!doctor || doctor.role !== "doctor") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  const requests = await db.collection("accessRequests").find({ doctorId: doctor.id, status: "approved" }).toArray();
  return NextResponse.json({ patients: requests.map((request) => ({ id: request.patientId, name: request.patientName, healthId: request.healthId })) });
}
