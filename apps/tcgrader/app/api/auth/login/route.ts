import { NextResponse } from "next/server";
import { readDb } from "@/lib/server/db";
import {
  publicUser,
  sessionCookieOptions,
  startSession,
  verifyPassword,
} from "@/lib/server/auth";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }
  const user = readDb().users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return NextResponse.json({ error: "Incorrect email or password." }, { status: 401 });
  }
  const token = startSession(user.id);
  const response = NextResponse.json({ user: publicUser(user) });
  const opts = await sessionCookieOptions();
  response.cookies.set(opts.name, token, opts);
  return response;
}
