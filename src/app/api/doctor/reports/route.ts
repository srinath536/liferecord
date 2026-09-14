import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";
import { serializeReport, type StoredReport } from "@/lib/reports";

export async function GET() {
  const doctor = await getSession();
  if (!doctor || doctor.role !== "doctor") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const granted = await db
      .collection("accessRequests")
      .find({ doctorId: doctor.id, status: "approved" })
      .toArray();
    const names = new Map(
      granted.map((request) => [request.patientId, request.patientName]),
    );
    const patientIds = [...names.keys()];

    const reports = patientIds.length
      ? await db
          .collection("reportDocuments")
          .find({ userId: { $in: patientIds } })
          .sort({ uploadedAt: -1 })
          .toArray()
      : [];

    return NextResponse.json({
      reports: reports.map((report) => ({
        ...serializeReport(report as StoredReport),
        patientName: names.get(report.userId),
        title: report.fileName,
        date:
          report.reportDate ||
          report.uploadedAt.toISOString().slice(0, 10),
      })),
    });
  } catch (error) {
    console.error("Doctor report list failed", error);
    return NextResponse.json(
      { message: "Unable to load patient reports." },
      { status: 500 },
    );
  }
}
