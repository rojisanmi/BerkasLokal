import { stem } from "../format";
import { parsePageRanges } from "../pages";
import type { JobResult, ProgressFn } from "../types";
import { zipNamed } from "../zip/archive";
import { PDF_INVALID_MESSAGE, PDF_LOCKED_MESSAGE, isLockedPdfError } from "./errors";
import { jpegPagesToPdf } from "./edit";

let configured = false;

async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  if (!configured) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    configured = true;
  }
  return pdfjs;
}

async function openPdf(bytes: Uint8Array) {
  try {
    const pdfjs = await loadPdfjs();
    const task = pdfjs.getDocument({ data: bytes.slice() });
    const doc = await task.promise;
    return { doc, destroy: () => task.destroy() };
  } catch (error) {
    if (isLockedPdfError(error)) throw new Error(PDF_LOCKED_MESSAGE);
    throw new Error(PDF_INVALID_MESSAGE);
  }
}

async function renderPage(doc: Awaited<ReturnType<typeof openPdf>>["doc"], pageNumber: number, dpi: number, format: "jpeg" | "png", quality: number) {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  let scale = dpi / 72;
  if (base.width * scale > 2400) scale = 2400 / base.width;
  if (base.height * scale > 2400) scale = Math.min(scale, 2400 / base.height);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Canvas tidak tersedia di browser ini.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, viewport }).promise;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) => (value ? resolve(value) : reject(new Error("Gagal membuat gambar halaman."))),
      format === "png" ? "image/png" : "image/jpeg",
      quality,
    );
  });
  page.cleanup();
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    widthPt: base.width,
    heightPt: base.height,
  };
}

export async function compressPdfStrong(
  bytes: Uint8Array,
  name: string,
  dpi: number,
  quality: number,
  onProgress?: ProgressFn,
): Promise<JobResult> {
  const opened = await openPdf(bytes);
  const doc = opened.doc;
  try {
    const total = doc.numPages;
    const pages = [];
    for (let page = 1; page <= total; page += 1) {
      onProgress?.(page / total, `Merender halaman ${page} dari ${total}`);
      pages.push(await renderPage(doc, page, dpi, "jpeg", quality));
    }
    const pdf = await jpegPagesToPdf(pages);
    return {
      files: [{ name: `${stem(name)}-kuat.pdf`, mime: "application/pdf", bytes: pdf }],
      note: "Tiap halaman dijadikan gambar JPEG. Teks tidak bisa diseleksi atau dicari lagi.",
    };
  } finally {
    await opened.destroy();
  }
}

export async function pdfToImages(
  bytes: Uint8Array,
  name: string,
  options: { format: "jpeg" | "png"; dpi: number; range: string },
  onProgress?: ProgressFn,
): Promise<JobResult> {
  const opened = await openPdf(bytes);
  const doc = opened.doc;
  try {
    const pages = parsePageRanges(options.range, doc.numPages);
    const ext = options.format === "png" ? "png" : "jpg";
    const rendered = [];
    for (let index = 0; index < pages.length; index += 1) {
      onProgress?.((index + 1) / pages.length, `Halaman ${pages[index]}`);
      const image = await renderPage(doc, pages[index], options.dpi, options.format, 0.85);
      rendered.push({ name: `${stem(name)}-${pages[index]}.${ext}`, bytes: image.bytes });
    }
    if (rendered.length === 1) {
      return { files: [{ name: rendered[0].name, mime: options.format === "png" ? "image/png" : "image/jpeg", bytes: rendered[0].bytes }] };
    }
    return {
      files: [{ name: `${stem(name)}-halaman.zip`, mime: "application/zip", bytes: zipNamed(rendered, 6) }],
    };
  } finally {
    await opened.destroy();
  }
}

export async function extractPdfText(bytes: Uint8Array, name: string, onProgress?: ProgressFn): Promise<JobResult> {
  const opened = await openPdf(bytes);
  const doc = opened.doc;
  try {
    const chunks: string[] = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      onProgress?.(pageNumber / doc.numPages, `Membaca halaman ${pageNumber}`);
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        text += item.str;
        text += item.hasEOL ? "\n" : " ";
      }
      chunks.push(text.trim());
      page.cleanup();
    }
    const joined = chunks.map((chunk, index) => `--- Halaman ${index + 1} ---\n${chunk}`).join("\n\n");
    const empty = chunks.every((chunk) => chunk.length === 0);
    return {
      files: [{ name: `${stem(name)}.txt`, mime: "text/plain;charset=utf-8", bytes: new TextEncoder().encode(joined) }],
      note: empty ? "Tidak ada teks yang bisa diekstrak. PDF ini mungkin hasil pindaian." : undefined,
    };
  } finally {
    await opened.destroy();
  }
}
