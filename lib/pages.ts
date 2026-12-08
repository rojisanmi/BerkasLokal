function pushRange(found: number[], seen: Set<number>, start: number, end: number, pageCount: number, label: string) {
  if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
    throw new Error(`Halaman ${label} di luar 1–${pageCount}.`);
  }
  const step = start <= end ? 1 : -1;
  for (let page = start; step > 0 ? page <= end : page >= end; page += step) {
    if (!seen.has(page)) {
      seen.add(page);
      found.push(page);
    }
  }
}

export function parsePageRanges(spec: string, pageCount: number): number[] {
  const trimmed = spec.trim();
  if (!trimmed) return Array.from({ length: pageCount }, (_, index) => index + 1);
  const found: number[] = [];
  const seen = new Set<number>();
  for (const raw of trimmed.split(",")) {
    const part = raw.trim();
    if (!part) continue;
    const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
    const single = part.match(/^(\d+)$/);
    if (!range && !single) {
      throw new Error(`Rentang tidak dikenali: "${part}". Contoh: 1-3, 5.`);
    }
    const start = Number((range ?? single)![1]);
    const end = Number(range ? range[2] : single![1]);
    pushRange(found, seen, start, end, pageCount, part);
  }
  if (found.length === 0) throw new Error("Rentang halaman kosong.");
  return found;
}

export function parsePageGroups(spec: string, pageCount: number): number[][] {
  const trimmed = spec.trim();
  if (!trimmed) throw new Error("Isi kelompok halaman. Contoh: 1-3, 5.");
  const groups: number[][] = [];
  for (const raw of trimmed.split(",")) {
    const part = raw.trim();
    if (!part) continue;
    groups.push(parsePageRanges(part, pageCount));
  }
  if (groups.length === 0) throw new Error("Kelompok halaman kosong.");
  return groups;
}
