import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { fitInside } from "../image/dimensions";
import type { ProgressFn } from "../types";
import { PDF_INVALID_MESSAGE, PDF_LOCKED_MESSAGE, isLockedPdfError } from "./errors";
import { toWinAnsi } from "./text";

const saveOptions = { useObjectStreams: true } as const;

export async function loadPdf(bytes: Uint8Array) {
  try {
    const doc = await PDFDocument.load(bytes);
    if (doc.isEncrypted) throw new Error(PDF_LOCKED_MESSAGE);
    if (doc.getPageCount() < 1) throw new Error("PDF ini tidak memiliki halaman.");
    return doc;
  } catch (error) {
    if (error instanceof Error && (error.message === PDF_LOCKED_MESSAGE || error.message === "PDF ini tidak memiliki halaman.")) {
      throw error;
    }
    if (isLockedPdfError(error)) throw new Error(PDF_LOCKED_MESSAGE);
    throw new Error(PDF_INVALID_MESSAGE);
  }
}

function tag(doc: PDFDocument) {
  doc.setProducer("BerkasLokal");
  doc.setCreator("BerkasLokal");
}

export async function mergePdfs(list: Uint8Array[]): Promise<Uint8Array> {
  if (list.length < 2) throw new Error("Pilih minimal dua PDF untuk digabung.");
  const out = await PDFDocument.create();
  for (const bytes of list) {
    const src = await loadPdf(bytes);
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((page) => out.addPage(page));
  }
  tag(out);
  return out.save(saveOptions);
}

export async function extractPages(bytes: Uint8Array, pages: number[]): Promise<Uint8Array> {
  if (pages.length === 0) throw new Error("Tidak ada halaman pada rentang itu.");
  const src = await loadPdf(bytes);
  const count = src.getPageCount();
  const indices = pages.map((page) => {
    if (page < 1 || page > count) throw new Error(`Halaman ${page} di luar jangkauan (1–${count}).`);
    return page - 1;
  });
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, indices);
  copied.forEach((page) => out.addPage(page));
  tag(out);
  return out.save(saveOptions);
}

export async function splitEveryPage(bytes: Uint8Array, onProgress?: ProgressFn): Promise<Uint8Array[]> {
  const src = await loadPdf(bytes);
  const total = src.getPageCount();
  const outputs: Uint8Array[] = [];
  for (let index = 0; index < total; index += 1) {
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(src, [index]);
    out.addPage(page);
    tag(out);
    outputs.push(await out.save(saveOptions));
    onProgress?.((index + 1) / total, `Halaman ${index + 1} dari ${total}`);
  }
  return outputs;
}

export async function splitGroups(bytes: Uint8Array, groups: number[][], onProgress?: ProgressFn): Promise<Uint8Array[]> {
  const outputs: Uint8Array[] = [];
  for (let index = 0; index < groups.length; index += 1) {
    outputs.push(await extractPages(bytes, groups[index]));
    onProgress?.((index + 1) / groups.length, `Bagian ${index + 1} dari ${groups.length}`);
  }
  return outputs;
}

export async function organizePdf(bytes: Uint8Array, ops: { index: number; rotation: number }[]): Promise<Uint8Array> {
  if (ops.length === 0) throw new Error("Tidak ada halaman yang tersisa.");
  const src = await loadPdf(bytes);
  const count = src.getPageCount();
  const out = await PDFDocument.create();
  const indices = ops.map((op) => {
    if (op.index < 0 || op.index >= count) throw new Error("Ada halaman yang tidak valid.");
    return op.index;
  });
  const copied = await out.copyPages(src, indices);
  copied.forEach((page, index) => {
    const base = page.getRotation().angle;
    const extra = ops[index]?.rotation ?? 0;
    page.setRotation(degrees((((base + extra) % 360) + 360) % 360));
    out.addPage(page);
  });
  tag(out);
  return out.save(saveOptions);
}

export async function resaveLight(bytes: Uint8Array): Promise<Uint8Array> {
  const src = await loadPdf(bytes);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((page) => out.addPage(page));
  out.setTitle("");
  out.setAuthor("");
  out.setSubject("");
  out.setKeywords([]);
  tag(out);
  return out.save(saveOptions);
}

