import fs from "node:fs";
import path from "node:path";

// Tiny JSON-file store: good enough for local/demo use, zero dependencies.
// Lives in apps/tcgrader/data/ (gitignored).

export interface DbUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string; // scrypt: salthex:keyhex
  role: "user" | "admin";
  plan: "explorer" | "collector" | "pro-seller" | "dealer";
  credits: number;
  createdAt: string;
}

export interface DbSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface DbGrade {
  id: string;
  userId: string | null;
  username: string;
  game: string;
  cardName: string;
  overallGrade: number;
  gradeLabel: string;
  subGrades: { centering: number; corners: number; edges: number; surface: number };
  marketValueGBP: number | null;
  mode: "ai" | "demo";
  createdAt: string;
}

interface DbShape {
  users: DbUser[];
  sessions: DbSession[];
  grades: DbGrade[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

function load(): DbShape {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as DbShape;
  } catch {
    return { users: [], sessions: [], grades: [] };
  }
}

function save(db: DbShape): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
  fs.renameSync(tmp, DB_FILE);
}

export function withDb<T>(fn: (db: DbShape) => T): T {
  const db = load();
  const result = fn(db);
  save(db);
  return result;
}

export function readDb(): DbShape {
  return load();
}
