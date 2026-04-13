import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { generateQuestions } from "@/lib/claude";
import { v4 as uuid } from "uuid";

export async function POST(req: NextRequest) {
  const { witness_id } = await req.json();
  if (!witness_id) {
    return NextResponse.json({ error: "witness_id required" }, { status: 400 });
  }

  const db = getDb();

  const witness = db.prepare("SELECT * FROM witnesses WHERE id = ?").get(witness_id) as {
    id: string;
    matter_id: string;
    name: string;
    side: string;
    affidavit_doc_id: string;
  } | undefined;

  if (!witness) {
    return NextResponse.json({ error: "Witness not found" }, { status: 404 });
  }

  // Get the witness's affidavit text
  let affidavitText = "";
  if (witness.affidavit_doc_id) {
    const doc = db
      .prepare("SELECT extracted_text FROM documents WHERE id = ?")
      .get(witness.affidavit_doc_id) as { extracted_text: string } | undefined;
    affidavitText = doc?.extracted_text || "";
  }

  if (!affidavitText) {
    // Try to find any witness affidavit document
    const doc = db
      .prepare(
        "SELECT extracted_text FROM documents WHERE matter_id = ? AND doc_type = 'witness_affidavit' LIMIT 1"
      )
      .get(witness.matter_id) as { extracted_text: string } | undefined;
    affidavitText = doc?.extracted_text || "";
  }

  // Get case context
  const matter = db.prepare("SELECT * FROM matters WHERE id = ?").get(witness.matter_id) as {
    case_summary: string;
  } | undefined;

  const caseContext = matter?.case_summary || "";

  try {
    const questions = await generateQuestions(
      affidavitText,
      caseContext,
      witness.side
    );

    // Store questions in DB
    const insertStmt = db.prepare(
      `INSERT INTO questions (id, witness_id, matter_id, paragraph_ref, question_text, predicted_answer, follow_ups_json, danger_flag, danger_reason, category, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Clear existing questions for this witness
    db.prepare("DELETE FROM questions WHERE witness_id = ?").run(witness_id);

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      insertStmt.run(
        uuid(),
        witness_id,
        witness.matter_id,
        q.paragraph_ref,
        q.question_text,
        q.predicted_answer,
        JSON.stringify(q.follow_ups),
        q.danger_flag ? 1 : 0,
        q.danger_reason,
        q.category,
        i
      );
    }

    return NextResponse.json({ success: true, count: questions.length, questions });
  } catch (err) {
    console.error("Question generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate questions" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const witnessId = req.nextUrl.searchParams.get("witness_id");
  if (!witnessId) {
    return NextResponse.json({ error: "witness_id required" }, { status: 400 });
  }

  const db = getDb();
  const questions = db
    .prepare(
      "SELECT * FROM questions WHERE witness_id = ? ORDER BY sort_order"
    )
    .all(witnessId);

  return NextResponse.json(questions);
}
