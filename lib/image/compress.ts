import { capArea } from "./dimensions";

export type ImageFormat = "jpeg" | "png" | "webp";

function mime(format: ImageFormat): string {
  if (format === "png") return "image/png";
  if (format === "webp") return "image/webp";
  return "image/jpeg";
}

function surface(width: number, height: number) {
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas tidak tersedia di browser ini.");
    return { canvas, context };
  }
  if (typeof document === "undefined") throw new Error("Canvas tidak tersedia di browser ini.");
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas tidak tersedia di browser ini.");
  return { canvas, context };
}

async function encode(canvas: OffscreenCanvas | HTMLCanvasElement, format: ImageFormat, quality: number) {
  const type = mime(format);
  if (canvas instanceof OffscreenCanvas) {
    const blob = await canvas.convertToBlob({ type, quality });
    if (format === "webp" && blob.type && !blob.type.includes("webp")) {
      throw new Error("Browser ini tidak bisa membuat WebP. Pilih JPG atau PNG.");
    }
    return new Uint8Array(await blob.arrayBuffer());
  }
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("Gagal menyandikan gambar."))), type, quality);
  });
  if (format === "webp" && blob.type && !blob.type.includes("webp")) {
    throw new Error("Browser ini tidak bisa membuat WebP. Pilih JPG atau PNG.");
  }
  return new Uint8Array(await blob.arrayBuffer());
}

export async function readImageSize(bytes: Uint8Array): Promise<{ width: number; height: number }> {
  const copy = new Uint8Array(bytes);
  try {
    const bitmap = await createImageBitmap(new Blob([copy]));
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    throw new Error("Gambar tidak bisa dibaca.");
  }
}

export async function transcodeImage(
  bytes: Uint8Array,
  options: { format: ImageFormat; quality: number; width?: number; height?: number },
): Promise<{ bytes: Uint8Array; width: number; height: number; capped: boolean }> {
  const copy = new Uint8Array(bytes);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([copy]));
  } catch {
    throw new Error("Gambar tidak bisa dibaca.");
  }
  try {
    const requestedW = options.width && options.width > 0 ? options.width : bitmap.width;
    const requestedH = options.height && options.height > 0 ? options.height : bitmap.height;
    const fitted = capArea(requestedW, requestedH);
    const { canvas, context } = surface(fitted.width, fitted.height);
    if (options.format !== "png") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, fitted.width, fitted.height);
    }
    context.drawImage(bitmap, 0, 0, fitted.width, fitted.height);
    const quality = Math.min(0.95, Math.max(0.4, options.quality));
    const encoded = await encode(canvas, options.format, quality);
    return { bytes: encoded, width: fitted.width, height: fitted.height, capped: fitted.capped };
  } finally {
    bitmap.close();
  }
}
