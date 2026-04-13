import fs from "fs";
import path from "path";
import { execSync } from "child_process";

export async function extractTextFromPdf(filePath: string): Promise<{
  text: string;
  pages: number;
}> {
  try {
    // Use a child process to run pdfjs extraction to avoid ESM issues in Next.js server context
    const scriptPath = path.join(process.cwd(), "src", "lib", "extract-pdf.mjs");
    const result = execSync(`node "${scriptPath}" "${filePath}" 2>/dev/null`, {
      encoding: "utf-8",
      maxBuffer: 50 * 1024 * 1024, // 50MB buffer for large PDFs
      timeout: 60000,
    });
    const parsed = JSON.parse(result);
    return { text: parsed.text, pages: parsed.pages };
  } catch (err) {
    console.error("PDF extraction error:", err);
    return { text: `[Error extracting PDF: ${(err as Error).message}]`, pages: 0 };
  }
}

export function classifyDocument(filename: string, text: string): string {
  const lower = filename.toLowerCase();
  const textLower = text.slice(0, 3000).toLowerCase();

  // Check affidavit/evidence FIRST — these files often mention "statement of claim" in their body
  if (
    lower.includes("affidavit") ||
    lower.includes("evidence affidavit") ||
    textLower.includes("affidavit of evidence") ||
    textLower.includes("evidence by way of affidavit") ||
    textLower.includes("do hereby solemnly affirm")
  )
    return "witness_affidavit";
  if (
    lower.includes("deposition") ||
    textLower.includes("cross-examination of")
  )
    return "deposition";
  if (
    lower.includes("soc") ||
    lower.includes("statement of claim") ||
    (textLower.includes("statement of claim") && !textLower.includes("affidavit"))
  )
    return "soc";
  if (
    lower.includes("sod") ||
    lower.includes("statement of defence") ||
    lower.includes("counter claim") ||
    textLower.includes("statement of defence")
  )
    return "sod";
  if (lower.includes("rejoinder") || textLower.includes("rejoinder"))
    return "rejoinder";
  if (
    lower.includes("deposition") ||
    textLower.includes("cross-examination of")
  )
    return "deposition";
  if (
    lower.includes("expert") ||
    textLower.includes("expert report") ||
    textLower.includes("delay analysis")
  )
    return "expert_report";
  if (lower.includes("order") || textLower.includes("order of the tribunal"))
    return "order";
  if (
    lower.includes("concession agreement") ||
    lower.includes("agreement") ||
    textLower.includes("concession agreement")
  )
    return "agreement";
  if (lower.includes("cd-") || lower.includes("volume cd"))
    return "document_volume";

  return "correspondence";
}

export function getUploadDir(): string {
  const dir = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}
