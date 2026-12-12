import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { TwoDevicesDemo } from "../components/demos/TwoDevicesDemo";
import { HowItWorks } from "../components/marketing/HowItWorks";
import { ClosingCta, Hero, Landing } from "../components/marketing/Landing";
import { SNIPPETS } from "../components/marketing/snippets";
import { Story } from "../components/marketing/Story";
import { SyncDiagram } from "../components/marketing/SyncDiagram";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { highlight } from "../lib/highlight";

export const metadata: Metadata = {
  title: { absolute: "clientdb · Local reads and writes for Postgres apps" },
  alternates: { canonical: "/" },
};

export default async function Home() {
  const examples = await Promise.all(
    (Object.keys(SNIPPETS) as Array<keyof typeof SNIPPETS>).map(async (id) => {
      const { code, lang, ...step } = SNIPPETS[id];
      return { id, ...step, html: await highlight(code, lang) };
    }),
  );
  return (
    <Landing className={`${GeistSans.className} ${GeistMono.variable}`}>
      <SiteHeader />
      <main id="main">
        <Hero><TwoDevicesDemo /></Hero>
        <Story><SyncDiagram /></Story>
        <HowItWorks examples={examples} />
        <ClosingCta />
      </main>
      <SiteFooter />
    </Landing>
  );
}
