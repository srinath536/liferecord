import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";
import {
  authorizeReportForUser,
  deleteReportRecord,
  findReportById,
  parseReportObjectId,
  serializeReport,
} from "@/lib/reports";
import { canPatientDeleteReport } from "@/lib/report-access";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  const { id } = await params;

  if (!parseReportObjectId(id)) {
    return NextResponse.json({ message: "Invalid report id." }, { status: 400 });
  }

  try {
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const report = await findReportById(db, id);
    if (!report) {
      return NextResponse.json({ message: "Report not found." }, { status: 404 });
    }

    const auth = await authorizeReportForUser(user, report, db);
    if (!auth.ok) return auth.response;

    return NextResponse.json({ report: serializeReport(report) });
  } catch (error) {
    console.error("Report metadata fetch failed", error);
    return NextResponse.json(
      { message: "Unable to load report details." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  if (!user || user.role !== "patient") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!parseReportObjectId(id)) {
    return NextResponse.json({ message: "Invalid report id." }, { status: 400 });
  }

  try {
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const report = await findReportById(db, id);
    if (!report) {
      return NextResponse.json({ message: "Report not found." }, { status: 404 });
    }

    if (!canPatientDeleteReport(user.id, report.userId)) {
      return NextResponse.json(
        { message: "You can only delete your own reports." },
        { status: 403 },
      );
    }

    const deleted = await deleteReportRecord(db, report);
    if (!deleted.ok) return deleted.response;

    return NextResponse.json({ message: "Report deleted successfully." });
  } catch (error) {
    console.error("Report delete failed", error);
    return NextResponse.json(
      { message: "Unable to delete this report." },
      { status: 500 },
    );
  }
}
