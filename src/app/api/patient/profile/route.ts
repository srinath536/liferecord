import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/session";
import clientPromise from "@/lib/mongodb";
import { normalizeVitals } from "@/lib/vitals";

export async function PUT(request: Request) {
  const user = await getSession();
  if (!user || user.role !== "patient") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await request.json();
    const required = [
      "dateOfBirth",
      "gender",
      "bloodGroup",
      "emergencyName",
      "emergencyPhone",
    ];
    if (
      required.some(
        (key) => typeof body[key] !== "string" || !body[key].trim(),
      )
    ) {
      return NextResponse.json(
        { message: "Please complete the required medical and emergency details." },
        { status: 400 },
      );
    }
    const toList = (value: unknown) =>
      typeof value === "string"
        ? value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        : [];
    const vitals = normalizeVitals(body.recentVitals ?? body);
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    await db.collection("patientProfiles").updateOne(
      { userId: user.id },
      {
        $set: {
          userId: user.id,
          dateOfBirth: body.dateOfBirth,
          gender: body.gender,
          bloodGroup: body.bloodGroup,
          address: typeof body.address === "string" ? body.address.trim() : "",
          emergencyName: body.emergencyName.trim(),
          emergencyPhone: body.emergencyPhone.trim(),
          medicalConditions: toList(body.medicalConditions),
          allergies: toList(body.allergies),
          currentMedications: toList(body.currentMedications),
          ...(vitals ? { recentVitals: vitals } : {}),
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
    await db.collection("users").updateOne(
      { _id: new ObjectId(user.id) },
      { $set: { profileComplete: true, updatedAt: new Date() } },
    );
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { message: "Unable to save your profile." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getSession();
  if (!user || user.role !== "patient") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const vitals = normalizeVitals(body.recentVitals ?? body);
    if (!vitals) {
      return NextResponse.json(
        { message: "Add at least one recent vital reading to save." },
        { status: 400 },
      );
    }

    if (!vitals.recordedAt) {
      vitals.recordedAt = new Date().toISOString().slice(0, 10);
    }

    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    await db.collection("patientProfiles").updateOne(
      { userId: user.id },
      {
        $set: {
          recentVitals: vitals,
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );

    return NextResponse.json({ recentVitals: vitals });
  } catch {
    return NextResponse.json(
      { message: "Unable to save your vitals." },
      { status: 500 },
    );
  }
}
