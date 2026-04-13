import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function GET() {
  const db = getDb();
  const matters = db.prepare("SELECT * FROM matters ORDER BY created_at DESC").all();
  return NextResponse.json(matters);
}

export async function POST(req: NextRequest) {
  const { name, description } = await req.json();
  const db = getDb();
  const id = uuid();

  db.prepare(
    "INSERT INTO matters (id, name, description) VALUES (?, ?, ?)"
  ).run(id, name, description || "");

  return NextResponse.json({ id, name, description });
}
