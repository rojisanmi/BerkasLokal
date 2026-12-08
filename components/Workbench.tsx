"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { changeLabel, downloadBytes, errorMessage, formatBytes } from "@/lib/format";
import { sizeFromHeight, sizeFromMaxEdge, sizeFromPercent, sizeFromWidth } from "@/lib/image/dimensions";
import { COMPARE_SLUGS, defaultOptions, type ToolOptions } from "@/lib/options";
import { inspectZip, runTool, takeZipAll, takeZipEntry } from "@/lib/run-tool";
import { acceptAttr, acceptLabel, fileAllowed, getTool, rejectReason } from "@/lib/tools/registry";
import type { LocalFile, PageSlot, ZipEntryInfo } from "@/lib/types";

const control =
  "h-10 w-full rounded-xl border border-line bg-card px-3 text-sm outline-none transition focus:border-teal";

function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function Workbench({ slug }: { slug: string }) {
  const tool = getTool(slug);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [options, setOptions] = useState<ToolOptions>(() => ({
    ...defaultOptions,
    level: slug === "kompres-zip" ? 9 : 6,
    quality: slug === "kompres-gambar" ? 0.75 : 0.7,
  }));
  const [slots, setSlots] = useState<PageSlot[]>([]);
  const [zipState, setZipState] = useState<{ fileId: string; entries: ZipEntryInfo[]; done: boolean } | null>(null);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof runTool>> | null>(null);
  const [copied, setCopied] = useState(false);
  const [busyEntry, setBusyEntry] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [percent, setPercent] = useState(80);
  const [edge, setEdge] = useState(1920);
  const inputRef = useRef<HTMLInputElement>(null);
  const edgeEdited = useRef(false);
  const source = files[0];
  const isZipInspectTool = slug === "ekstrak-zip" || slug === "kompres-zip";
  const activeSlots = slug === "atur-halaman" && source ? slots.filter((slot) => slot.id.startsWith(`${source.id}-`)) : [];
  const entries = source && isZipInspectTool && zipState?.fileId === source.id ? zipState.entries : [];
  const inspecting = Boolean(source && isZipInspectTool && (zipState?.fileId !== source.id || !zipState.done));

  const extractedText = useMemo(() => {
    if (slug !== "ekstrak-teks" || !result?.files[0]) return null;
    return new TextDecoder().decode(result.files[0].bytes);
  }, [slug, result]);

  function updateFiles(updater: (current: LocalFile[]) => LocalFile[]) {
    setFiles(updater);
    setResult(null);
    setCopied(false);
  }

  function updateSlots(updater: (current: PageSlot[]) => PageSlot[]) {
    setSlots(updater);
    setResult(null);
  }

  function patchOptions(patch: Partial<ToolOptions>) {
    setOptions((current) => ({ ...current, ...patch }));
    setResult(null);
    setCopied(false);
  }

  useEffect(() => {
    if (slug !== "atur-halaman" || !source) return;
    const buffer = source.buffer;
    const id = source.id;
    let cancel = false;
    (async () => {
      try {
        const { PDFDocument } = await import("pdf-lib");
        const doc = await PDFDocument.load(buffer.slice(0));
        if (doc.isEncrypted) throw new Error("PDF ini terkunci sandi. BerkasLokal belum bisa membuka PDF ber-sandi.");
        if (!cancel) {
          setSlots(Array.from({ length: doc.getPageCount() }, (_, index) => ({ id: `${id}-${index}`, index, rotation: 0 })));
        }
      } catch (cause) {
        if (!cancel) setError(errorMessage(cause));
      }
    })();
    return () => {
      cancel = true;
    };
  }, [slug, source]);

  useEffect(() => {
    if (!source || !isZipInspectTool) return;
    edgeEdited.current = false;
    let cancel = false;
    const fileId = source.id;
    inspectZip(source, slug === "kompres-zip")
      .then((listed) => {
        if (cancel) return;
        setZipState({ fileId, entries: listed, done: true });
        const longest = listed.reduce((max, entry) => Math.max(max, entry.width ?? 0, entry.height ?? 0), 0);
        if (slug === "kompres-zip" && longest > 0 && !edgeEdited.current) {
          setOptions((current) => ({ ...current, maxEdge: longest }));
        }
      })
      .catch((cause) => {
        if (cancel) return;
        setZipState({ fileId, entries: [], done: true });
        setError(errorMessage(cause));
      });
    return () => {
      cancel = true;
    };
  }, [slug, source, isZipInspectTool]);

  if (!tool) return null;

  async function addFiles(list: FileList | File[]) {
    if (!tool) return;
    const incoming = [...list];
    const skipped = incoming.map((file) => rejectReason(file, tool.accept)).filter((reason): reason is string => Boolean(reason));
    const accepted = incoming.filter((file) => fileAllowed(file, tool.accept));
    setNotice(skipped.length ? skipped.join(" ") : null);
    if (accepted.length === 0) return;
    const chosen = tool.multiple ? accepted : accepted.slice(0, 1);
    const next: LocalFile[] = [];
    for (const file of chosen) {
      const buffer = await file.arrayBuffer();
      const item: LocalFile = {
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
        buffer,
        lockAspect: true,
      };
      if (tool.accept === "image") {
        try {
          const bitmap = await createImageBitmap(file);
          item.width = bitmap.width;
          item.height = bitmap.height;
          item.targetWidth = bitmap.width;
          item.targetHeight = bitmap.height;
          bitmap.close();
        } catch {
          setError(`${file.name} tidak bisa dibaca sebagai gambar.`);
          continue;
        }
      }
      next.push(item);
    }
    setFiles((current) => (tool.multiple ? [...current, ...next] : next));
    setError(null);
    setResult(null);
    setCopied(false);
  }

  function updateWidth(id: string, width: number) {
    updateFiles((current) =>
      current.map((file) => {
        if (file.id !== id || !file.width || !file.height) return file;
        if (file.lockAspect === false) return { ...file, targetWidth: Math.max(1, Math.round(width)) };
        const sized = sizeFromWidth(file.width, file.height, width);
        return { ...file, targetWidth: sized.width, targetHeight: sized.height };
      }),
    );
  }

  function updateHeight(id: string, height: number) {
    updateFiles((current) =>
      current.map((file) => {
        if (file.id !== id || !file.width || !file.height) return file;
        if (file.lockAspect === false) return { ...file, targetHeight: Math.max(1, Math.round(height)) };
        const sized = sizeFromHeight(file.width, file.height, height);
        return { ...file, targetWidth: sized.width, targetHeight: sized.height };
      }),
    );
  }

  const total = files.reduce((sum, file) => sum + file.size, 0);
  const needsTwo = slug === "gabung-pdf" && files.length < 2;
  const emptySlots = slug === "atur-halaman" && activeSlots.length === 0;
  const blankMark = slug === "watermark" && options.watermark.trim().length === 0;
  const hasTextInput = slug === "teks-ke-pdf" && options.textInput.trim().length > 0;
  const hasInput = files.length > 0 || hasTextInput;
  const canRun = hasInput && !working && !inspecting && !needsTwo && !emptySlots && !blankMark && slug !== "ekstrak-zip";

  async function process() {
    setWorking(true);
    setProgress(0.05);
    setLabel("Memproses");
    setError(null);
    setCopied(false);
    try {
      const outcome = await runTool({
        slug,
        files,
        options,
        slots: activeSlots,
        onProgress: (value, text) => {
          setProgress(value);
          setLabel(text);
        },
      });
      setResult(outcome);
      setProgress(1);
      setLabel("Selesai");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setWorking(false);
    }
  }

  async function downloadEntry(name: string) {
    if (!source) return;
    setBusyEntry(name);
    setError(null);
    try {
      const outcome = await takeZipEntry(source, name);
      const file = outcome.files[0];
      if (file) downloadBytes(file.name, file.bytes, file.mime);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusyEntry(null);
    }
  }

  async function downloadAll() {
    if (!source) return;
    setBusyEntry("*");
    setError(null);
    try {
      const outcome = await takeZipAll(source);
      const file = outcome.files[0];
      if (file) downloadBytes(file.name, file.bytes, file.mime);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusyEntry(null);
    }
  }

  async function copyExtracted() {
    if (!extractedText) return;
    try {
      await navigator.clipboard.writeText(extractedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Browser memblokir salin otomatis. Gunakan tombol Unduh untuk menyimpan .txt.");
    }
  }

  const imagesInZip = entries.filter((entry) => entry.image);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-teal">
        ← Semua alat
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-moss px-2.5 py-0.5 text-xs font-semibold text-teal-dark">
          Diproses lokal
        </span>
        <span className="text-xs text-muted">Format: {acceptLabel(tool.accept)}</span>
      </div>
      <h1 className="mt-2.5 font-display text-3xl tracking-tight text-ink sm:text-4xl">{tool.name}</h1>
      <p className="mt-2.5 text-base leading-relaxed text-muted">{tool.description}</p>
      {tool.warning ? (
        <p className="mt-4 rounded-2xl border border-clay/30 bg-[#fbf1ee] px-4 py-3 text-sm text-clay">{tool.warning}</p>
      ) : null}
      {total > 100 * 1024 * 1024 ? (
        <p className="mt-4 rounded-2xl border border-line bg-sand px-4 py-3 text-sm">
          Total file {formatBytes(total)}. Perangkat bisa kehabisan memori. Proses tetap bisa dicoba.
        </p>
      ) : null}

      <div
        className={`mt-7 rounded-3xl border-2 border-dashed px-6 py-11 text-center transition ${
          dragOver ? "border-teal bg-moss/80" : "border-line bg-card hover:border-teal/50"
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          if (event.dataTransfer.files.length) void addFiles(event.dataTransfer.files);
        }}
      >
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-moss text-teal-dark">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
        </div>
        <label className="inline-flex cursor-pointer rounded-full bg-teal px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-dark">
          Pilih file
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept={acceptAttr(tool.accept)}
            multiple={tool.multiple}
            onChange={(event) => {
              if (event.target.files) void addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        <p className="mt-2.5 text-sm text-muted">atau jatuhkan berkas di area ini</p>
      </div>
      {notice ? <p className="mt-3 text-sm text-clay">{notice}</p> : null}

      {files.length > 0 ? (
        <div className="mt-6 space-y-2.5">
          {files.map((file, index) => (
            <div key={file.id} className="rounded-2xl border border-line bg-card p-3.5">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{file.name}</p>
                  <p className="text-sm text-muted">
                    {formatBytes(file.size)}
                    {file.width && file.height ? ` · asli ${file.width} × ${file.height} px` : ""}
                  </p>
                </div>
                {tool.multiple ? (
                  <div className="flex gap-1">
                    <button type="button" className="rounded-lg px-2.5 py-1 text-sm hover:bg-sand" onClick={() => updateFiles((current) => moveItem(current, index, index - 1))}>Naik</button>
                    <button type="button" className="rounded-lg px-2.5 py-1 text-sm hover:bg-sand" onClick={() => updateFiles((current) => moveItem(current, index, index + 1))}>Turun</button>
                  </div>
                ) : null}
                <button type="button" className="rounded-lg px-2.5 py-1 text-sm text-clay hover:bg-sand" onClick={() => updateFiles((current) => current.filter((item) => item.id !== file.id))}>
                  Hapus
                </button>
              </div>
              {slug === "kompres-gambar" && file.width && file.height ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <label className="text-sm">
                    Lebar
                    <input aria-label={`Lebar ${file.name}`} className={`${control} mt-1`} type="number" min={1} value={file.targetWidth ?? file.width} onChange={(event) => updateWidth(file.id, Number(event.target.value))} />
                  </label>
                  <label className="text-sm">
                    Tinggi
                    <input aria-label={`Tinggi ${file.name}`} className={`${control} mt-1`} type="number" min={1} value={file.targetHeight ?? file.height} onChange={(event) => updateHeight(file.id, Number(event.target.value))} />
                  </label>
                  <button
                    type="button"
                    className="self-end rounded-xl border border-line bg-paper/60 px-3 py-2 text-sm font-medium transition hover:border-teal"
                    aria-pressed={file.lockAspect !== false}
                    onClick={() => updateFiles((current) => current.map((item) => item.id === file.id ? { ...item, lockAspect: item.lockAspect === false } : item))}
                  >
                    {file.lockAspect === false ? "Rasio bebas" : "Rasio terkunci"}
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {slug === "atur-halaman" && activeSlots.length > 0 ? (
        <div className="mt-6">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-muted">{activeSlots.length} halaman</p>
            <button
              type="button"
              className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium transition hover:border-teal"
              onClick={() =>
                updateSlots((current) =>
                  current.map((item) =>
                    item.id.startsWith(`${source?.id ?? ""}-`) ? { ...item, rotation: (item.rotation + 90) % 360 } : item,
                  ),
                )
              }
            >
              Putar semua +90°
            </button>
          </div>
          <div className="max-h-96 space-y-2 overflow-auto">
            {activeSlots.map((slot, index) => (
              <div key={slot.id} className="flex items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-2 text-sm">
                <span className="flex-1">Halaman {slot.index + 1}{slot.rotation ? ` · putar ${slot.rotation}°` : ""}</span>
                <button type="button" className="rounded-lg px-2 py-1 hover:bg-sand" onClick={() => updateSlots((current) => moveItem(current, index, index - 1))}>Naik</button>
                <button type="button" className="rounded-lg px-2 py-1 hover:bg-sand" onClick={() => updateSlots((current) => moveItem(current, index, index + 1))}>Turun</button>
                <button type="button" className="rounded-lg px-2 py-1 hover:bg-sand" onClick={() => updateSlots((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, rotation: (item.rotation + 90) % 360 } : item))}>Putar</button>
                <button type="button" className="rounded-lg px-2 py-1 text-clay hover:bg-sand" onClick={() => updateSlots((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Hapus</button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <section className="mt-6 grid gap-4 rounded-3xl border border-line bg-sand/55 p-5 sm:grid-cols-2">
        {slug === "pisah-pdf" ? (
          <>
            <label className="text-sm sm:col-span-2">
              Cara pisah
              <select className={`${control} mt-1`} value={options.splitMode} onChange={(event) => patchOptions({ splitMode: event.target.value as ToolOptions["splitMode"] })}>
                <option value="setiap">Setiap halaman jadi file sendiri</option>
                <option value="ekstrak">Ekstrak jadi satu PDF</option>
                <option value="kelompok">Tiap kelompok jadi file sendiri</option>
              </select>
            </label>
            {options.splitMode !== "setiap" ? (
              <label className="text-sm sm:col-span-2">
                Halaman
                <input className={`${control} mt-1`} value={options.range} placeholder={options.splitMode === "kelompok" ? "1-3, 5" : "1-3, 5 atau kosongkan untuk semua"} onChange={(event) => patchOptions({ range: event.target.value })} />
              </label>
            ) : null}
          </>
        ) : null}
        {slug === "kompres-pdf" ? (
          <>
            <label className="text-sm sm:col-span-2">
              Mode
              <select className={`${control} mt-1`} value={options.compressMode} onChange={(event) => patchOptions({ compressMode: event.target.value as ToolOptions["compressMode"] })}>
                <option value="ringan">Ringan — buang metadata, teks tetap</option>
                <option value="kuat">Kuat — halaman jadi JPEG</option>
              </select>
            </label>
            {options.compressMode === "kuat" ? (
              <>
                <label className="text-sm">Ketajaman (DPI)
                  <select className={`${control} mt-1`} value={options.dpi} onChange={(event) => patchOptions({ dpi: Number(event.target.value) })}>
                    {[72, 100, 120, 150, 200].map((dpi) => <option key={dpi} value={dpi}>{dpi}</option>)}
                  </select>
                </label>
                <label className="text-sm">Kualitas JPEG {Math.round(options.quality * 100)}
                  <input className="mt-3 w-full accent-teal" type="range" min={40} max={90} value={Math.round(options.quality * 100)} onChange={(event) => patchOptions({ quality: Number(event.target.value) / 100 })} />
                </label>
              </>
            ) : <p className="text-sm text-muted sm:col-span-2">Mode ringan sering hanya menurunkan ukuran sedikit.</p>}
          </>
        ) : null}
        {slug === "pdf-ke-gambar" ? (
          <>
            <label className="text-sm">Format
              <select className={`${control} mt-1`} value={options.pdfImageFormat} onChange={(event) => patchOptions({ pdfImageFormat: event.target.value as ToolOptions["pdfImageFormat"] })}>
                <option value="jpeg">JPG</option>
                <option value="png">PNG</option>
              </select>
            </label>
            <label className="text-sm">Skala
              <select className={`${control} mt-1`} value={options.dpi} onChange={(event) => patchOptions({ dpi: Number(event.target.value) })}>
                <option value={72}>72 DPI</option>
                <option value={144}>144 DPI</option>
                <option value={216}>216 DPI</option>
              </select>
            </label>
            <label className="text-sm sm:col-span-2">Halaman
              <input className={`${control} mt-1`} value={options.range} placeholder="Kosongkan untuk semua, atau 1-3, 5" onChange={(event) => patchOptions({ range: event.target.value })} />
            </label>
          </>
        ) : null}
        {slug === "gambar-ke-pdf" ? (
          <>
            <label className="text-sm">Halaman
              <select className={`${control} mt-1`} value={options.pageMode} onChange={(event) => patchOptions({ pageMode: event.target.value as ToolOptions["pageMode"] })}>
                <option value="asli">Ikuti ukuran gambar</option>
                <option value="a4">Muat di A4</option>
              </select>
            </label>
            <label className="text-sm">Hasil
              <select className={`${control} mt-1`} value={options.imageOutput} onChange={(event) => patchOptions({ imageOutput: event.target.value as ToolOptions["imageOutput"] })}>
                <option value="satu">Satu PDF</option>
                <option value="masing">Satu PDF per gambar</option>
              </select>
            </label>
          </>
        ) : null}
        {slug === "teks-ke-pdf" ? (
          <>
            <label className="text-sm">Ukuran kertas
              <select className={`${control} mt-1`} value={options.paperSize} onChange={(event) => patchOptions({ paperSize: event.target.value as ToolOptions["paperSize"] })}>
                <option value="a4">A4</option>
                <option value="letter">Letter</option>
              </select>
            </label>
            <label className="text-sm">Ukuran font ({options.textFontSize} pt)
              <input className="mt-3 w-full accent-teal" type="range" min={9} max={18} value={options.textFontSize} onChange={(event) => patchOptions({ textFontSize: Number(event.target.value) })} />
            </label>
            {files.length === 0 ? (
              <label className="text-sm sm:col-span-2">
                Atau tulis / tempel teks langsung (mendukung # Judul dan - Daftar)
                <textarea
                  rows={6}
                  className="mt-1 w-full rounded-xl border border-line bg-card p-3 text-sm outline-none transition focus:border-teal"
                  placeholder={"# Judul Dokumen\n\nTulis catatan di sini...\n- Poin pertama\n- Poin kedua"}
                  value={options.textInput}
                  onChange={(event) => patchOptions({ textInput: event.target.value })}
                />
              </label>
            ) : (
              <p className="text-sm text-muted sm:col-span-2">Menggunakan isi teks dari file yang dipilih.</p>
            )}
          </>
        ) : null}
        {slug === "nomor-halaman" ? (
          <>
            <label className="text-sm">Posisi
              <select className={`${control} mt-1`} value={options.position} onChange={(event) => patchOptions({ position: event.target.value as ToolOptions["position"] })}>
                <option value="kiri">Kiri</option>
                <option value="tengah">Tengah</option>
                <option value="kanan">Kanan</option>
              </select>
            </label>
            <label className="text-sm">Mulai dari
              <input className={`${control} mt-1`} type="number" min={1} value={options.start} onChange={(event) => patchOptions({ start: Number(event.target.value) })} />
            </label>
          </>
        ) : null}
        {slug === "watermark" ? (
          <>
            <label className="text-sm sm:col-span-2">Teks
              <input className={`${control} mt-1`} value={options.watermark} onChange={(event) => patchOptions({ watermark: event.target.value })} />
            </label>
            <label className="text-sm">Ukuran
              <input className={`${control} mt-1`} type="number" min={12} max={96} value={options.fontSize} onChange={(event) => patchOptions({ fontSize: Number(event.target.value) })} />
            </label>
            <label className="text-sm">Opasitas {Math.round(options.opacity * 100)}%
              <input className="mt-3 w-full accent-teal" type="range" min={8} max={60} value={Math.round(options.opacity * 100)} onChange={(event) => patchOptions({ opacity: Number(event.target.value) / 100 })} />
            </label>
          </>
        ) : null}
        {slug === "kompres-gambar" ? (
          <>
            <label className="text-sm">Format
              <select className={`${control} mt-1`} value={options.imageFormat} onChange={(event) => patchOptions({ imageFormat: event.target.value as ToolOptions["imageFormat"] })}>
                <option value="jpeg">JPG</option>
                <option value="webp">WebP</option>
                <option value="png">PNG</option>
              </select>
            </label>
            <label className="text-sm">Kualitas {Math.round(options.quality * 100)}
              <input className="mt-3 w-full accent-teal" type="range" min={40} max={95} disabled={options.imageFormat === "png"} value={Math.round(options.quality * 100)} onChange={(event) => patchOptions({ quality: Number(event.target.value) / 100 })} />
            </label>
            <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
              <label className="text-sm">Persen dari asli
                <input className={`${control} mt-1 w-28`} type="number" min={1} max={100} value={percent} onChange={(event) => setPercent(Number(event.target.value))} />
              </label>
              <button type="button" className="rounded-full border border-line bg-card px-3.5 py-2 text-sm font-medium transition hover:border-teal" onClick={() => updateFiles((current) => current.map((file) => {
                if (!file.width || !file.height) return file;
                const sized = sizeFromPercent(file.width, file.height, percent);
                return { ...file, targetWidth: sized.width, targetHeight: sized.height };
              }))}>Terapkan</button>
              <label className="text-sm">Sisi terpanjang
                <input className={`${control} mt-1 w-32`} type="number" min={1} value={edge} onChange={(event) => setEdge(Number(event.target.value))} />
              </label>
              <button type="button" className="rounded-full border border-line bg-card px-3.5 py-2 text-sm font-medium transition hover:border-teal" onClick={() => updateFiles((current) => current.map((file) => {
                if (!file.width || !file.height) return file;
                const sized = sizeFromMaxEdge(file.width, file.height, edge);
                return { ...file, targetWidth: sized.width, targetHeight: sized.height };
              }))}>Terapkan</button>
            </div>
            <p className="text-sm text-muted sm:col-span-2">Angka lebar dan tinggi diisi dari gambar yang dijatuhkan. Metadata EXIF terhapus.</p>
          </>
        ) : null}
        {slug === "buat-zip" || slug === "kompres-zip" ? (
          <label className="text-sm sm:col-span-2">Level kompresi {options.level}
            <input className="mt-3 w-full accent-teal" type="range" min={0} max={9} value={options.level} onChange={(event) => patchOptions({ level: Number(event.target.value) })} />
          </label>
        ) : null}
        {slug === "kompres-zip" ? (
          <>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="accent-teal" checked={options.compressImages} onChange={(event) => patchOptions({ compressImages: event.target.checked })} />
              Kompres gambar di dalam ZIP
            </label>
            {options.compressImages ? (
              <>
                <label className="text-sm">Batas sisi terpanjang
                  <input className={`${control} mt-1`} type="number" min={1} value={options.maxEdge} onChange={(event) => {
                    edgeEdited.current = true;
                    patchOptions({ maxEdge: Number(event.target.value) });
                  }} />
                </label>
                <label className="text-sm">Kualitas JPEG {Math.round(options.quality * 100)}
                  <input className="mt-3 w-full accent-teal" type="range" min={40} max={90} value={Math.round(options.quality * 100)} onChange={(event) => patchOptions({ quality: Number(event.target.value) / 100 })} />
                </label>
              </>
            ) : null}
            <div className="text-sm text-muted sm:col-span-2">
              {inspecting ? "Membaca isi ZIP…" : imagesInZip.length ? `${imagesInZip.length} gambar. Yang terbesar dipakai sebagai nilai awal batas sisi.` : "Tidak ada gambar di arsip ini."}
              <ul className="mt-2 space-y-1">
                {imagesInZip.slice(0, 8).map((entry) => (
                  <li key={entry.name}>{entry.name}{entry.width && entry.height ? ` — ${entry.width} × ${entry.height}` : ""}</li>
                ))}
              </ul>
            </div>
          </>
        ) : null}
        {slug === "hapus-metadata" || slug === "gabung-pdf" || slug === "atur-halaman" || slug === "docx-ke-pdf" || slug === "ekstrak-teks" ? (
          <p className="text-sm text-muted sm:col-span-2">Tidak ada pengaturan tambahan. File tetap di perangkat ini.</p>
        ) : null}
      </section>

      {slug === "ekstrak-zip" ? (
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm text-muted">{inspecting ? "Membaca isi ZIP…" : `${entries.length} berkas`}</p>
            <button type="button" className="rounded-full bg-teal px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-dark disabled:opacity-50" disabled={!source || inspecting || entries.length === 0 || busyEntry !== null} onClick={() => void downloadAll()}>
              Unduh semua
            </button>
          </div>
          <div className="max-h-96 space-y-2 overflow-auto">
            {entries.map((entry) => (
              <div key={entry.name} className="flex items-center gap-3 rounded-xl border border-line bg-card px-3.5 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                <span className="text-muted">{formatBytes(entry.size)}</span>
                <button type="button" className="rounded-lg px-2.5 py-1 font-medium text-teal hover:bg-sand" disabled={busyEntry !== null} onClick={() => void downloadEntry(entry.name)}>
                  {busyEntry === entry.name ? "…" : "Unduh"}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <button type="button" className="mt-6 rounded-full bg-teal px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-dark disabled:opacity-50" disabled={!canRun} onClick={() => void process()}>
          {working ? "Memproses…" : tool.action}
        </button>
      )}
      {needsTwo ? <p className="mt-2 text-sm text-muted">Pilih minimal dua PDF.</p> : null}

      {working ? (
        <div className="mt-4" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-teal transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">{label}</p>
        </div>
      ) : null}
      {error ? <p className="mt-4 rounded-2xl border border-clay/30 bg-[#fbf1ee] px-4 py-3 text-sm text-clay">{error}</p> : null}
      {result?.files[0] ? (
        <div className="mt-6 rounded-3xl border border-teal/25 bg-moss/55 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-ink">{result.files[0].name}</p>
              {result.before != null && result.after != null && COMPARE_SLUGS.has(slug) ? (
                <p className="mt-1 text-sm text-muted">
                  {formatBytes(result.before)} → {formatBytes(result.after)}{" "}
                  <span className="font-semibold text-teal-dark">({changeLabel(result.before, result.after)})</span>
                </p>
              ) : (
                <p className="mt-1 text-sm text-muted">{formatBytes(result.files[0].bytes.byteLength)}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {extractedText ? (
                <button
                  type="button"
                  className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-ink transition hover:border-teal"
                  onClick={() => void copyExtracted()}
                >
                  {copied ? "Tersalin!" : "Salin teks"}
                </button>
              ) : null}
              <button
                type="button"
                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-teal-dark"
                onClick={() => downloadBytes(result.files[0].name, result.files[0].bytes, result.files[0].mime)}
              >
                Unduh
              </button>
            </div>
          </div>
          {result.note ? <p className="mt-3 text-sm text-ink/85">{result.note}</p> : null}
          {extractedText ? (
            <pre className="mt-4 max-h-64 overflow-auto whitespace-pre-wrap rounded-2xl border border-line bg-card p-3.5 text-xs leading-relaxed text-ink">
              {extractedText}
            </pre>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
