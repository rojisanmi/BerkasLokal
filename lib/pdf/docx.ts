import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { ProgressFn } from "../types";
import { toWinAnsi } from "./text";

type Block =
  | { type: "h1" | "h2" | "p" | "li"; text: string }
  | { type: "img"; src: string };

function collect(node: Node, blocks: Block[]) {
  if (node.nodeType === Node.TEXT_NODE) return;
  if (!(node instanceof Element)) return;
  const tag = node.tagName.toLowerCase();
  if (tag === "img") {
    const src = node.getAttribute("src");
    if (src) blocks.push({ type: "img", src });
    return;
  }
  if (tag === "table") {
    for (const row of node.querySelectorAll("tr")) {
      const cells = [...row.querySelectorAll("th,td")].map((cell) => cell.textContent?.replace(/\s+/g, " ").trim() ?? "");
      const text = cells.filter(Boolean).join(" | ");
      if (text) blocks.push({ type: "p", text });
    }
    return;
  }
  if (tag === "ul" || tag === "ol") {
    for (const item of node.querySelectorAll(":scope > li")) {
      const text = item.textContent?.replace(/\s+/g, " ").trim();
      if (text) blocks.push({ type: "li", text });
    }
    return;
  }
  if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "p" || tag === "li") {
    const text = node.textContent?.replace(/\s+/g, " ").trim();
    if (text) blocks.push({ type: tag === "h3" || tag === "li" ? (tag === "li" ? "li" : "h2") : tag, text });
    for (const image of node.querySelectorAll("img")) {
      const src = image.getAttribute("src");
      if (src) blocks.push({ type: "img", src });
    }
    return;
  }
  for (const child of node.childNodes) collect(child, blocks);
}

function dataUri(src: string): { bytes: Uint8Array; mime: string } | null {
  const match = src.match(/^data:([^;,]+)(;base64)?,(.*)$/);
  if (!match) return null;
  const payload = match[3] ?? "";
  if (match[2]) {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return { bytes, mime: match[1] };
  }
  return { bytes: new TextEncoder().encode(decodeURIComponent(payload)), mime: match[1] };
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = toWinAnsi(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  const placeLong = (word: string) => {
    let chunk = "";
    for (const char of word) {
      const next = chunk + char;
      if (chunk && font.widthOfTextAtSize(next, size) > maxWidth) {
        lines.push(chunk);
        chunk = char;
      } else chunk = next;
    }
    current = chunk;
  };
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) current = next;
    else {
      if (current) lines.push(current);
      current = "";
      if (font.widthOfTextAtSize(word, size) <= maxWidth) current = word;
      else placeLong(word);
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

async function rasterPng(bytes: Uint8Array, mime: string): Promise<Uint8Array | null> {
  try {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(bytes)], { type: mime }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export async function docxToPdf(buffer: ArrayBuffer, name: string, onProgress?: ProgressFn): Promise<{ bytes: Uint8Array; note: string }> {
  onProgress?.(0.08, "Membaca DOCX");
  const imported = await import("mammoth");
  const mammoth = imported.default ?? imported;
  const result = await mammoth.convertToHtml(
    { arrayBuffer: buffer },
    {
      ignoreEmptyParagraphs: true,
      convertImage: mammoth.images.imgElement(async (image) => {
        const base64 = await image.readAsBase64String();
        return { src: `data:${image.contentType};base64,${base64}` };
      }),
    },
  );
  onProgress?.(0.45, "Menyusun halaman");
  const parsed = new DOMParser().parseFromString(result.value || "", "text/html");
  const blocks: Block[] = [];
  for (const child of parsed.body.childNodes) collect(child, blocks);
  if (blocks.length === 0) throw new Error("DOCX ini tidak berisi teks atau gambar yang bisa dibaca.");

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 56;
  const contentWidth = pageWidth - margin * 2;
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const nextPage = () => {
    page = doc.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  };
  const ensure = (height: number) => {
    if (y - height < margin) nextPage();
  };
  const drawLines = (lines: string[], used: PDFFont, size: number, gap: number, indent = 0) => {
    for (const line of lines) {
      ensure(gap);
      page.drawText(line, { x: margin + indent, y: y - size, size, font: used, color: rgb(0.12, 0.14, 0.13) });
      y -= gap;
    }
  };

  for (const block of blocks) {
    if (block.type === "img") {
      const image = dataUri(block.src);
      if (!image) continue;
      let bytes = image.bytes;
      let kind: "jpg" | "png" | null = null;
      if (image.mime.includes("jpeg") || image.mime.includes("jpg")) kind = "jpg";
      else if (image.mime.includes("png")) kind = "png";
      else {
        const png = await rasterPng(bytes, image.mime);
        if (!png) continue;
        bytes = png;
        kind = "png";
      }
      const embedded = kind === "jpg" ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
      const scale = Math.min(contentWidth / embedded.width, (pageHeight - margin * 2) / embedded.height, 1);
      const width = embedded.width * scale;
      const height = embedded.height * scale;
      ensure(height + 12);
      page.drawImage(embedded, { x: margin, y: y - height, width, height });
      y -= height + 12;
      continue;
    }
    const size = block.type === "h1" ? 20 : block.type === "h2" ? 16 : 11;
    const gap = size + 6;
    const used = block.type === "p" || block.type === "li" ? font : bold;
    const prefix = block.type === "li" ? "• " : "";
    drawLines(wrap(prefix + block.text, used, size, contentWidth - (block.type === "li" ? 8 : 0)), used, size, gap, block.type === "li" ? 8 : 0);
    y -= 6;
  }

  doc.setProducer("BerkasLokal");
  doc.setCreator("BerkasLokal");
  doc.setTitle(name.replace(/\.docx$/i, ""));
  const warnings = result.messages?.length ?? 0;
  const note = warnings
    ? `Tata letak disederhanakan. ${warnings} bagian DOCX tidak bisa dipetakan dengan utuh.`
    : "Tata letak disederhanakan. Header, tabel rumit, dan sebagian gambar bisa bergeser.";
  onProgress?.(1, "Selesai");
  return { bytes: await doc.save(), note };
}
