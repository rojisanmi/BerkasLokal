export type AcceptKind = "pdf" | "image" | "zip" | "docx" | "text" | "any";
export type Category = "pdf" | "konversi" | "gambar" | "zip";

export type ToolDef = {
  slug: string;
  name: string;
  short: string;
  description: string;
  category: Category;
  accept: AcceptKind;
  multiple: boolean;
  action: string;
  warning?: string;
  nav?: boolean;
  convert?: "ke" | "dari";
};

export const categories: { id: Category; title: string; blurb: string }[] = [
  { id: "pdf", title: "PDF", blurb: "Gabung, pisah, rapikan, dan kecilkan." },
  { id: "konversi", title: "Konversi", blurb: "Gambar, teks, dan DOCX seadanya." },
  { id: "gambar", title: "Gambar", blurb: "Kecilkan file dan ubah ukuran piksel." },
  { id: "zip", title: "ZIP", blurb: "Kemas, buka, dan padatkan arsip." },
];

export const tools: ToolDef[] = [
  {
    slug: "gabung-pdf",
    name: "Gabung PDF",
    short: "Satukan beberapa PDF sesuai urutan yang kamu atur.",
    description: "Jatuhkan dua PDF atau lebih, ubah urutannya, lalu unduh satu dokumen.",
    category: "pdf",
    accept: "pdf",
    multiple: true,
    action: "Gabungkan",
    nav: true,
  },
  {
    slug: "pisah-pdf",
    name: "Pisah PDF",
    short: "Setiap halaman, satu rentang, atau beberapa kelompok.",
    description: "Pecah PDF per halaman, ekstrak halaman pilihan, atau simpan tiap kelompok sebagai file sendiri.",
    category: "pdf",
    accept: "pdf",
    multiple: false,
    action: "Pisahkan",
    nav: true,
  },
  {
    slug: "kompres-pdf",
    name: "Kompres PDF",
    short: "Mode ringan membuang metadata. Mode kuat merender ulang halaman.",
    description: "Pilih mode ringan bila teks harus tetap bisa diseleksi. Pilih mode kuat bila ukuran harus turun banyak.",
    category: "pdf",
    accept: "pdf",
    multiple: false,
    action: "Kompres",
    nav: true,
    warning: "Mode kuat mengubah setiap halaman menjadi gambar JPEG. Teks tidak bisa diseleksi atau dicari lagi.",
  },
  {
    slug: "atur-halaman",
    name: "Atur halaman",
    short: "Urutkan, putar, atau hapus halaman.",
    description: "Susun ulang halaman tanpa mengunggah PDF.",
    category: "pdf",
    accept: "pdf",
    multiple: false,
    action: "Terapkan",
  },
  {
    slug: "nomor-halaman",
    name: "Nomor halaman",
    short: "Tambahkan nomor di kiri, tengah, atau kanan.",
    description: "Nomor ditulis dengan font standar di bagian bawah halaman.",
    category: "pdf",
    accept: "pdf",
    multiple: false,
    action: "Tambahkan nomor",
  },
  {
    slug: "watermark",
    name: "Watermark",
    short: "Cap teks miring di setiap halaman.",
    description: "Teks watermark memakai huruf Latin. Karakter di luar itu diganti tanda tanya.",
    category: "pdf",
    accept: "pdf",
    multiple: false,
    action: "Pasang watermark",
  },
  {
    slug: "hapus-metadata",
    name: "Hapus metadata PDF",
    short: "Buang judul, penulis, subjek, dan kata kunci.",
    description: "PDF disalin ke dokumen baru. Stempel waktu bawaan bisa tetap ada.",
    category: "pdf",
    accept: "pdf",
    multiple: false,
    action: "Hapus metadata",
  },
  {
    slug: "gambar-ke-pdf",
    name: "Gambar ke PDF",
    short: "Satu PDF, atau satu PDF untuk tiap gambar.",
    description: "Halaman bisa mengikuti ukuran gambar, atau gambar diletakkan di tengah kertas A4.",
    category: "konversi",
    accept: "image",
    multiple: true,
    action: "Buat PDF",
    convert: "ke",
  },
  {
    slug: "docx-ke-pdf",
    name: "DOCX ke PDF",
    short: "Ubah Word menjadi PDF seadanya, di browser.",
    description: "Isi DOCX dibaca lalu digambar ulang. Ini bukan konversi Word yang setara.",
    category: "konversi",
    accept: "docx",
    multiple: false,
    action: "Ubah ke PDF",
    convert: "ke",
    warning: "Hasil tidak sama dengan Microsoft Word. Header, tabel rumit, dan sebagian gambar bisa hilang atau bergeser.",
  },
  {
    slug: "teks-ke-pdf",
    name: "Teks ke PDF",
    short: "Ubah catatan, file .txt, atau Markdown sederhana jadi PDF.",
    description: "Jatuhkan file teks/Markdown atau ketik langsung di bawah untuk dibuat menjadi PDF.",
    category: "konversi",
    accept: "text",
    multiple: false,
    action: "Buat PDF",
    convert: "ke",
  },
  {
    slug: "pdf-ke-gambar",
    name: "PDF ke gambar",
    short: "Simpan halaman pilihan sebagai JPG atau PNG.",
    description: "Beberapa halaman diunduh sebagai satu ZIP.",
    category: "konversi",
    accept: "pdf",
    multiple: false,
    action: "Ubah ke gambar",
    convert: "dari",
  },
  {
    slug: "ekstrak-teks",
    name: "Ekstrak teks",
    short: "Ambil teks dari PDF, bukan dari hasil pindaian.",
    description: "Teks tiap halaman disimpan sebagai file .txt.",
    category: "konversi",
    accept: "pdf",
    multiple: false,
    action: "Ekstrak teks",
    convert: "dari",
    warning: "PDF hasil pindaian biasanya tidak berisi teks yang bisa diekstrak.",
  },
  {
    slug: "kompres-gambar",
    name: "Kompres gambar",
    short: "Kualitas, format, dan ukuran piksel yang diisi dari gambar itu sendiri.",
    description: "Lebar dan tinggi terisi dari file yang kamu jatuhkan, lalu bisa diubah. Rasio tetap terkunci kecuali kamu membukanya.",
    category: "gambar",
    accept: "image",
    multiple: true,
    action: "Kompres gambar",
  },
  {
    slug: "buat-zip",
    name: "Buat ZIP",
    short: "Kemas banyak file dengan level kompresi 0–9.",
    description: "File tidak dikirim ke mana-mana. Arsip dibuat di browser.",
    category: "zip",
    accept: "any",
    multiple: true,
    action: "Buat ZIP",
  },
  {
    slug: "ekstrak-zip",
    name: "Ekstrak ZIP",
    short: "Lihat isi arsip, unduh satu berkas atau semuanya.",
    description: "Daftar isi dibaca di perangkatmu.",
    category: "zip",
    accept: "zip",
    multiple: false,
    action: "Ekstrak",
  },
  {
    slug: "kompres-zip",
    name: "Kompres ZIP",
    short: "Kemas ulang arsip, dan kecilkan gambar di dalamnya bila perlu.",
    description: "Setelah ZIP dibuka, ukuran gambar di dalamnya ditampilkan supaya batas sisi bisa diatur dari angka itu.",
    category: "zip",
    accept: "zip",
    multiple: false,
    action: "Kompres ulang",
  },
];

