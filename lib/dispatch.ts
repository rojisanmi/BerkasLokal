import { replaceExt, stem } from "./format";
import { sizeFromMaxEdge } from "./image/dimensions";
import { readImageSize, transcodeImage, type ImageFormat } from "./image/compress";
import {
  addPageNumbers,
  addWatermark,
  extractPages,
  imagesToPdf,
  mergePdfs,
  organizePdf,
  resaveLight,
  splitEveryPage,
  splitGroups,
} from "./pdf/edit";
import { textToPdf } from "./pdf/text-to-pdf";
import type { JobResult, ProgressFn } from "./types";
import { IMAGE_EXT, clampLevel, readZip, zipEntryName, zipNamed } from "./zip/archive";

function num(value: unknown, fallback: number): number {
  const next = typeof value === "number" ? value : Number(value);
  return Number.isFinite(next) ? next : fallback;
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function sniff(bytes: Uint8Array): "jpg" | "png" | "other" {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  return "other";
}

function pdfFile(name: string, bytes: Uint8Array) {
  return { name, mime: "application/pdf", bytes };
}

function oneOrZip(base: string, files: { name: string; bytes: Uint8Array }[], mime: string): JobResult["files"] {
  if (files.length === 1) return [{ name: files[0].name, mime, bytes: files[0].bytes }];
  return [{ name: `${base}.zip`, mime: "application/zip", bytes: zipNamed(files, 6) }];
}

function mimeFromName(name: string): string {
  const ext = name.toLowerCase().split(".").pop();
  switch (ext) {
    case "pdf":
      return "application/pdf";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    case "txt":
      return "text/plain;charset=utf-8";
    case "zip":
      return "application/zip";
    default:
      return "application/octet-stream";
  }
}

async function prepareImages(files: Uint8Array[], onProgress?: ProgressFn) {
  const prepared: { bytes: Uint8Array; kind: "jpg" | "png" }[] = [];
  for (let index = 0; index < files.length; index += 1) {
    onProgress?.((index + 0.2) / files.length, `Menyiapkan gambar ${index + 1} dari ${files.length}`);
    const kind = sniff(files[index]);
    if (kind === "other") {
      const png = await transcodeImage(files[index], { format: "png", quality: 0.92 });
      prepared.push({ bytes: png.bytes, kind: "png" });
    } else {
      prepared.push({ bytes: files[index], kind });
    }
  }
  return prepared;
}

export async function dispatch(input: {
  op: string;
  files: Uint8Array[];
  names: string[];
  options: Record<string, unknown>;
  onProgress?: ProgressFn;
}): Promise<JobResult> {
  const { op, files, names, options, onProgress } = input;
  const base = stem(names[0] || "berkas");

  switch (op) {
    case "merge":
      return { files: [pdfFile("gabungan.pdf", await mergePdfs(files))] };
    case "extract": {
      const pages = Array.isArray(options.pages) ? options.pages.map((page) => Number(page)) : [];
      return { files: [pdfFile(`${base}-ekstrak.pdf`, await extractPages(files[0], pages))] };
    }
    case "split-every": {
      const parts = await splitEveryPage(files[0], onProgress);
      return {
        files: oneOrZip(
          `${base}-halaman`,
          parts.map((bytes, index) => ({ name: `${base}-${index + 1}.pdf`, bytes })),
          "application/pdf",
        ),
      };
    }
    case "split-groups": {
      const groups = Array.isArray(options.groups) ? (options.groups as number[][]) : [];
      const parts = await splitGroups(files[0], groups, onProgress);
      return {
        files: oneOrZip(
          `${base}-bagian`,
          parts.map((bytes, index) => ({ name: `${base}-bagian-${index + 1}.pdf`, bytes })),
          "application/pdf",
        ),
      };
    }
    case "organize": {
      const ops = Array.isArray(options.ops)
        ? (options.ops as { index: number; rotation: number }[])
        : [];
      return { files: [pdfFile(`${base}-teratur.pdf`, await organizePdf(files[0], ops))] };
    }
    case "resave":
      return {
        files: [pdfFile(`${base}-bersih.pdf`, await resaveLight(files[0]))],
        note: "Judul, penulis, subjek, dan kata kunci dibuang. Stempel waktu bawaan PDF bisa tetap ada.",
      };
    case "page-numbers":
      return {
        files: [
          pdfFile(
            `${base}-nomor.pdf`,
            await addPageNumbers(files[0], {
              position: str(options.position, "tengah") as "kiri" | "tengah" | "kanan",
              start: num(options.start, 1),
              size: num(options.fontSize, 11),
            }),
          ),
        ],
      };
    case "watermark":
      return {
        files: [
          pdfFile(
            `${base}-watermark.pdf`,
            await addWatermark(files[0], {
              text: str(options.watermark),
              opacity: num(options.opacity, 0.18),
              size: num(options.fontSize, 48),
            }),
          ),
        ],
      };
    case "images-to-pdf": {
      const prepared = await prepareImages(files, onProgress);
      const separate = options.separate === true;
      const pageMode = str(options.pageMode, "asli") === "a4" ? "a4" : "asli";
      const outputs = await imagesToPdf(prepared, pageMode, separate);
      const named = outputs.map((bytes, index) => ({
        name: separate ? `${stem(names[index] || `gambar-${index + 1}`)}.pdf` : `${files.length === 1 ? base : "gambar"}.pdf`,
        bytes,
      }));
      return { files: oneOrZip(separate ? `${base}-pdf` : base, named, "application/pdf") };
    }
    case "text-to-pdf": {
      const sourceText = files[0] ? new TextDecoder().decode(files[0]) : str(options.text);
      const pageSize = str(options.paperSize, "a4") === "letter" ? "letter" : "a4";
      const fontSize = num(options.fontSize, 11);
      const title = files[0] ? stem(names[0] || "dokumen") : "catatan";
      return {
        files: [pdfFile(`${title}.pdf`, await textToPdf(sourceText, { title, pageSize, fontSize }))],
      };
    }
    case "compress-images": {
      const format = (str(options.format, "jpeg") as ImageFormat) || "jpeg";
      const quality = num(options.quality, 0.75);
      const sizes = Array.isArray(options.sizes) ? (options.sizes as { width?: number; height?: number }[]) : [];
      const ext = format === "jpeg" ? ".jpg" : format === "png" ? ".png" : ".webp";
      let capped = false;
      const outputs: { name: string; bytes: Uint8Array }[] = [];
      for (let index = 0; index < files.length; index += 1) {
        onProgress?.((index + 1) / files.length, `Gambar ${index + 1} dari ${files.length}`);
        const result = await transcodeImage(files[index], {
          format,
          quality,
          width: sizes[index]?.width,
          height: sizes[index]?.height,
        });
        capped = capped || result.capped;
        outputs.push({ name: replaceExt(names[index] || `gambar-${index + 1}`, ext), bytes: result.bytes });
      }
      return {
        files: oneOrZip("gambar-terkompres", outputs, mimeFromName(outputs[0]?.name || "a.jpg")),
        note: capped
          ? "Sebagian gambar diperkecil lagi agar muat di memori browser. Metadata EXIF ikut terhapus."
          : "Metadata EXIF, termasuk lokasi, terhapus karena gambar digambar ulang.",
      };
    }
    case "zip-create":
      return {
        files: [
          {
            name: "arsip.zip",
            mime: "application/zip",
            bytes: zipNamed(
              files.map((bytes, index) => ({ name: names[index] || `berkas-${index + 1}`, bytes })),
              clampLevel(num(options.level, 6)),
            ),
          },
        ],
      };
    case "zip-list":
    case "zip-inspect": {
      const entries = readZip(files[0]);
      const detailed = op === "zip-inspect";
      const listed = [];
      let decoded = 0;
      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        const image = IMAGE_EXT.test(entry.name);
        let width: number | undefined;
        let height: number | undefined;
        if (detailed && image && decoded < 40) {
          try {
            const size = await readImageSize(entry.data);
            width = size.width;
            height = size.height;
            decoded += 1;
          } catch {
            width = undefined;
          }
        }
        listed.push({ name: entry.name, size: entry.data.length, image, width, height });
        if (detailed) onProgress?.((index + 1) / entries.length, "Membaca isi ZIP");
      }
      return { files: [], entries: listed };
    }
    case "zip-entry": {
      const wanted = str(options.entryName);
      const entry = readZip(files[0]).find((item) => item.name === wanted);
      if (!entry) throw new Error("Berkas itu tidak ada di dalam ZIP.");
      return { files: [{ name: zipEntryName(entry.name), mime: mimeFromName(entry.name), bytes: entry.data }] };
    }
    case "zip-all": {
      const entries = readZip(files[0]);
      if (entries.length === 1) {
        const entry = entries[0];
        return { files: [{ name: zipEntryName(entry.name), mime: mimeFromName(entry.name), bytes: entry.data }] };
      }
      return {
        files: [
          {
            name: `isi-${base}.zip`,
            mime: "application/zip",
            bytes: zipNamed(
              entries.map((entry) => ({ name: entry.name, bytes: entry.data })),
              0,
            ),
          },
        ],
        note: "Semua berkas dikemas menjadi satu ZIP baru di perangkatmu.",
      };
    }
    case "zip-recompress": {
      const level = clampLevel(num(options.level, 9));
      const compressImages = options.compressImages === true;
      const maxEdge = num(options.maxEdge, 1920);
      const quality = num(options.quality, 0.7);
      const entries = readZip(files[0]);
      const packed: { name: string; bytes: Uint8Array }[] = [];
      let kept = 0;
      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        onProgress?.((index + 1) / entries.length, `Entri ${index + 1} dari ${entries.length}`);
        if (compressImages && IMAGE_EXT.test(entry.name)) {
          try {
            const size = await readImageSize(entry.data);
            const target = sizeFromMaxEdge(size.width, size.height, maxEdge);
            const resized = target.width !== size.width || target.height !== size.height;
            const next = await transcodeImage(entry.data, {
              format: "jpeg",
              quality,
              width: target.width,
              height: target.height,
            });
            if (!resized && next.bytes.length >= entry.data.length) {
              packed.push({ name: entry.name, bytes: entry.data });
              kept += 1;
            } else {
              packed.push({ name: entry.name.replace(/\.(png|webp|gif|jpe?g)$/i, ".jpg"), bytes: next.bytes });
            }
            continue;
          } catch {
            packed.push({ name: entry.name, bytes: entry.data });
            continue;
          }
        }
        packed.push({ name: entry.name, bytes: entry.data });
      }
      const note = kept
        ? `${kept} gambar dibiarkan asli karena versi barunya lebih besar.`
        : "Arsip dibuka, lalu dikemas ulang di perangkatmu.";
      return {
        files: [{ name: `${base}-padat.zip`, mime: "application/zip", bytes: zipNamed(packed, level) }],
        note,
      };
    }
    default:
      throw new Error("Alat ini tidak dikenali.");
  }
}
