import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { getSession } from "@/lib/session";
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

    const access = await createPresignedAccess(report, "attachment");
    if (!access.ok) return access.response;

    return NextResponse.redirect(access.url);
  } catch (error) {
    console.error("Secure report download failed", error);
    return NextResponse.json(
      { message: "Unable to prepare a secure report download." },
      { status: 500 },
    );
  }
}
