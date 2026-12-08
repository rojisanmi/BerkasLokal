import { strFromU8, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { listZip, readZip, zipNamed } from "./archive";

describe("zip", () => {
  it("menyimpan dan membaca isi arsip", () => {
    const zipped = zipNamed([{ name: "folder/a.txt", bytes: strToU8("halo") }], 9);
    const entries = readZip(zipped);
    expect(entries).toHaveLength(1);
    expect(strFromU8(entries[0].data)).toBe("halo");
    expect(listZip(zipped)).toEqual([{ name: "folder/a.txt", size: 4 }]);
  });

  it("menolak file yang bukan zip", () => {
    expect(() => readZip(strToU8("bukan zip"))).toThrow(/bukan ZIP/);
  });

  it("memberi nama unik bila bentrok", () => {
    const zipped = zipNamed(
      [
        { name: "a.txt", bytes: strToU8("satu") },
        { name: "a.txt", bytes: strToU8("dua") },
      ],
      1,
    );
    const names = readZip(zipped).map((entry) => entry.name).sort();
    expect(names).toEqual(["a-2.txt", "a.txt"]);
  });
});
