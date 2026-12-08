export type ToolOptions = {
  splitMode: "setiap" | "ekstrak" | "kelompok";
  range: string;
  compressMode: "ringan" | "kuat";
  dpi: number;
  quality: number;
  imageFormat: "jpeg" | "webp" | "png";
  pdfImageFormat: "jpeg" | "png";
  pageMode: "asli" | "a4";
  imageOutput: "satu" | "masing";
  position: "kiri" | "tengah" | "kanan";
  start: number;
  fontSize: number;
  watermark: string;
  opacity: number;
  level: number;
  compressImages: boolean;
  maxEdge: number;
  paperSize: "a4" | "letter";
  textInput: string;
  textFontSize: number;
};

export const defaultOptions: ToolOptions = {
  splitMode: "setiap",
  range: "",
  compressMode: "ringan",
  dpi: 120,
  quality: 0.75,
  imageFormat: "jpeg",
  pdfImageFormat: "jpeg",
  pageMode: "asli",
  imageOutput: "satu",
  position: "tengah",
  start: 1,
  fontSize: 11,
  watermark: "RAHASIA",
  opacity: 0.18,
  level: 6,
  compressImages: false,
  maxEdge: 1920,
  paperSize: "a4",
  textInput: "",
  textFontSize: 11,
};

export const COMPARE_SLUGS = new Set(["kompres-pdf", "kompres-gambar", "kompres-zip", "hapus-metadata"]);
