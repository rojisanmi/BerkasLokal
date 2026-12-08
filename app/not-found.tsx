import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="font-display text-3xl">Alat tidak ditemukan</h1>
      <Link href="/" className="mt-6 inline-block font-medium text-teal">
        Kembali ke semua alat
      </Link>
    </main>
  );
}
