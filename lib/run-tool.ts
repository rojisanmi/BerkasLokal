import { parsePageGroups, parsePageRanges } from "./pages";
import type { ToolOptions } from "./options";
import { loadPdf } from "./pdf/edit";
import { compressPdfStrong, extractPdfText, pdfToImages } from "./pdf/render";
import type { JobResult, LocalFile, PageSlot, ProgressFn, WorkerRequest, WorkerResponse } from "./types";

class WorkerBootError extends Error {
  constructor() {
    super("Worker tidak dapat dimulai.");
    this.name = "WorkerBootError";
  }
}

function copiesOf(files: LocalFile[]): ArrayBuffer[] {
  return files.map((file) => file.buffer.slice(0));
}

function withSizes(result: JobResult, before?: number): JobResult {
  const after = result.files.reduce((sum, file) => sum + file.bytes.byteLength, 0);
  return { ...result, before, after: result.files.length ? after : undefined };
}

async function runDispatch(
  op: string,
  buffers: ArrayBuffer[],
  names: string[],
  options: Record<string, unknown>,
  onProgress?: ProgressFn,
): Promise<JobResult> {
  const { dispatch } = await import("./dispatch");
  return dispatch({
    op,
    files: buffers.map((buffer) => new Uint8Array(buffer)),
    names,
    options,
    onProgress,
  });
}

function callWorker(
  op: string,
  buffers: ArrayBuffer[],
  names: string[],
  options: Record<string, unknown>,
  onProgress?: ProgressFn,
): Promise<JobResult> {
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("../workers/process.worker.ts", import.meta.url), { type: "module" });
    } catch {
      reject(new WorkerBootError());
      return;
    }
    const id = crypto.randomUUID();
    const timer = window.setTimeout(() => {
      worker.terminate();
      reject(new Error("Proses terlalu lama dan dihentikan."));
    }, 4 * 60 * 1000);
    const finish = () => window.clearTimeout(timer);
    worker.onerror = () => {
      finish();
      worker.terminate();
      reject(new WorkerBootError());
    };
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      if (!data || data.id !== id) return;
      if (data.type === "progress") {
        onProgress?.(data.value, data.label);
        return;
      }
      finish();
      worker.terminate();
      if (data.type === "error") {
        reject(new Error(data.message));
        return;
      }
      resolve({
        files: data.files.map((file) => ({ name: file.name, mime: file.mime, bytes: new Uint8Array(file.bytes) })),
        note: data.note,
        entries: data.entries,
      });
    };
    const request: WorkerRequest = { id, op, files: buffers, names, options };
    worker.postMessage(request);
  });
}

async function call(
  op: string,
  files: LocalFile[],
  options: Record<string, unknown>,
  onProgress?: ProgressFn,
): Promise<JobResult> {
  const buffers = copiesOf(files);
  const names = files.map((file) => file.name);
  const before = files.reduce((sum, file) => sum + file.size, 0);
  try {
    const result = await callWorker(op, buffers, names, options, onProgress);
    return withSizes(result, before);
  } catch (error) {
    if (!(error instanceof WorkerBootError)) throw error;
    const result = await runDispatch(op, buffers.map((buffer) => buffer.slice(0)), names, options, onProgress);
    return withSizes(result, before);
  }
}

async function pageCount(file: LocalFile): Promise<number> {
  const doc = await loadPdf(new Uint8Array(file.buffer.slice(0)));
  return doc.getPageCount();
}

export async function runTool(input: {
  slug: string;
  files: LocalFile[];
  options: ToolOptions;
  slots?: PageSlot[];
  onProgress?: ProgressFn;
}): Promise<JobResult> {
  const { slug, files, options, slots = [], onProgress } = input;
  const before = files.reduce((sum, file) => sum + file.size, 0);

  switch (slug) {
    case "gabung-pdf":
      return call("merge", files, {}, onProgress);
    case "pisah-pdf": {
      if (options.splitMode === "setiap") return call("split-every", files, {}, onProgress);
      const count = await pageCount(files[0]);
      if (options.splitMode === "kelompok") {
        return call("split-groups", files, { groups: parsePageGroups(options.range, count) }, onProgress);
      }
      return call("extract", files, { pages: parsePageRanges(options.range, count) }, onProgress);
    }
    case "atur-halaman":
      return call(
        "organize",
        files,
        { ops: slots.map((slot) => ({ index: slot.index, rotation: slot.rotation })) },
        onProgress,
      );
    case "kompres-pdf":
      if (options.compressMode === "kuat") {
        const result = await compressPdfStrong(new Uint8Array(files[0].buffer.slice(0)), files[0].name, options.dpi, options.quality, onProgress);
        return withSizes(result, before);
      }
      return call("resave", files, {}, onProgress);
    case "pdf-ke-gambar": {
      const result = await pdfToImages(
        new Uint8Array(files[0].buffer.slice(0)),
        files[0].name,
        { format: options.pdfImageFormat, dpi: options.dpi, range: options.range },
        onProgress,
      );
      return withSizes(result, before);
    }
    case "gambar-ke-pdf":
      return call(
        "images-to-pdf",
        files,
        { pageMode: options.pageMode, separate: options.imageOutput === "masing" },
        onProgress,
      );
    case "teks-ke-pdf":
      return call(
        "text-to-pdf",
        files,
        { text: options.textInput, paperSize: options.paperSize, fontSize: options.textFontSize },
        onProgress,
      );
    case "nomor-halaman":
      return call("page-numbers", files, { position: options.position, start: options.start, fontSize: options.fontSize }, onProgress);
    case "watermark":
      return call("watermark", files, { watermark: options.watermark, opacity: options.opacity, fontSize: options.fontSize }, onProgress);
    case "ekstrak-teks": {
      const result = await extractPdfText(new Uint8Array(files[0].buffer.slice(0)), files[0].name, onProgress);
      return withSizes(result, before);
    }
    case "hapus-metadata":
      return call("resave", files, {}, onProgress);
    case "kompres-gambar":
      return call(
        "compress-images",
        files,
        {
          format: options.imageFormat,
          quality: options.quality,
          sizes: files.map((file) => ({ width: file.targetWidth ?? file.width, height: file.targetHeight ?? file.height })),
        },
        onProgress,
      );
    case "buat-zip":
      return call("zip-create", files, { level: options.level }, onProgress);
    case "kompres-zip":
      return call(
        "zip-recompress",
        files,
        { level: options.level, compressImages: options.compressImages, maxEdge: options.maxEdge, quality: options.quality },
        onProgress,
      );
    case "docx-ke-pdf": {
      const { docxToPdf } = await import("./pdf/docx");
      onProgress?.(0.02, "Membuka DOCX");
      const result = await docxToPdf(files[0].buffer.slice(0), files[0].name, onProgress);
      const base = files[0].name.replace(/\.docx$/i, "") || "dokumen";
      return withSizes(
        { files: [{ name: `${base}.pdf`, mime: "application/pdf", bytes: result.bytes }], note: result.note },
        before,
      );
    }
    default:
      throw new Error("Alat ini tidak dikenali.");
  }
}

export async function inspectZip(file: LocalFile, withDimensions: boolean, onProgress?: ProgressFn) {
  const result = await call(withDimensions ? "zip-inspect" : "zip-list", [file], {}, onProgress);
  return result.entries ?? [];
}

export async function takeZipEntry(file: LocalFile, entryName: string, onProgress?: ProgressFn) {
  return call("zip-entry", [file], { entryName }, onProgress);
}

export async function takeZipAll(file: LocalFile, onProgress?: ProgressFn) {
  return call("zip-all", [file], {}, onProgress);
}