export function getTool(slug: string): ToolDef | undefined {
  return tools.find((tool) => tool.slug === slug);
}

export function toolsIn(category: Category): ToolDef[] {
  return tools.filter((tool) => tool.category === category);
}

export function acceptAttr(kind: AcceptKind): string | undefined {
  switch (kind) {
    case "pdf":
      return "application/pdf,.pdf";
    case "image":
      return "image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif";
    case "zip":
      return ".zip,application/zip";
    case "docx":
      return ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "text":
      return ".txt,.md,text/plain,text/markdown";
    default:
      return undefined;
  }
}

export function acceptLabel(kind: AcceptKind): string {
  switch (kind) {
    case "pdf":
      return "PDF (.pdf)";
    case "image":
      return "JPG, PNG, WebP, GIF";
    case "zip":
      return "Arsip ZIP (.zip)";
    case "docx":
      return "Word (.docx)";
    case "text":
      return "Teks atau Markdown (.txt, .md)";
    default:
      return "Semua jenis berkas";
  }
}

export function fileAllowed(file: File, kind: AcceptKind): boolean {
  const name = file.name.toLowerCase();
  if (kind === "any") return true;
  if (kind === "pdf") return name.endsWith(".pdf") || file.type === "application/pdf";
  if (kind === "zip") return name.endsWith(".zip");
  if (kind === "docx") return name.endsWith(".docx");
  if (kind === "text") return /\.(txt|md)$/i.test(name) || file.type.startsWith("text/");
  return /\.(jpe?g|png|webp|gif)$/.test(name);
}

export function rejectReason(file: File, kind: AcceptKind): string | null {
  if (fileAllowed(file, kind)) return null;
  if (kind === "image" && /\.heic$|\.heif$/i.test(file.name)) {
    return `${file.name} berformat HEIC. Ubah dulu ke JPG atau PNG.`;
  }
  return `${file.name} dilewati karena formatnya tidak sesuai.`;
}
