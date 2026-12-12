import type { Metadata } from "next";
import { spawnSync } from "node:child_process";
import { notFound } from "next/navigation";
import { DocArticle } from "../../../components/docs/DocArticle";
import { allSlugs, getDoc, getNeighbours, pageMarkdown } from "../../../lib/docs";
import { renderMdx } from "../../../lib/mdx";

interface PageProps {
  params: Promise<{ slug?: string[] }>;
}

export const dynamicParams = false;

// Keep edits on the branch the reader is viewing, including local previews.
const sourceRef = process.env.VERCEL_GIT_COMMIT_REF || process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME
  || spawnSync("git", ["branch", "--show-current"], { encoding: "utf8" }).stdout?.trim() || "HEAD";

export function generateStaticParams() {
  return allSlugs().map((slug) => ({ slug: slug ? slug.split("/") : [] }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const doc = getDoc((await params).slug?.join("/") ?? "");
  if (!doc) return {};
  return {
    title: doc.slug ? doc.title : "Documentation",
    description: doc.description,
    alternates: { canonical: doc.slug ? `/docs/${doc.slug}` : "/docs" },
  };
}

export default async function DocPage({ params }: PageProps) {
  const slug = (await params).slug?.join("/") ?? "";
  const doc = getDoc(slug);
  if (!doc) notFound();
  const { prev, next } = getNeighbours(slug);
  const content = await renderMdx(doc.source, slug);
  return (
    <DocArticle
      title={doc.title}
      description={doc.description}
      section={doc.section}
      headings={doc.headings}
      editPath={`${sourceRef}/web/content/docs/${doc.file}`}
      markdown={pageMarkdown(doc)}
      prev={prev}
      next={next}
    >
      {content}
    </DocArticle>
  );
}
