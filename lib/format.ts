export function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size < 0) return "0 B";
  if (size < 1024) return `${Math.round(size)} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function changeLabel(before: number, after: number): string {
  if (before <= 0) return "";
  const delta = Math.round((1 - after / before) * 100);
  if (delta > 0) return `lebih kecil ${delta}%`;
  if (delta < 0) return `lebih besar ${Math.abs(delta)}%`;
  return "ukuran sama";
}

export function stem(filename: string): string {
  const base = filename.split(/[/\\]/).pop() || "berkas";
  const stripped = base.replace(/\.[^.]+$/, "");
  return stripped || "berkas";
}

export function safeName(filename: string): string {
  const cleaned = filename.replace(/[\\/:*?"<>|]+/g, "_").replace(/^\.+/, "").trim();
  return cleaned || "berkas";
}

export function replaceExt(filename: string, extension: string): string {
  const ext = extension.startsWith(".") ? extension : `.${extension}`;
  return `${stem(filename)}${ext}`;
}

export function baseName(path: string): string {
  const parts = path.split(/[/\\]/).filter(Boolean);
  return parts[parts.length - 1] || "berkas";
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (/out of memory|allocation failed|array buffer allocation/i.test(error.message)) {
      return "File terlalu besar untuk diolah di memori browser.";
    }
    if (error.message) return error.message;
  }
  return "Terjadi kesalahan saat memproses file.";
}

export function downloadBytes(name: string, bytes: Uint8Array, mime: string) {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeName(name);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
