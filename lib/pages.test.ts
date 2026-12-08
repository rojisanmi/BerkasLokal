import { describe, expect, it } from "vitest";
import { parsePageGroups, parsePageRanges } from "./pages";

describe("parsePageRanges", () => {
  it("mengembalikan semua halaman bila kosong", () => {
    expect(parsePageRanges("  ", 3)).toEqual([1, 2, 3]);
  });

  it("mengikuti urutan yang ditulis dan membuang duplikat", () => {
    expect(parsePageRanges("5-3, 1, 1", 5)).toEqual([5, 4, 3, 1]);
  });

  it("menolak token dan halaman di luar jangkauan", () => {
    expect(() => parsePageRanges("1-2, foo", 4)).toThrow(/tidak dikenali/);
    expect(() => parsePageRanges("1-9", 3)).toThrow(/di luar/);
  });
});

describe("parsePageGroups", () => {
  it("memecah koma menjadi kelompok", () => {
    expect(parsePageGroups("1-3, 5", 6)).toEqual([
      [1, 2, 3],
      [5],
    ]);
  });
});
