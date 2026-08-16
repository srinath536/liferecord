import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import clientPromise from "@/lib/mongodb";
import { b2Bucket, b2Client } from "@/lib/b2";
import { getSession } from "@/lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession(); if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await params; const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord"); const report = await db.collection("reportDocuments").findOne({ _id: new ObjectId(id) });
    if (!report) return NextResponse.json({ message: "Report not found." }, { status: 404 });
    const ownsReport = user.role === "patient" && report.userId === user.id;
    const approved = user.role === "doctor" && await db.collection("accessRequests").findOne({ doctorId: user.id, patientId: report.userId, status: "approved" });
    if (!ownsReport && !approved) return NextResponse.json({ message: "You do not have consent to access this report." }, { status: 403 });
    const url = await getSignedUrl(b2Client, new GetObjectCommand({ Bucket: b2Bucket(), Key: report.objectKey, ResponseContentDisposition: `attachment; filename="${report.fileName.replace(/"/g, "")}"` }), { expiresIn: 300 });
    return NextResponse.redirect(url);
  } catch (error) { console.error("Secure report download failed", error); return NextResponse.json({ message: "Unable to prepare a secure report download." }, { status: 500 }); }
}
