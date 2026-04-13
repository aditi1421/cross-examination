import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const matter = db.prepare("SELECT * FROM matters WHERE id = ?").get(id);
  if (!matter) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const documents = db
    .prepare("SELECT * FROM documents WHERE matter_id = ? ORDER BY created_at")
    .all(id);
  const witnesses = db
    .prepare("SELECT * FROM witnesses WHERE matter_id = ? ORDER BY created_at")
    .all(id);

  return NextResponse.json({ ...matter, documents, witnesses });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  db.prepare("DELETE FROM matters WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
