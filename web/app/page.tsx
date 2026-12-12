import "@fontsource-variable/instrument-sans";
import { ArrowRight, ArrowUpRight, BookOpen } from "lucide-react";
import type { Metadata, Viewport } from "next";
import { GitHubIcon } from "../components/GitHubIcon";
import { Api } from "../components/marketing/Api";
import styles from "../components/marketing/Landing.module.css";
import { Replica } from "../components/marketing/Replica";
import { GITHUB_URL, SITE_DESCRIPTION } from "../components/site";

export const metadata: Metadata = {
  title: { absolute: "clientdb — Postgres sync for TypeScript apps" },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

export const viewport: Viewport = { themeColor: "#fafbf9" };

function Wordmark() {
  return (
    <a href="#top" className={styles.brand} aria-label="clientdb home">
      <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
        <ellipse cx="16" cy="7" rx="14" ry="5.5" />
        <path d="M2 11q14 8 28 0v5c0 7.4-28 7.4-28 0ZM2 20q14 8 28 0v5c0 7.4-28 7.4-28 0Z" />
      </svg>
      clientdb
    </a>
  );
}

function HowItWorks() {
  return (
    <section className={styles.how} aria-labelledby="how-it-works">
      <div>
        <h2 id="how-it-works" tabIndex={-1}>How sync works</h2>
        <p>clientdb runs in your app and on your Node.js server. You keep your Postgres database, your auth and your existing API.</p>
        <a href="/docs/how-it-works">See the architecture <ArrowRight /></a>
      </div>
      <div>
        <article>
          <h3><a href="/docs/guides/load-modes">Choose what to sync <ArrowUpRight /></a></h3>
          <p>Use your Prisma models or define a schema in TypeScript. Load small collections up front, fetch relations on demand and leave large tables on the server.</p>
        </article>
        <article>
          <h3><a href="/docs/server/permissions">Set permissions once <ArrowUpRight /></a></h3>
          <p>One sync endpoint serves every model. Your rules decide which rows reach each user and which edits the server accepts. You don’t need a new route for each view.</p>
        </article>
        <article>
          <h3><a href="/docs/storage">Work offline <ArrowUpRight /></a></h3>
          <p>With IndexedDB in the browser or SQLite in Swift, local data and pending edits survive a restart. When the device reconnects, clientdb sends those edits and pulls in changes it missed.</p>
        </article>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <header id="top" tabIndex={-1}>
          <Wordmark />
          <nav aria-label="Main">
            <a href="#how-it-works">How it works</a>
            <a href="/docs">Docs</a>
            <a href={GITHUB_URL} aria-label="GitHub"><GitHubIcon /><span>GitHub</span></a>
          </nav>
        </header>
        <main id="main">
          <section className={styles.hero}>
            <div>
              <h1>Postgres data<br />as local objects.</h1>
              <p>clientdb is a TypeScript library that syncs Postgres rows to each user’s device. Reads and edits are instant, even offline. Your server controls who can see and change each row.</p>
              <div className={styles.actions}>
                <a className={styles.primary} href="/docs/quick-start">Get started <ArrowRight /></a>
                <a href="/docs"><BookOpen /> Read the docs</a>
              </div>
            </div>
            <Replica />
          </section>
          <Api />
          <HowItWorks />
          <section className={styles.start}>
            <h2>Add clientdb to your app.</h2>
            <div className={styles.actions}>
              <a className={styles.primary} href="/docs/quick-start">Next.js quick start <ArrowRight /></a>
              <a href="/docs/installation">Installation</a>
            </div>
          </section>
        </main>
        <footer>
          <Wordmark />
          <nav aria-label="Resources">
            <a href="/docs">Docs</a>
            <a href="/docs/swift">Swift</a>
            <a href="/llms.txt">llms.txt</a>
            <a href={GITHUB_URL}>GitHub <ArrowUpRight /></a>
          </nav>
        </footer>
      </div>
    </div>
  );
}
