import "@fontsource-variable/instrument-sans";
import { ArrowDown, ArrowUp, ArrowUpRight, Bookmark } from "lucide-react";
import type { Metadata, Viewport } from "next";
import { Comparison, TryAgain } from "../components/marketing/Comparison";
import { Mark, Sun } from "../components/marketing/Print";
import styles from "../components/marketing/Landing.module.css";

const description = "Sync selected Postgres data to a local database. Read and write offline, keep pending changes across restarts and enforce access rules on the server.";

export const metadata: Metadata = {
  title: { absolute: "clientdb — Offline reads and writes for Postgres apps" },
  description,
  openGraph: { type: "website", siteName: "clientdb", description },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = { themeColor: "#FAF7EE" };

function Wordmark() {
  return (
    <a href="#top" className={styles.wordmark}>
      <span aria-hidden="true"><Bookmark /><Bookmark /></span>clientdb
    </a>
  );
}

function ResponsibilityTable() {
  const api = "With an API + a disk queue";
  const clientdb = "With clientdb";
  const tasks = [
    ["Save the talk", "Update My day immediately and record the pending request on disk.",
      "Write a save to the local database. My day observes the change."],
    ["Reopen offline", "Restore the pending request and rebuild My day with the unsent save.",
      "Read My day from the same local database. clientdb keeps the pending write."],
    ["Get back online", "Replay the request and arrange for the laptop to fetch the change.",
      "clientdb sends the write and syncs the accepted change to the laptop."],
  ];
  return (
    <section className={styles.reverse} aria-labelledby="work">
      <div className={styles.wrap}>
        <div className={styles.fold}><Sun outline /></div>
        <div className={styles.intro}>
          <h2 id="work">An API can do this too. Here’s what you’d build.</h2>
          <p>Give the API app a queue on disk and the two versions can behave alike. The difference is who keeps track of the save.</p>
        </div>
        <table aria-labelledby="work">
          <thead><tr><th scope="col">When I…</th><th scope="col">{api}</th><th scope="col">{clientdb}</th></tr></thead>
          <tbody>
            {tasks.map(([action, manual, synced]) => (
              <tr key={action}>
                <th scope="row">{action}</th>
                <td><span aria-hidden="true">{api}</span>{manual}</td>
                <td><span aria-hidden="true">{clientdb}</span>{synced}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.conclusion}>You still design My day and set the access rules. <strong>clientdb handles keeping the data in sync.</strong></p>
      </div>
    </section>
  );
}

function LocalWrite() {
  return (
    <section className={styles.section}>
      <div className={styles.intro}>
        <h2 id="how-it-works" tabIndex={-1}>One local write puts the talk in My day.</h2>
        <p>For this feature, sync the conference talks and the current attendee’s saves. The rest of your Postgres data can stay on the server.</p>
      </div>
      <figure className={styles.ledger}>
        <figcaption>Inside the clientdb version, just after Save</figcaption>
        <ol className={styles.sequence}>
          <li>
            <h3>Talk already on the phone</h3>
            <code>Talk ID · <u>27</u></code>
            <strong>Printing with sunlight</strong>Studio A
          </li>
          <li>
            <h3>Save written on the phone</h3>
            <code>Attendee · You</code>
            <code>Talk ID · <u>27</u></code>
          </li>
          <li>
            <h3>My day</h3>
            <div className={styles.entry}>
              <div><Sun /></div>
              <div><strong>Printing with sunlight</strong>Studio A</div>
            </div>
            <span><Mark state="Saved here" />Saved here</span>
          </li>
        </ol>
      </figure>
      <p className={styles.explanation}>Relate saves to talks by talk ID. Filter to your saves, sort the talks by start time and observe the result. When a save changes, My day updates. You can do all of that with typed data on the device, without a request for each view.</p>
    </section>
  );
}

function ServerRules() {
  return (
    <section className={`${styles.section} ${styles.rules}`}>
      <div className={styles.intro}>
        <h2 id="server-rules" tabIndex={-1}>A local save still has to pass your server’s rules.</h2>
        <p>Read rules decide which rows can reach the device. Write rules decide which changes the server will accept.</p>
      </div>
      <h3>What if the organiser turns off edits while you’re offline?</h3>
      <ol className={styles.sequence}>
        <li><Mark state="Saved here" /><h4>On your phone</h4>The talk appears in My day, marked “Saved here”.</li>
        <li><Mark state="Rejected" /><h4>On reconnect</h4>The server checks the new rule and rejects the save.</li>
        <li><Mark state="Not saved" /><h4>Back on your phone</h4>clientdb rolls back the save. The talk leaves My day but stays in the programme.</li>
      </ol>
      <p className={styles.explanation}>Your app can explain what happened: <strong>“Couldn’t save this talk. The organiser has closed edits.”</strong></p>
    </section>
  );
}

export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.wrap} id="top" tabIndex={-1}>
        <Wordmark />
        <nav aria-label="On this page">
          <a href="#compare">Compare</a>
          <a href="#how-it-works">How it works</a>
          <a href="#server-rules">Server rules</a>
          <a href="#get-started">Get started <ArrowDown /></a>
        </nav>
      </header>
      <main id="main">
        <div className={styles.wrap}>
          <div className={styles.hero}>
            <div className={styles.pitch}>
              <h1>Add offline saves without building <span>a sync engine.</span></h1>
              <p>clientdb is a library that syncs selected Postgres data to a local database on each device. Your app reads and writes there, even offline. Your server decides what’s allowed.</p>
              <a href="#get-started">Start with one feature <ArrowDown /></a>
              <small>Works with TypeScript, React, Prisma and Swift.</small>
            </div>
            <Comparison />
          </div>
          <p className={styles.takeaway}>
            Both apps can show the bookmark instantly. Close the app offline and a save held only in memory disappears. <strong>clientdb keeps the pending change on the device until it can sync.</strong>
          </p>
        </div>
        <ResponsibilityTable />
        <div className={styles.wrap}>
          <LocalWrite />
          <ServerRules />
          <section className={`${styles.section} ${styles.start}`}>
            <h2 id="get-started" tabIndex={-1}>Start with My day. Keep the rest of your API.</h2>
            <div>
              <p>Pick one screen where losing an offline edit would hurt. For My day, start with talks and saves. Set the read and write rules, then connect the Save button and the list to local data.</p>
              <p>For offline restarts, configure local storage. In a browser, use clientdb’s IndexedDB adapter.</p>
              <p>Test it the way an attendee would: save a talk, close the app offline, reopen it and reconnect. They can put their phone away. You didn’t have to build a queue.</p>
              <div className={styles.actions}>
                <a className={styles.primary} href="/docs/quick-start">Open the getting started guide <ArrowUpRight /></a>
                <TryAgain />
              </div>
            </div>
          </section>
        </div>
      </main>
      <footer className={styles.wrap}>
        <Wordmark />
        <Sun />
        <a href="#top">Back to top <ArrowUp /></a>
      </footer>
    </div>
  );
}