export async function addPageNumbers(
  bytes: Uint8Array,
  options: { position: "kiri" | "tengah" | "kanan"; start: number; size: number },
): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = Math.min(48, Math.max(8, options.size));
  const start = Math.max(1, Math.round(options.start) || 1);
  doc.getPages().forEach((page, index) => {
    const label = String(start + index);
    const textWidth = font.widthOfTextAtSize(label, size);
    const width = page.getWidth();
    let x = 36;
    if (options.position === "tengah") x = (width - textWidth) / 2;
    if (options.position === "kanan") x = Math.max(36, width - textWidth - 36);
    page.drawText(label, { x, y: 28, size, font, color: rgb(0.15, 0.18, 0.16) });
  });
  tag(doc);
  return doc.save(saveOptions);
}

export async function addWatermark(
  bytes: Uint8Array,
  options: { text: string; opacity: number; size: number },
): Promise<Uint8Array> {
  const text = toWinAnsi(options.text).trim().slice(0, 80);
  if (!text) throw new Error("Isi teks watermark.");
  const doc = await loadPdf(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = Math.min(120, Math.max(12, options.size));
  const opacity = Math.min(0.9, Math.max(0.05, options.opacity));
  const angleDeg = 32;
  const angleRad = (angleDeg * Math.PI) / 180;
  doc.getPages().forEach((page) => {
    const width = page.getWidth();
    const height = page.getHeight();
    const textWidth = font.widthOfTextAtSize(text, size);
    const x = width / 2 - (textWidth / 2) * Math.cos(angleRad);
    const y = height / 2 - (textWidth / 2) * Math.sin(angleRad);
    page.drawText(text, {
      x,
      y,
      size,
      font,
      color: rgb(0.45, 0.48, 0.46),
      opacity,
      rotate: degrees(angleDeg),
    });
  });
  tag(doc);
  return doc.save(saveOptions);
}

export async function imagesToPdf(
  images: { bytes: Uint8Array; kind: "jpg" | "png" }[],
  pageMode: "asli" | "a4",
  separate: boolean,
): Promise<Uint8Array[]> {
  if (images.length === 0) throw new Error("Pilih minimal satu gambar.");
  const build = async (batch: { bytes: Uint8Array; kind: "jpg" | "png" }[]) => {
    const doc = await PDFDocument.create();
    for (const image of batch) {
      const embedded = image.kind === "jpg" ? await doc.embedJpg(image.bytes) : await doc.embedPng(image.bytes);
      if (pageMode === "asli") {
        const width = (embedded.width * 72) / 96;
        const height = (embedded.height * 72) / 96;
        const page = doc.addPage([width, height]);
        page.drawImage(embedded, { x: 0, y: 0, width, height });
      } else {
        const pageWidth = 595.28;
        const pageHeight = 841.89;
        const pointWidth = (embedded.width * 72) / 96;
        const pointHeight = (embedded.height * 72) / 96;
        const fitted = fitInside(pointWidth, pointHeight, pageWidth - 72, pageHeight - 72);
        const page = doc.addPage([pageWidth, pageHeight]);
        page.drawImage(embedded, {
          x: (pageWidth - fitted.width) / 2,
          y: (pageHeight - fitted.height) / 2,
          width: fitted.width,
          height: fitted.height,
        });
      }
    }
    tag(doc);
    return doc.save(saveOptions);
  };
  if (!separate) return [await build(images)];
  const outputs: Uint8Array[] = [];
  for (const image of images) outputs.push(await build([image]));
  return outputs;
}

export async function jpegPagesToPdf(
  pages: { bytes: Uint8Array; widthPt: number; heightPt: number }[],
): Promise<Uint8Array> {
  if (pages.length === 0) throw new Error("PDF ini tidak memiliki halaman.");
  const doc = await PDFDocument.create();
  for (const page of pages) {
    const image = await doc.embedJpg(page.bytes);
    const next = doc.addPage([page.widthPt, page.heightPt]);
    next.drawImage(image, { x: 0, y: 0, width: page.widthPt, height: page.heightPt });
  }
  tag(doc);
  return doc.save(saveOptions);
}
