import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { extractCaseStructure } from "@/lib/claude";

export async function POST(req: NextRequest) {
  const { matter_id } = await req.json();
  if (!matter_id) {
    return NextResponse.json({ error: "matter_id required" }, { status: 400 });
  }

  const db = getDb();

  // Get all documents for this matter
  const documents = db
    .prepare("SELECT * FROM documents WHERE matter_id = ? AND processed = 1")
    .all(matter_id) as { extracted_text: string; filename: string; doc_type: string }[];

  if (documents.length === 0) {
    return NextResponse.json(
      { error: "No processed documents found" },
      { status: 400 }
    );
  }

  // Combine document texts with labels
  const combinedText = documents
    .map(
      (d) =>
        `=== DOCUMENT: ${d.filename} (Type: ${d.doc_type}) ===\n${d.extracted_text?.slice(0, 30000) || ""}`
    )
    .join("\n\n");

  try {
    const caseStructure = await extractCaseStructure(combinedText);

    // Update matter with extracted info
    db.prepare(
      `UPDATE matters SET
        case_summary = ?,
        parties_json = ?,
        claims_json = ?,
        key_dates_json = ?,
        updated_at = datetime('now')
      WHERE id = ?`
    ).run(
      caseStructure.summary,
      JSON.stringify(caseStructure.parties),
      JSON.stringify(caseStructure.claims),
      JSON.stringify(caseStructure.key_dates),
      matter_id
    );

    // Create witness entries from extracted structure
    for (const w of caseStructure.witnesses) {
      const existing = db
        .prepare(
          "SELECT id FROM witnesses WHERE matter_id = ? AND (name = ? OR witness_code = ?)"
        )
        .get(matter_id, w.name, w.witness_code);

      if (!existing) {
        const { v4: uuid } = await import("uuid");
        db.prepare(
          `INSERT INTO witnesses (id, matter_id, name, designation, side, witness_code, profile_summary)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(
          uuid(),
          matter_id,
          w.name,
          w.designation,
          w.side,
          w.witness_code,
          w.key_topics?.join(", ") || ""
        );
      }
    }

    return NextResponse.json({
      success: true,
      case_structure: caseStructure,
    });
  } catch (err) {
    console.error("Case processing error:", err);
    return NextResponse.json(
      { error: "Failed to process case" },
      { status: 500 }
    );
  }
}
