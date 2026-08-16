import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";

export async function GET() {
  const patient = await getSession();
  if (!patient || patient.role !== "patient") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  const requests = await db.collection("accessRequests").find({ patientId: patient.id }).sort({ createdAt: -1 }).toArray();
  return NextResponse.json({ requests: requests.map((request) => ({ id: request._id.toString(), doctorName: request.doctorName, healthId: request.healthId, status: request.status })) });
}

export async function PATCH(request: Request) {
  const patient = await getSession();
  if (!patient || patient.role !== "patient") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const { requestId, action } = await request.json();
  if (typeof requestId !== "string" || !["approved", "declined"].includes(action)) return NextResponse.json({ message: "Invalid request update." }, { status: 400 });
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  const result = await db.collection("accessRequests").updateOne({ _id: new ObjectId(requestId), patientId: patient.id, status: "pending" }, { $set: { status: action, respondedAt: new Date() } });
  if (!result.modifiedCount) return NextResponse.json({ message: "This request is no longer available." }, { status: 404 });
  return NextResponse.json({ success: true });
}
