import { NextResponse } from "next/server";
import {
  createUser,
  publicUser,
  sessionCookieOptions,
  startSession,
} from "@/lib/server/auth";

export async function POST(request: Request) {
  let body: { username?: string; email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const { username, email, password } = body;
  if (!username || !email || !password) {
    return NextResponse.json(
      { error: "Username, email and password are required." },
      { status: 400 }
    );
  }
  const result = createUser(username, email, password);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  const token = startSession(result.user.id);
  const response = NextResponse.json({ user: publicUser(result.user) });
  const opts = await sessionCookieOptions();
  response.cookies.set(opts.name, token, opts);
  return response;
}
