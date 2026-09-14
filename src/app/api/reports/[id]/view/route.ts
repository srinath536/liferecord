import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";
import { isViewableInline } from "@/lib/report-access";
import {
  authorizeReportForUser,
  createPresignedAccess,
  findReportById,
  parseReportObjectId,
} from "@/lib/reports";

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

    if (!isViewableInline(report.contentType)) {
      return NextResponse.json(
        {
          message:
            "This file type cannot be previewed inline. Download the report instead.",
        },
        { status: 415 },
      );
    }

    const access = await createPresignedAccess(report, "inline");
    if (!access.ok) return access.response;

    return NextResponse.redirect(access.url);
  } catch (error) {
    console.error("Secure report view failed", error);
    return NextResponse.json(
      { message: "Unable to open this report securely." },
      { status: 500 },
    );
  }
}
