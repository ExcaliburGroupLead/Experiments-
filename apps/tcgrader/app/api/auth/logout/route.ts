import { NextResponse } from "next/server";
import {
  currentSessionToken,
  endSession,
  SESSION_COOKIE_NAME,
} from "@/lib/server/auth";

export async function POST() {
  const token = await currentSessionToken();
  if (token) endSession(token);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return response;
}
