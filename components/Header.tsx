"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { tools } from "@/lib/tools/registry";

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0F6E5B" />
      <path d="M18 14C18 12.8954 18.8954 12 20 12H36L46 22V50C46 51.1046 45.1046 52 44 52H20C18.8954 52 18 51.1046 18 50V14Z" fill="#FFFDF8" />
      <path d="M36 12L46 22H38C36.8954 22 36 21.1046 36 20V12Z" fill="#BFE2D6" />
      <circle cx="44" cy="44" r="10" fill="#0A5244" />
      <path d="M40.5 44.3L42.8 46.6L47.8 41.6" stroke="#FFFDF8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Header() {
  const pathname = usePathname();
  const [menu, setMenu] = useState<{ kind: "convert" | "mobile"; path: string } | null>(null);
  const convertRef = useRef<HTMLDivElement>(null);
  const open = menu?.path === pathname ? menu.kind : null;
  const main = tools.filter((tool) => tool.nav);
  const toPdf = tools.filter((tool) => tool.convert === "ke");
  const fromPdf = tools.filter((tool) => tool.convert === "dari");

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (open === "convert" && convertRef.current && !convertRef.current.contains(event.target as Node)) {
        setMenu(null);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const toggle = (kind: "convert" | "mobile") =>
    setMenu((current) => (current?.path === pathname && current.kind === kind ? null : { kind, path: pathname }));

  const linkClass = (href: string) =>
    `rounded-full px-3.5 py-2 text-sm font-medium transition ${
      pathname === href ? "bg-moss text-teal-dark" : "text-ink/85 hover:bg-sand hover:text-ink"
    }`;

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Mark />
          <span className="font-display text-xl tracking-tight text-ink">BerkasLokal</span>
          <span className="hidden rounded-full bg-moss px-2 py-0.5 text-[11px] font-semibold text-teal-dark sm:inline-flex">
            Privat
          </span>
        </Link>
        <nav className="ml-auto hidden items-center gap-1 md:flex">
          {main.map((tool) => (
            <Link key={tool.slug} href={`/tools/${tool.slug}`} className={linkClass(`/tools/${tool.slug}`)}>
              {tool.name}
            </Link>
          ))}
          <div ref={convertRef} className="relative">
            <button
              type="button"
              className={`rounded-full px-3.5 py-2 text-sm font-medium transition ${
                open === "convert" ? "bg-sand text-ink" : "text-ink/85 hover:bg-sand hover:text-ink"
              }`}
              aria-expanded={open === "convert"}
              onClick={() => toggle("convert")}
            >
              Konversi
            </button>
            {open === "convert" ? (
              <div className="absolute right-0 mt-2 w-[28rem] rounded-2xl border border-line bg-card p-4 shadow-xl">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="px-2 text-xs font-semibold tracking-wider text-muted">KE PDF</p>
                    <div className="mt-2 grid gap-1">
                      {toPdf.map((tool) => (
                        <Link
                          key={tool.slug}
                          href={`/tools/${tool.slug}`}
                          onClick={() => setMenu(null)}
                          className={`rounded-lg px-2 py-1.5 text-sm transition hover:bg-sand ${
                            pathname === `/tools/${tool.slug}` ? "bg-moss font-medium text-teal-dark" : ""
                          }`}
                        >
                          {tool.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="px-2 text-xs font-semibold tracking-wider text-muted">DARI PDF</p>
                    <div className="mt-2 grid gap-1">
                      {fromPdf.map((tool) => (
                        <Link
                          key={tool.slug}
                          href={`/tools/${tool.slug}`}
                          onClick={() => setMenu(null)}
                          className={`rounded-lg px-2 py-1.5 text-sm transition hover:bg-sand ${
                            pathname === `/tools/${tool.slug}` ? "bg-moss font-medium text-teal-dark" : ""
                          }`}
                        >
                          {tool.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
          <Link href="/tentang" className={linkClass("/tentang")}>
            Tentang
          </Link>
        </nav>
        <button
          type="button"
          className="ml-auto rounded-full border border-line bg-card px-3.5 py-1.5 text-sm font-medium md:hidden"
          aria-expanded={open === "mobile"}
          onClick={() => toggle("mobile")}
        >
          {open === "mobile" ? "Tutup" : "Menu"}
        </button>
      </div>
      {open === "mobile" ? (
        <div className="max-h-[75vh] overflow-y-auto border-t border-line bg-card px-4 py-3 md:hidden">
          <div className="grid gap-1">
            <Link href="/" onClick={() => setMenu(null)} className="rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-sand">
              Semua alat
            </Link>
            {tools.map((tool) => (
              <Link
                key={tool.slug}
                href={`/tools/${tool.slug}`}
                onClick={() => setMenu(null)}
                className={`rounded-lg px-2.5 py-2 text-sm hover:bg-sand ${
                  pathname === `/tools/${tool.slug}` ? "bg-moss font-medium text-teal-dark" : ""
                }`}
              >
                {tool.name}
              </Link>
            ))}
            <Link href="/tentang" onClick={() => setMenu(null)} className="rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-sand">
              Tentang Privasi
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
