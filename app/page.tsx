import Link from "next/link";
import { ToolGrid } from "@/components/ToolGrid";

export default function Home() {
  return (
    <main>
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-12 sm:px-6 sm:pt-14">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-moss px-3 py-1 text-xs font-semibold tracking-wide text-teal-dark">
            <span className="h-1.5 w-1.5 rounded-full bg-teal" />
            Privat · 100% di browser
          </span>
          <h1 className="mt-4 font-display text-4xl leading-[1.15] tracking-tight text-ink sm:text-5xl">
            Olah PDF, gambar, dan ZIP tanpa mengunggah file.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
            Gabung, pisah, kompres PDF, ubah dimensi gambar sekaligus hapus EXIF, hingga kemas ulang ZIP. Semua berjalan di memori perangkatmu.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/tools/gabung-pdf"
              className="rounded-full bg-teal px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-dark"
            >
              Mulai Olah PDF
            </Link>
            <Link
              href="/tools/kompres-gambar"
              className="rounded-full border border-line bg-card px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-teal hover:text-teal-dark"
            >
              Kompres Gambar
            </Link>
          </div>
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {[
            ["Tidak pernah diunggah", "Semua berkas dibaca dan diolah lokal di tab browser ini."],
            ["Tanpa akun & kuota", "Tidak ada login, watermark paksaan, atau batas harian."],
            ["Siap di-host sendiri", "Deploy dari GitHub ke Vercel tanpa database atau secret."],
          ].map(([title, body]) => (
            <div key={title} className="rounded-2xl border border-line bg-card/85 px-4 py-3.5">
              <p className="text-sm font-semibold text-ink">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>
      <ToolGrid />
    </main>
  );
}
