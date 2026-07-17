import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { readDb } from "@/lib/server/db";

export async function GET() {
  const user = await currentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const db = readDb();
  return NextResponse.json({
    users: db.users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      plan: u.plan,
      credits: u.credits,
      createdAt: u.createdAt,
    })),
    grades: db.grades.slice(0, 50),
    totals: {
      users: db.users.length,
      grades: db.grades.length,
      aiGrades: db.grades.filter((g) => g.mode === "ai").length,
      activeSessions: db.sessions.filter(
        (s) => new Date(s.expiresAt).getTime() > Date.now()
      ).length,
    },
    aiConfigured: Boolean(
      process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN
    ),
  });
}
