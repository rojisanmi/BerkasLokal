import { unzipSync, zipSync, type Zippable } from "fflate";
import { baseName } from "../format";

const MAX_BYTES = 500 * 1024 * 1024;
const MAX_ENTRIES = 4000;

export function clampLevel(level: number): 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 {
  const next = Math.round(level);
  if (!Number.isFinite(next)) return 6;
  return Math.min(9, Math.max(0, next)) as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
}

function uniqueKey(map: Zippable, name: string): string {
  if (!(name in map)) return name;
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let index = 2;
  while (`${stem}-${index}${ext}` in map) index += 1;
  return `${stem}-${index}${ext}`;
}

export function zipNamed(files: { name: string; bytes: Uint8Array }[], level = 6): Uint8Array {
  const input: Zippable = {};
  const packed = clampLevel(level);
  for (const file of files) {
    const name = uniqueKey(input, file.name.replace(/^\/+/, "") || "berkas");
    input[name] = [file.bytes, { level: packed }];
  }
  return zipSync(input);
}

export function readZip(bytes: Uint8Array): { name: string; data: Uint8Array }[] {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    throw new Error("File ini bukan ZIP yang valid, atau arsipnya rusak.");
  }
  let total = 0;
  const files: { name: string; data: Uint8Array }[] = [];
  for (const [name, data] of Object.entries(entries)) {
    total += data.length;
    if (total > MAX_BYTES) {
      throw new Error("Isi ZIP terlalu besar untuk diproses di memori browser (batas 500 MB).");
    }
    if (name.endsWith("/")) continue;
    files.push({ name, data });
  }
  if (files.length > MAX_ENTRIES) throw new Error("ZIP ini berisi terlalu banyak berkas.");
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

export function listZip(bytes: Uint8Array): { name: string; size: number }[] {
  return readZip(bytes).map((entry) => ({ name: entry.name, size: entry.data.length }));
}

export function zipEntryName(name: string): string {
  return baseName(name);
}

export const IMAGE_EXT = /\.(jpe?g|png|webp|gif)$/i;
