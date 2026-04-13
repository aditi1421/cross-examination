import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { extractTextFromPdf, classifyDocument, getUploadDir } from "@/lib/pdf";
import { v4 as uuid } from "uuid";
import fs from "fs";
import path from "path";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file") as File;
  const matterId = formData.get("matter_id") as string;

  if (!file || !matterId) {
    return NextResponse.json(
      { error: "File and matter_id are required" },
      { status: 400 }
    );
  }

  const db = getDb();

  // Verify matter exists
  const matter = db.prepare("SELECT id FROM matters WHERE id = ?").get(matterId);
  if (!matter) {
    return NextResponse.json({ error: "Matter not found" }, { status: 404 });
  }

  // Save file to disk
  const uploadDir = getUploadDir();
  const docId = uuid();
  const ext = path.extname(file.name);
  const savedFilename = `${docId}${ext}`;
  const filePath = path.join(uploadDir, savedFilename);

  const bytes = await file.arrayBuffer();
  fs.writeFileSync(filePath, Buffer.from(bytes));

  let extractedText = "";
  let pageCount = 0;
  let docType = "unknown";

  try {
    if (ext.toLowerCase() === ".pdf") {
      const result = await extractTextFromPdf(filePath);
      extractedText = result.text;
      pageCount = result.pages;
    } else {
      // For non-PDF files, just store the path
      extractedText = `[Non-PDF file: ${file.name}]`;
    }
    docType = classifyDocument(file.name, extractedText);
  } catch (err) {
    console.error("PDF extraction error:", err);
    extractedText = `[Error extracting text from ${file.name}]`;
  }

  db.prepare(
    `INSERT INTO documents (id, matter_id, filename, doc_type, extracted_text, page_count, file_path, processed)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
  ).run(docId, matterId, file.name, docType, extractedText, pageCount, filePath);

  // If it's a witness affidavit, auto-create a witness entry
  if (docType === "witness_affidavit") {
    const witnessId = uuid();
    // Try to extract witness name from text
    // Match patterns like "AFFIDAVIT OF SH. AMRISH MANKAR ON BEHALF"
    // or "Affidavit of Evidence of Mr. Prateek Jain"
    const nameMatch = extractedText.match(
      /affidavit\s+of\s+(?:evidence\s+of\s+)?(?:sh\.?\s*|shri\s+|mr\.?\s*|ms\.?\s*|smt\.?\s*)?([A-Z][A-Za-z]+(?:\s+[A-Z]\.?\s*)?[A-Z][A-Za-z]+)\s+(?:on\s+behalf|,)/i
    );
    const codeMatch = extractedText.match(/\b(CW-\d+|RW-\d+)\b/i);
    const sideGuess = extractedText.toLowerCase().includes("on behalf of respondent")
      ? "respondent"
      : "claimant";

    db.prepare(
      `INSERT INTO witnesses (id, matter_id, name, designation, side, witness_code, affidavit_doc_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      witnessId,
      matterId,
      nameMatch ? nameMatch[1].trim() : "Unknown Witness",
      "",
      sideGuess,
      codeMatch ? codeMatch[1].toUpperCase() : "",
      docId
    );
  }

  return NextResponse.json({
    id: docId,
    filename: file.name,
    doc_type: docType,
    page_count: pageCount,
    text_length: extractedText.length,
  });
}

export async function GET(req: NextRequest) {
  const matterId = req.nextUrl.searchParams.get("matter_id");
  if (!matterId) {
    return NextResponse.json({ error: "matter_id required" }, { status: 400 });
  }

  const db = getDb();
  const docs = db
    .prepare("SELECT id, matter_id, filename, doc_type, page_count, processed, created_at FROM documents WHERE matter_id = ?")
    .all(matterId);

  return NextResponse.json(docs);
}
