import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { toWinAnsi } from "./text";

function wrapLine(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = toWinAnsi(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  const pushLongWord = (word: string) => {
    let chunk = "";
    for (const char of word) {
      const next = chunk + char;
      if (chunk && font.widthOfTextAtSize(next, size) > maxWidth) {
        lines.push(chunk);
        chunk = char;
      } else {
        chunk = next;
      }
    }
    current = chunk;
  };
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = "";
      if (font.widthOfTextAtSize(word, size) <= maxWidth) current = word;
      else pushLongWord(word);
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function textToPdf(
  sourceText: string,
  options: { title?: string; pageSize?: "a4" | "letter"; fontSize?: number } = {},
): Promise<Uint8Array> {
  const normalized = sourceText.replace(/\r\n?/g, "\n");
  if (!normalized.trim()) throw new Error("Isi teks atau jatuhkan file .txt / .md terlebih dahulu.");

  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const [pageWidth, pageHeight] = options.pageSize === "letter" ? [612, 792] : [595.28, 841.89];
  const margin = 56;
  const contentWidth = pageWidth - margin * 2;
  const baseSize = Math.min(18, Math.max(9, options.fontSize ?? 11));

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensure = (height: number) => {
    if (y - height < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  for (const rawLine of normalized.split("\n")) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      y -= Math.round(baseSize * 0.7);
      continue;
    }

    let font = regular;
    let size = baseSize;
    let indent = 0;
    let text = trimmed;

    if (trimmed.startsWith("### ")) {
      font = bold;
      size = Math.round(baseSize * 1.2);
      text = trimmed.slice(4).trim();
    } else if (trimmed.startsWith("## ")) {
      font = bold;
      size = Math.round(baseSize * 1.38);
      text = trimmed.slice(3).trim();
    } else if (trimmed.startsWith("# ")) {
      font = bold;
      size = Math.round(baseSize * 1.65);
      text = trimmed.slice(2).trim();
    } else if (/^[-*]\s+/.test(trimmed)) {
      indent = 12;
      text = `• ${trimmed.replace(/^[-*]\s+/, "")}`;
    }

    const lineHeight = Math.round(size * 1.45);
    const wrapped = wrapLine(text, font, size, contentWidth - indent);
    for (const line of wrapped) {
      ensure(lineHeight);
      page.drawText(line, {
        x: margin + indent,
        y: y - size,
        size,
        font,
        color: rgb(0.11, 0.14, 0.13),
      });
      y -= lineHeight;
    }
    if (font === bold) y -= 4;
  }

  doc.setProducer("BerkasLokal");
  doc.setCreator("BerkasLokal");
  if (options.title) doc.setTitle(options.title);
  return doc.save({ useObjectStreams: true });
}
