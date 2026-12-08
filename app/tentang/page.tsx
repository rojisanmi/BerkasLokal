import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tentang Privasi" };

export default function TentangPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold text-teal">Privasi & Arsitektur</p>
      <h1 className="mt-2 font-display text-3xl sm:text-4xl">BerkasLokal berjalan sepenuhnya di browser kamu.</h1>
      <div className="mt-6 space-y-4 text-base leading-relaxed text-ink/90">
        <p>
          Alat PDF, gambar, teks, dan ZIP di situs ini tidak mengirim file ke server mana pun. Tidak ada akun, pelacakan
          isi dokumen, atau penyimpanan cloud. Setelah selesai diunduh, tautan objek sementara di memori tab langsung dicabut.
        </p>
        <p>
          Kapasitas pemrosesan bergantung pada RAM perangkatmu. Di atas sekitar 100 MB akan muncul peringatan, dan proses
          dibatalkan dengan aman bila alokasi memori browser tidak mencukupi.
        </p>
      </div>
      <h2 className="mt-10 font-display text-2xl">Batas yang sengaja dijaga</h2>
      <ul className="mt-4 list-disc space-y-2.5 pl-5 text-ink/90">
        <li>PDF ber-sandi ditolak dengan pesan jelas. BerkasLokal tidak membuka dokumen terenkripsi.</li>
        <li>Kompres PDF mode kuat merender tiap halaman menjadi JPEG agar ukuran turun drastis; teks tidak bisa diseleksi lagi.</li>
        <li>Kompres PDF mode ringan membuang metadata dan menyimpan ulang struktur; ukuran sering hanya turun sedikit.</li>
        <li>DOCX ke PDF menyederhanakan tata letak di browser dan hasilnya tidak setara Microsoft Word.</li>
        <li>PDF ke Word, PowerPoint, atau Excel tidak tersedia karena memerlukan mesin konversi di sisi server.</li>
        <li>Metadata EXIF (lokasi, kamera) otomatis terhapus ketika gambar digambar ulang pada fitur Kompres gambar.</li>
      </ul>
      <h2 className="mt-10 font-display text-2xl">Deploy</h2>
      <p className="mt-4 leading-relaxed text-ink/90">
        Impor repositori ini dari GitHub ke Vercel. Framework Next.js terdeteksi otomatis tanpa environment secret,
        tanpa database, dan tanpa API route yang menerima unggahan berkas.
      </p>
    </main>
  );
}
