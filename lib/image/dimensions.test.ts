import { describe, expect, it } from "vitest";
import { capArea, sizeFromMaxEdge, sizeFromPercent, sizeFromWidth } from "./dimensions";

describe("dimensi gambar", () => {
  it("menurunkan tinggi mengikuti lebar asli", () => {
    expect(sizeFromWidth(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 });
  });

  it("tidak membesarkan gambar yang sudah di bawah batas sisi", () => {
    expect(sizeFromMaxEdge(100, 50, 800)).toEqual({ width: 100, height: 50 });
    expect(sizeFromMaxEdge(1000, 500, 800)).toEqual({ width: 800, height: 400 });
  });

  it("menghitung persen dari ukuran asli", () => {
    expect(sizeFromPercent(200, 100, 50)).toEqual({ width: 100, height: 50 });
  });

  it("membatasi luas piksel", () => {
    const capped = capArea(8000, 8000, 1_000_000);
    expect(capped.capped).toBe(true);
    expect(capped.width * capped.height).toBeLessThanOrEqual(1_000_000 + 8000);
  });
});
