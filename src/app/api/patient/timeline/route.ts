import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import clientPromise from "@/lib/mongodb";

const kinds = ["hospital_visit", "vaccination", "report", "medication", "allergy"];
export async function POST(request: Request) {
  const user = await getSession();
  if (!user || user.role !== "patient") return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    const { kind, title, date, provider, notes } = await request.json();
    if (!kinds.includes(kind) || typeof title !== "string" || !title.trim() || typeof date !== "string" || !date) return NextResponse.json({ message: "Event type, title, and date are required." }, { status: 400 });
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    await db.collection("timelineEvents").insertOne({ userId: user.id, kind, title: title.trim(), date, provider: typeof provider === "string" ? provider.trim() : "", notes: typeof notes === "string" ? notes.trim() : "", createdAt: new Date() });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch { return NextResponse.json({ message: "Unable to add timeline event." }, { status: 500 }); }
}
