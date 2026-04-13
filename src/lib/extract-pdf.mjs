import { readFileSync } from "fs";

// Suppress console warnings from pdfjs
const origWarn = console.warn;
console.warn = () => {};

const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");

console.warn = origWarn;

const filePath = process.argv[2];
if (!filePath) {
  process.stderr.write("Usage: node extract-pdf.mjs <path>\n");
  process.exit(1);
}

const data = new Uint8Array(readFileSync(filePath));
const doc = await getDocument({ data, verbosity: 0 }).promise;

let fullText = "";
for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const content = await page.getTextContent();
  const pageText = content.items.map((item) => item.str || "").join(" ");
  fullText += pageText + "\n\n";
}

// Only output clean JSON to stdout
process.stdout.write(JSON.stringify({ text: fullText, pages: doc.numPages }));
