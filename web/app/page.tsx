import type { Metadata } from "next";
import { BeforeAfter } from "../components/marketing/BeforeAfter";
import { ClosingCta } from "../components/marketing/ClosingCta";
import { Faq } from "../components/marketing/Faq";
import { Hero } from "../components/marketing/Hero";
import { HowItWorks } from "../components/marketing/HowItWorks";
import { Idea } from "../components/marketing/Idea";
import { Included } from "../components/marketing/Included";
import { Problem } from "../components/marketing/Problem";
import { SNIPPETS, type HighlightedSnippets, type SnippetName } from "../components/marketing/snippets";
import { TryIt } from "../components/marketing/TryIt";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { highlight } from "../lib/highlight";

export const metadata: Metadata = { alternates: { canonical: "/" } };

async function highlightSnippets(): Promise<HighlightedSnippets> {
  const entries = await Promise.all(
    (Object.keys(SNIPPETS) as SnippetName[]).map(async (name) => {
      const { code, lang, title } = SNIPPETS[name];
      return [name, { html: await highlight(code, lang), title, lang }] as const;
    }),
  );
  return Object.fromEntries(entries) as HighlightedSnippets;
}

export default async function Home() {
  const snippets = await highlightSnippets();
  return (
    <>
      <SiteHeader />
      <main id="main">
        <Hero />
        <Problem />
        <Idea />
        <HowItWorks snippets={snippets} />
        <BeforeAfter snippets={snippets} />
        <TryIt />
        <Included />
        <Faq />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  );
}
