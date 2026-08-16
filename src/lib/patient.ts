import { ObjectId } from "mongodb";
import clientPromise from "@/lib/mongodb";
import type { PatientProfile, ReportDocument, TimelineEvent } from "@/types/auth";
import { generateHealthId } from "@/lib/health-id";

async function ensureHealthId(userId: string, healthId?: string) {
  if (healthId) return healthId;
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  await db.collection("users").createIndex({ healthId: 1 }, { unique: true, sparse: true });
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateHealthId();
    try {
      const result = await db.collection("users").updateOne(
        { _id: new ObjectId(userId), healthId: { $exists: false } },
        { $set: { healthId: candidate, updatedAt: new Date() } },
      );
      if (result.modifiedCount) return candidate;
      const existing = await db.collection("users").findOne({ _id: new ObjectId(userId) }, { projection: { healthId: 1 } });
      if (existing?.healthId) return existing.healthId;
    } catch (error: unknown) {
      if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
    }
  }
  throw new Error("Unable to assign a unique Health ID.");
}

export async function getPatientProfile(userId: string): Promise<PatientProfile> {
  const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
  const [user, profile, events, reports] = await Promise.all([
    db.collection("users").findOne({ _id: new ObjectId(userId) }, { projection: { healthId: 1, profileComplete: 1 } }),
    db.collection("patientProfiles").findOne({ userId }),
    db.collection("timelineEvents").find({ userId }).sort({ date: -1, createdAt: -1 }).toArray(),
    db.collection("reportDocuments").find({ userId }).sort({ uploadedAt: -1 }).toArray(),
  ]);
  return {
    healthId: await ensureHealthId(userId, user?.healthId),
    profileComplete: Boolean(user?.profileComplete),
    dateOfBirth: profile?.dateOfBirth,
    gender: profile?.gender,
    bloodGroup: profile?.bloodGroup,
    address: profile?.address,
    emergencyName: profile?.emergencyName,
    emergencyPhone: profile?.emergencyPhone,
    medicalConditions: profile?.medicalConditions || [],
    allergies: profile?.allergies || [],
    currentMedications: profile?.currentMedications || [],
    timeline: events.map((event): TimelineEvent => ({ id: event._id.toString(), kind: event.kind, title: event.title, date: event.date, provider: event.provider, notes: event.notes })),
    reports: reports.map((report): ReportDocument => ({ id: report._id.toString(), fileName: report.fileName, contentType: report.contentType, size: report.size, uploadedAt: report.uploadedAt.toISOString(), provider: report.provider, reportDate: report.reportDate })),
  };
}
