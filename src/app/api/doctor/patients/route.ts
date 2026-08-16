import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const doctor = await getSession();
  if (!doctor || doctor.role !== "doctor") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const rawQuery = new URL(request.url).searchParams.get("query")?.trim();
  const query = rawQuery?.replace(/^LIFERECORD:/i, "");
  if (!query || query.length < 2) return NextResponse.json({ patients: [] });
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  const expression = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const patients = await db.collection("users").find({ role: "patient", $or: [{ healthId: expression }, { firstName: expression }, { lastName: expression }] }, { projection: { firstName: 1, lastName: 1, healthId: 1 } }).limit(10).toArray();
  return NextResponse.json({ patients: patients.map((patient) => ({ id: patient._id.toString(), name: `${patient.firstName} ${patient.lastName}`, healthId: patient.healthId })) });
}
