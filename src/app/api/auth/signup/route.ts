import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import clientPromise from "@/lib/mongodb";
import { createSession, sessionCookieName } from "@/lib/session";
import type { UserRole } from "@/types/auth";
import { generateHealthId } from "@/lib/health-id";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      firstName,
      lastName,
      email,
      phone,
      password,
      role,
    } = body;

    // -----------------------------
    // Basic validation
    // -----------------------------

    if (
      ![firstName, lastName, email, phone, password].every(
        (value) =>
          typeof value === "string" &&
          value.trim()
      )
    ) {
      return NextResponse.json(
        {
          message:
            "Please complete all required fields.",
        },
        { status: 400 }
      );
    }

    if (
      role !== "patient" &&
      role !== "doctor"
    ) {
      return NextResponse.json(
        {
          message:
            "Choose a valid account type.",
        },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        {
          message:
            "Password must be at least 8 characters.",
        },
        { status: 400 }
      );
    }

    // -----------------------------
    // MongoDB
    // -----------------------------

    const normalizedEmail =
      email.trim().toLowerCase();

    const db = (
      await clientPromise
    ).db(
      process.env.MONGODB_DB ||
        "liferecord"
    );

    const users =
      db.collection("users");

    // -----------------------------
    // Check existing email
    // -----------------------------

    const existing =
      await users.findOne({
        email: normalizedEmail,
      });

    if (existing) {
      return NextResponse.json(
        {
          message:
            "An account with this email already exists.",
        },
        { status: 409 }
      );
    }

    // -----------------------------
    // Ensure indexes
    // -----------------------------

    await users.createIndex(
      { email: 1 },
      { unique: true }
    );

    await users.createIndex(
      { healthId: 1 },
      {
        unique: true,
        sparse: true,
      }
    );

    // -----------------------------
    // Hash password
    // -----------------------------

    const passwordHash =
      await bcrypt.hash(
        password,
        12
      );

    // -----------------------------
    // Create user
    // -----------------------------

    let result;

    if (role === "patient") {
      // Patients get a Health ID.
      // Doctors do NOT.

      let created = false;

      for (
        let attempt = 0;
        attempt < 5;
        attempt++
      ) {
        const healthId =
          generateHealthId();

        try {
          result =
            await users.insertOne({
              firstName:
                firstName.trim(),

              lastName:
                lastName.trim(),

              email:
                normalizedEmail,

              phone:
                phone.trim(),

              role: "patient",

              passwordHash,

              healthId,

              profileComplete:
                false,

              createdAt:
                new Date(),

              updatedAt:
                new Date(),
            });

          created = true;
          break;
        } catch (error: any) {
          // Retry ONLY for duplicate Health ID.
          if (
            error?.code === 11000 &&
            error?.keyPattern
              ?.healthId
          ) {
            continue;
          }

          throw error;
        }
      }

      if (!created || !result) {
        return NextResponse.json(
          {
            message:
              "We could not generate a unique Health ID. Please try again.",
          },
          { status: 500 }
        );
      }
    } else {
      // -----------------------------
      // Doctor
      // -----------------------------

      result =
        await users.insertOne({
          firstName:
            firstName.trim(),

          lastName:
            lastName.trim(),

          email:
            normalizedEmail,

          phone:
            phone.trim(),

          role: "doctor",

          passwordHash,

          profileComplete:
            true,

          createdAt:
            new Date(),

          updatedAt:
            new Date(),
        });
    }

    // -----------------------------
    // Create session
    // -----------------------------

    const user = {
      id: result.insertedId.toString(),

      firstName:
        firstName.trim(),

      lastName:
        lastName.trim(),

      email:
        normalizedEmail,

      role:
        role as UserRole,
    };

    const {
      token,
      maxAge,
    } =
      await createSession(
        user
      );

    // -----------------------------
    // Response
    // -----------------------------

    const response =
      NextResponse.json(
        { user },
        { status: 201 }
      );

    response.cookies.set(
      sessionCookieName,
      token,
      {
        httpOnly: true,

        secure:
          process.env.NODE_ENV ===
          "production",

        sameSite: "lax",

        path: "/",

        maxAge,
      }
    );

    return response;

  } catch (error: any) {

    console.error(
      "Sign-up error:",
      error
    );

    // Give useful duplicate-key
    // information during development.

    if (
      error?.code === 11000
    ) {
      console.error(
        "MongoDB duplicate key:",
        error?.keyPattern,
        error?.keyValue
      );

      if (
        error?.keyPattern?.email
      ) {
        return NextResponse.json(
          {
            message:
              "An account with this email already exists.",
          },
          { status: 409 }
        );
      }

      if (
        error?.keyPattern?.healthId
      ) {
        return NextResponse.json(
          {
            message:
              "Health ID already exists. Please try again.",
          },
          { status: 409 }
        );
      }
    }

    return NextResponse.json(
      {
        message:
          "We could not create your account. Check your database configuration and try again.",
      },
      { status: 500 }
    );
  }
}