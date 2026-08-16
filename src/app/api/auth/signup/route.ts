import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import clientPromise from "@/lib/mongodb";
import { createSession, sessionCookieName } from "@/lib/session";
import type { UserRole } from "@/types/auth";
import { generateHealthId } from "@/lib/health-id";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { firstName, lastName, email, phone, password, role } = body;
    if (![firstName, lastName, email, phone, password].every((value) => typeof value === "string" && value.trim())) {
      return NextResponse.json({ message: "Please complete all required fields." }, { status: 400 });
    }
    if (role !== "patient" && role !== "doctor") {
      return NextResponse.json({ message: "Choose a valid account type." }, { status: 400 });
    }
    if (password.length < 8) return NextResponse.json({ message: "Password must be at least 8 characters." }, { status: 400 });

    const normalizedEmail = email.trim().toLowerCase();
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const existing = await db.collection("users").findOne({ email: normalizedEmail });
    if (existing) return NextResponse.json({ message: "An account with this email already exists." }, { status: 409 });

    await db.collection("users").createIndex({ email: 1 }, { unique: true });
    await db.collection("users").createIndex({ healthId: 1 }, { unique: true, sparse: true });
    const passwordHash = await bcrypt.hash(password, 12);
    let result;
    let healthId: string | undefined;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        healthId = role === "patient" ? generateHealthId() : undefined;
        result = await db.collection("users").insertOne({
          firstName: firstName.trim(), lastName: lastName.trim(), email: normalizedEmail, phone: phone.trim(),
          role: role as UserRole, passwordHash, healthId, profileComplete: role !== "patient", createdAt: new Date(), updatedAt: new Date(),
        });
        break;
      } catch (insertError: unknown) {
        if (!(insertError && typeof insertError === "object" && "code" in insertError && insertError.code === 11000)) throw insertError;
        if (attempt === 4) return NextResponse.json({ message: "We could not issue a unique Health ID. Please try again." }, { status: 500 });
      }
    }
    if (!result) throw new Error("User creation failed.");
    const user = { id: result.insertedId.toString(), firstName: firstName.trim(), lastName: lastName.trim(), email: normalizedEmail, role: role as UserRole };
    const { token, maxAge } = await createSession(user);
    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set(sessionCookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge });
    return response;
  } catch (error) {
    console.error("Sign-up error", error);
    return NextResponse.json({ message: "We could not create your account. Check your database configuration and try again." }, { status: 500 });
  }
}
