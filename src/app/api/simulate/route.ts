import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { simulateWitness, type SimMessage } from "@/lib/claude";
import { v4 as uuid } from "uuid";

export async function POST(req: NextRequest) {
  const { witness_id, question, simulation_id } = await req.json();

  if (!witness_id || !question) {
    return NextResponse.json(
      { error: "witness_id and question are required" },
      { status: 400 }
    );
  }

  const db = getDb();

  const witness = db.prepare("SELECT * FROM witnesses WHERE id = ?").get(witness_id) as {
    id: string;
    matter_id: string;
    name: string;
    designation: string;
    side: string;
    witness_code: string;
    profile_summary: string;
    affidavit_doc_id: string;
  } | undefined;

  if (!witness) {
    return NextResponse.json({ error: "Witness not found" }, { status: 404 });
  }

  // Get affidavit text
  let affidavitText = "";
  if (witness.affidavit_doc_id) {
    const doc = db
      .prepare("SELECT extracted_text FROM documents WHERE id = ?")
      .get(witness.affidavit_doc_id) as { extracted_text: string } | undefined;
    affidavitText = doc?.extracted_text || "";
  }

  // Get case context
  const matter = db.prepare("SELECT * FROM matters WHERE id = ?").get(witness.matter_id) as {
    case_summary: string;
    parties_json: string;
  } | undefined;

  const caseContext = matter?.case_summary || "";

  // Get or create simulation session
  let simId = simulation_id;
  let conversationHistory: SimMessage[] = [];

  if (simId) {
    const sim = db.prepare("SELECT * FROM simulations WHERE id = ?").get(simId) as {
      messages_json: string;
    } | undefined;
    if (sim) {
      conversationHistory = JSON.parse(sim.messages_json);
    }
  } else {
    simId = uuid();
    db.prepare(
      "INSERT INTO simulations (id, witness_id, matter_id) VALUES (?, ?, ?)"
    ).run(simId, witness.id, witness.matter_id);
  }

  const witnessProfile = `Name: ${witness.name}
Designation: ${witness.designation}
Side: ${witness.side}
Witness Code: ${witness.witness_code}
Profile: ${witness.profile_summary || "No additional profile information"}`;

  try {
    const response = await simulateWitness(
      question,
      witnessProfile,
      affidavitText,
      caseContext,
      conversationHistory
    );

    // Add to conversation history
    conversationHistory.push({
      role: "lawyer",
      content: question,
    });
    conversationHistory.push({
      role: "witness",
      content: response.witness_answer,
      coaching_note: response.coaching_note,
      danger_level: response.danger_level,
      stop_signal: response.stop_signal,
      suggested_followup: response.suggested_followup || undefined,
    });

    // Save updated conversation
    db.prepare(
      "UPDATE simulations SET messages_json = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(JSON.stringify(conversationHistory), simId);

    return NextResponse.json({
      simulation_id: simId,
      witness_answer: response.witness_answer,
      coaching_note: response.coaching_note,
      suggested_followup: response.suggested_followup,
      stop_signal: response.stop_signal,
      danger_level: response.danger_level,
    });
  } catch (err) {
    console.error("Simulation error:", err);
    return NextResponse.json(
      { error: "Simulation failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const simId = req.nextUrl.searchParams.get("simulation_id");
  if (!simId) {
    return NextResponse.json({ error: "simulation_id required" }, { status: 400 });
  }

  const db = getDb();
  const sim = db.prepare("SELECT * FROM simulations WHERE id = ?").get(simId);
  return NextResponse.json(sim);
}
