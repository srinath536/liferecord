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
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") === "download" ? "download" : "view";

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

    if (mode === "view" && !isViewableInline(report.contentType)) {
      return NextResponse.json(
        {
          message:
            "This file type cannot be previewed inline. Use download instead.",
        },
        { status: 415 },
      );
    }

    const disposition = mode === "download" ? "attachment" : "inline";
    const access = await createPresignedAccess(report, disposition);
    if (!access.ok) return access.response;

    return NextResponse.json({
      url: access.url,
      expiresAt: access.expiresAt,
      mode,
      contentType: report.contentType,
    });
  } catch (error) {
    console.error("Secure report access failed", error);
    return NextResponse.json(
      { message: "Unable to prepare secure report access." },
      { status: 500 },
    );
  }
}
