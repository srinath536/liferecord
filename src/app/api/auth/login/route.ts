import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import clientPromise from "@/lib/mongodb";
import { createSession, sessionCookieName } from "@/lib/session";
import type { UserRole } from "@/types/auth";

export async function POST(request: Request) {
  try {
    const { email, password, rememberMe = false } = await request.json();
    if (typeof email !== "string" || typeof password !== "string") return NextResponse.json({ message: "Email and password are required." }, { status: 400 });
    const db = (await clientPromise).db(process.env.MONGODB_DB || "liferecord");
    const record = await db.collection("users").findOne({ email: email.trim().toLowerCase() });
    if (!record || !(await bcrypt.compare(password, record.passwordHash))) return NextResponse.json({ message: "Incorrect email or password." }, { status: 401 });
    const user = { id: record._id.toString(), firstName: record.firstName, lastName: record.lastName, email: record.email, role: record.role as UserRole };
    const { token, maxAge } = await createSession(user, Boolean(rememberMe));
    const response = NextResponse.json({ user });
    response.cookies.set(sessionCookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge });
    return response;
  } catch (error) {
    console.error("Login error", error);
    return NextResponse.json({ message: "We could not sign you in. Check your database configuration and try again." }, { status: 500 });
  }
}
