import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { addPageNumbers, addWatermark, extractPages, imagesToPdf, mergePdfs, organizePdf, resaveLight } from "./edit";
import { textToPdf } from "./text-to-pdf";

const PNG = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
);

async function makePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) doc.addPage([120, 200]);
  return doc.save();
}

describe("pdf edit", () => {
  it("menggabung dan mengekstrak halaman", async () => {
    const merged = await mergePdfs([await makePdf(1), await makePdf(2)]);
    const doc = await PDFDocument.load(merged);
    expect(doc.getPageCount()).toBe(3);
    const extracted = await extractPages(merged, [3, 1]);
    expect((await PDFDocument.load(extracted)).getPageCount()).toBe(2);
  });

  it("membalik urutan dan memutar halaman", async () => {
    const source = await makePdf(2);
    const out = await organizePdf(source, [
      { index: 1, rotation: 90 },
      { index: 0, rotation: 0 },
    ]);
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getPage(0).getRotation().angle).toBe(90);
  });

  it("menyimpan ulang, menambah nomor, dan watermark", async () => {
    const source = await makePdf(2);
    expect((await PDFDocument.load(await resaveLight(source))).getPageCount()).toBe(2);
    expect((await PDFDocument.load(await addPageNumbers(source, { position: "tengah", start: 1, size: 11 }))).getPageCount()).toBe(2);
    expect((await PDFDocument.load(await addWatermark(source, { text: "RAHASIA", opacity: 0.2, size: 24 }))).getPageCount()).toBe(2);
  });

  it("membuat PDF dari PNG", async () => {
    const [pdf] = await imagesToPdf([{ bytes: PNG, kind: "png" }], "asli", false);
    const doc = await PDFDocument.load(pdf);
    expect(doc.getPageCount()).toBe(1);
  });

  it("membuat PDF dari teks dan markdown sederhana", async () => {
    const pdf = await textToPdf("# Judul\n\nParagraf pembuka.\n- Butir satu\n- Butir dua", { pageSize: "a4", fontSize: 11 });
    const doc = await PDFDocument.load(pdf);
    expect(doc.getPageCount()).toBe(1);
  });
});
