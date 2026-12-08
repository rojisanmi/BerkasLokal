import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, Outfit } from "next/font/google";
import { Header } from "@/components/Header";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });

export const metadata: Metadata = {
  title: {
    default: "BerkasLokal — Alat PDF, Gambar & ZIP Privat di Browser",
    template: "%s — BerkasLokal",
  },
  description:
    "Gabung, pisah, kompres PDF, ubah ukuran gambar, dan kelola ZIP langsung di browser. File tidak pernah diunggah ke server.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${outfit.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Header />
        <div className="flex-1">{children}</div>
        <footer className="border-t border-line bg-card/50 px-4 py-7 text-center text-sm text-muted">
          <p>
            <span className="font-medium text-ink">BerkasLokal</span> memproses seluruh file di perangkatmu — tanpa unggahan ke server.{" "}
            <Link href="/tentang" className="font-medium text-teal underline-offset-4 hover:underline">
              Tentang privasi & batas alat
            </Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
