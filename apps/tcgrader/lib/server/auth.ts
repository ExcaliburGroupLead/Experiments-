import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { readDb, withDb, type DbUser } from "./db";

const SESSION_COOKIE = "tcg_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "parth.k.bhateja@gmail.com")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${key}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(key, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function createUser(
  username: string,
  email: string,
  password: string
): { user: DbUser } | { error: string } {
  const cleanUsername = username.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (cleanUsername.length < 3) return { error: "Username must be at least 3 characters." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  return withDb((db) => {
    if (db.users.some((u) => u.email === cleanEmail)) return { error: "An account with that email already exists." };
    if (db.users.some((u) => u.username.toLowerCase() === cleanUsername.toLowerCase()))
      return { error: "That username is taken." };
    const isAdmin = adminEmails().includes(cleanEmail);
    const user: DbUser = {
      id: `usr_${randomBytes(8).toString("hex")}`,
      username: cleanUsername,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      role: isAdmin ? "admin" : "user",
      plan: isAdmin ? "dealer" : "collector",
      credits: isAdmin ? 999999 : 25,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    return { user };
  });
}

export function startSession(userId: string): string {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  withDb((db) => {
    db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    db.sessions.push({
      token,
      userId,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    });
  });
  return token;
}

export function endSession(token: string): void {
  withDb((db) => {
    db.sessions = db.sessions.filter((s) => s.token !== token);
  });
}

export async function sessionCookieOptions() {
  return {
    name: SESSION_COOKIE,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}

export async function currentUser(): Promise<DbUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = readDb();
  const session = db.sessions.find(
    (s) => s.token === token && new Date(s.expiresAt).getTime() > Date.now()
  );
  if (!session) return null;
  return db.users.find((u) => u.id === session.userId) ?? null;
}

export async function currentSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;

export function publicUser(user: DbUser) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    plan: user.plan,
    credits: user.credits,
  };
}
