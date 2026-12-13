import { ArrowRight, ArrowUpRight, BookOpen } from "lucide-react";
import type { Metadata } from "next";
import { GitHubIcon } from "../components/GitHubIcon";
import { Api } from "../components/marketing/Api";
import { Guide } from "../components/marketing/Guide";
import styles from "../components/marketing/Landing.module.css";
import { Replica } from "../components/marketing/Replica";
import { GITHUB_URL, SITE_DESCRIPTION } from "../components/site";
import { ThemeToggle } from "../components/ThemeToggle";
import { Wordmark } from "../components/Wordmark";

export const metadata: Metadata = {
  title: { absolute: "clientdb — Postgres sync for TypeScript apps" },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <header id="top" tabIndex={-1}>
          <Wordmark href="#top" />
          <nav aria-label="Main">
            <a href="#how-it-works">How it works</a>
            <a href="/docs">Docs</a>
            <a href={GITHUB_URL} aria-label="GitHub"><GitHubIcon /><span>GitHub</span></a>
            <ThemeToggle />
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
          <Guide />
          <section className={styles.start}>
            <h2>Add clientdb to your app.</h2>
            <div className={styles.actions}>
              <a className={styles.primary} href="/docs/quick-start">Next.js quick start <ArrowRight /></a>
              <a href="/docs/installation">Installation</a>
            </div>
          </section>
        </main>
        <footer>
          <Wordmark href="#top" />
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
