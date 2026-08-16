import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { AuthUser, UserRole } from "@/types/auth";

const SESSION_COOKIE = "liferecord_session";
const secret = new TextEncoder().encode(process.env.JWT_SECRET ?? "");

function assertSecret() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 characters.");
  }
}

export async function createSession(user: AuthUser, rememberMe = false) {
  assertSecret();
  const expiresIn = rememberMe ? "30d" : "1d";
  const token = await new SignJWT({
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(secret);

  return { token, maxAge: rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 };
}

export async function getSession(): Promise<AuthUser | null> {
  try {
    assertSecret();
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret);
    if (
      !payload.sub ||
      typeof payload.firstName !== "string" ||
      typeof payload.lastName !== "string" ||
      typeof payload.email !== "string" ||
      (payload.role !== "patient" && payload.role !== "doctor")
    ) return null;
    return { id: payload.sub, firstName: payload.firstName, lastName: payload.lastName, email: payload.email, role: payload.role as UserRole };
  } catch {
    return null;
  }
}

export const sessionCookieName = SESSION_COOKIE;
