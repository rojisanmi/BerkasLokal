"use client";

import Link from "next/link";
import { useState } from "react";
import { categories, tools, toolsIn, type Category, type ToolDef } from "@/lib/tools/registry";

const mark: Record<Category, string> = {
  pdf: "PDF",
  konversi: "KONVERSI",
  gambar: "GAMBAR",
  zip: "ZIP",
};

function ToolCard({ tool }: { tool: ToolDef }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group flex flex-col rounded-2xl border border-line bg-card p-5 transition hover:-translate-y-0.5 hover:border-teal hover:shadow-sm"
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex rounded-md bg-moss px-2 py-0.5 text-[11px] font-semibold tracking-wider text-teal-dark">
          {mark[tool.category]}
        </span>
        <span className="text-xs font-medium text-muted transition group-hover:translate-x-0.5 group-hover:text-teal">
          Buka →
        </span>
      </div>
      <h3 className="mt-3.5 text-base font-semibold text-ink">{tool.name}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{tool.short}</p>
    </Link>
  );
}

export function ToolGrid() {
  const [selected, setSelected] = useState<Category | "semua">("semua");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const visibleCategories = selected === "semua" ? categories : categories.filter((category) => category.id === selected);
  const filteredTools = needle
    ? tools.filter((tool) => {
        if (selected !== "semua" && tool.category !== selected) return false;
        return (
          tool.name.toLowerCase().includes(needle) ||
          tool.short.toLowerCase().includes(needle) ||
          tool.slug.toLowerCase().includes(needle)
        );
      })
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 pb-16 sm:px-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card/85 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelected("semua")}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              selected === "semua" ? "bg-teal text-white" : "text-muted hover:bg-sand hover:text-ink"
            }`}
          >
            Semua ({tools.length})
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setSelected(category.id)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                selected === category.id ? "bg-teal text-white" : "text-muted hover:bg-sand hover:text-ink"
              }`}
            >
              {category.title}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Cari alat"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari alat (mis. kompres, zip, teks)…"
          className="h-9 w-full rounded-full border border-line bg-paper/70 px-4 text-sm outline-none transition focus:border-teal sm:w-64"
        />
      </div>

      {filteredTools ? (
        <section>
          <p className="mb-4 text-sm text-muted">
            {filteredTools.length} alat cocok untuk &ldquo;{query.trim()}&rdquo;
          </p>
          {filteredTools.length > 0 ? (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredTools.map((tool) => (
                <ToolCard key={tool.slug} tool={tool} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-card p-8 text-center text-sm text-muted">
              Tidak ada alat yang cocok. Coba kata kunci lain seperti <span className="font-medium text-ink">pdf</span>,{" "}
              <span className="font-medium text-ink">gambar</span>, atau <span className="font-medium text-ink">zip</span>.
            </div>
          )}
        </section>
      ) : (
        visibleCategories.map((category) => (
          <section key={category.id}>
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl text-ink">{category.title}</h2>
                <p className="mt-0.5 text-sm text-muted">{category.blurb}</p>
              </div>
              <span className="text-xs font-medium text-muted">{toolsIn(category.id).length} alat</span>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {toolsIn(category.id).map((tool) => (
                <ToolCard key={tool.slug} tool={tool} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
