import { PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import clientPromise from "@/lib/mongodb";
import { b2Bucket, b2Client } from "@/lib/b2";
import { getSession } from "@/lib/session";

const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
const maxFileSize = 10 * 1024 * 1024;

export async function POST(request: Request) {
  const user = await getSession();
  if (!user || user.role !== "patient") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    const form = await request.formData(); const file = form.get("file"); const provider = String(form.get("provider") || "").trim(); const reportDate = String(form.get("reportDate") || "");
    if (!(file instanceof File)) return NextResponse.json({ message: "Choose a report file to upload." }, { status: 400 });
    if (!allowedTypes.includes(file.type)) return NextResponse.json({ message: "Upload a PDF, image, DOC, or DOCX report." }, { status: 400 });
    if (file.size > maxFileSize) return NextResponse.json({ message: "Reports must be 10 MB or smaller." }, { status: 400 });
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_"); const objectKey = `patients/${user.id}/reports/${randomUUID()}-${safeName}`;
    await b2Client.send(new PutObjectCommand({ Bucket: b2Bucket(), Key: objectKey, Body: Buffer.from(await file.arrayBuffer()), ContentType: file.type, Metadata: { patientid: user.id } }));
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord"); const uploadedAt = new Date();
    const result = await db.collection("reportDocuments").insertOne({ userId: user.id, fileName: file.name, objectKey, contentType: file.type, size: file.size, provider, reportDate, uploadedAt });
    await db.collection("timelineEvents").insertOne({ userId: user.id, kind: "report", title: file.name, date: reportDate || uploadedAt.toISOString().slice(0, 10), provider, notes: "Secure report uploaded", reportId: result.insertedId.toString(), createdAt: uploadedAt });
    return NextResponse.json({ id: result.insertedId.toString() }, { status: 201 });
  } catch (error) { console.error("Report upload failed", error); return NextResponse.json({ message: "Unable to upload the report. Check your private B2 configuration and try again." }, { status: 500 }); }
}
