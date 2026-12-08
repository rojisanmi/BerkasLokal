import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Workbench } from "@/components/Workbench";
import { getTool, tools } from "@/lib/tools/registry";

export function generateStaticParams() {
  return tools.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  return { title: tool?.name ?? "Alat" };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!getTool(slug)) notFound();
  return <Workbench key={slug} slug={slug} />;
}
