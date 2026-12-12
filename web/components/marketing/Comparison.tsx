"use client";

import { ArrowUp, Laptop, RefreshCw, RotateCcw, Smartphone, Wifi, WifiOff } from "lucide-react";
import { useRef, useState } from "react";
import { Mark, Sun } from "./Print";
import styles from "./Comparison.module.css";
import page from "./Landing.module.css";

const checkpoints = {
  fresh: "Ready to save",
  saved: "Saved offline",
  reopened: "Reopened offline",
  synced: "Reconnected after reopening",
  direct: "Reconnected without closing",
};
type Step = keyof typeof checkpoints;

function caption(step: Step, disk: boolean) {
  switch (step) {
    case "fresh": return "Both apps already have the programme. Neither has a save for this talk.";
    case "saved": return "Both phones show the talk in My day. Both saves are waiting for a connection.";
    case "reopened": return disk
      ? "Both apps restored the save from disk. Neither has reached the laptop yet."
      : "The API app lost its unsent edit when it closed. clientdb restored the save.";
    case "synced": return disk
      ? "Same result. The API app restored and sent its queued edit, just as clientdb did."
      : "Only clientdb had a save left to send. It’s now on the laptop too.";
    case "direct": return disk
      ? "Both saves reached the laptop. Neither app needed to restore anything from disk."
      : "Both saves reached the laptop. The API app stayed open, so its queue survived.";
  }
}

function Results({ name, saved, online, replay }: { name: string; saved: boolean; online: boolean; replay?: boolean }) {
  function cell(device: "phone" | "laptop") {
    const savedState = online ? "Saved" : device === "phone" ? "Saved here" : "Not saved";
    const state = saved ? savedState : "Not saved";
    const previous = saved ? "Not saved" : savedState;
    return (
      <td>
        <span><Mark state={state} />{state}</span>
        {replay && previous !== state && (
          <span aria-hidden="true"><Mark state={previous} />{previous}</span>
        )}
      </td>
    );
  }
  return (
    <tr>
      <th scope="row">{name}</th>
      {cell("phone")}
      {cell("laptop")}
    </tr>
  );
}

function Poster() {
  return (
    <div className={styles.poster}>
      <div aria-hidden="true"><Sun /></div>
      <strong>Printing with sunlight</strong>
      <span>Studio A <span>· Design track</span></span>
    </div>
  );
}

export function Comparison() {
  const [step, setStep] = useState<Step>("fresh");
  const [disk, setDisk] = useState(false);
  const [replayed, setReplayed] = useState(false);
  const primary = useRef<HTMLButtonElement>(null);
  const busyUntil = useRef(0);
  const online = step === "synced" || step === "direct";
  const restarted = step === "reopened" || step === "synced";
  // Derive both versions from the same steps. Switching storage replays the
  // scenario at this checkpoint; it never recovers a previously lost write.
  const hasSave = step !== "fresh";
  const apiSave = hasSave && (!restarted || disk);
  const replayNote = !replayed ? "" : disk
    ? "Same steps replayed with the API queue on disk."
    : "Same steps replayed with the API queue in memory.";

  function begin(duration: number) {
    const now = performance.now();
    if (duration && now < busyUntil.current) return false;
    busyUntil.current = now + (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : duration);
    return true;
  }

  function transition(next: Step, duration: number, focusPrimary = false) {
    if (!begin(duration)) return;
    setStep(next);
    setReplayed(false);
    if (focusPrimary) primary.current?.focus({ preventScroll: true });
  }

  function replay(value: boolean) {
    setDisk(value);
    setReplayed(hasSave);
  }

  const actions = {
    fresh: { label: "Save to My day", run: () => transition("saved", 140), icon: <Mark state="Not saved" /> },
    saved: { label: "Close & reopen offline", run: () => transition("reopened", 180), icon: <RefreshCw /> },
    reopened: { label: "Reconnect phone", run: () => transition("synced", 160), icon: <Wifi /> },
    synced: { label: disk ? "Try with memory only" : "Try with disk storage", run: () => begin(120) && replay(!disk), icon: <RotateCcw /> },
    direct: { label: "Try closing offline", run: () => transition("saved", 140), icon: <RotateCcw /> },
  };
  const action = actions[step];
  return (
    <section className={styles.compare} aria-labelledby="compare">
      <h2 id="compare" tabIndex={-1}>Save a talk with no signal.</h2>
      <p>You’re at a conference. Try one tap in two versions of the same app. Watch <i>My day</i> on your phone and laptop.</p>
      <div className={styles.programme}>
        <div className={styles.utility}>
          <span>Simulation</span>
          <span>{online ? <Wifi /> : <WifiOff />} Phone {online ? "online" : "offline"}</span>
          <span><Wifi /> Laptop online</span>
        </div>
        <Poster />
        <dl className={styles.summary}>
          <dt>Save offline</dt><dd>Both apps show the talk.</dd>
          <dt>Reopen offline</dt><dd>A memory-only queue loses the save. clientdb keeps it.</dd>
          <dt>Reconnect</dt><dd>clientdb syncs the save to the laptop. An API app with a disk queue can too.</dd>
        </dl>
        <form id="programme" onReset={(event) => {
          event.preventDefault();
          transition("fresh", 0, true);
        }}>
          <table className={styles.results} data-motion={replayed ? "replay" : step}>
            <caption>My day</caption>
            <thead>
              <tr>
                <th scope="col">Build</th>
                <th scope="col"><span><Smartphone />Phone</span></th>
                <th scope="col"><span><Laptop />Laptop</span></th>
              </tr>
            </thead>
            <tbody>
              <Results key={String(apiSave)} name="API app" saved={apiSave} online={online} replay={replayed && restarted} />
              <Results name="clientdb" saved={hasSave} online={online} />
            </tbody>
          </table>
          <p className={styles.caption}>{caption(step, disk)}</p>
          <p className={page.visuallyHidden} role="status" aria-atomic="true">
            {checkpoints[step]}. {caption(step, disk)} {replayNote}
          </p>
          <button ref={primary} type="button" className={page.primary} onClick={action.run}>
            {action.icon} {action.label}
          </button>
          <div className={styles.secondary}>
            {step === "saved"
              ? <button type="button" onClick={() => transition("direct", 160, true)}>Reconnect instead</button>
              : <span>{replayNote}</span>}
            <button type="reset" disabled={!hasSave}><RotateCcw />{online ? "Start over" : "Reset"}</button>
          </div>
          <div className={styles.queue}>
            <div role="radiogroup" aria-labelledby="queue" aria-describedby="helper">
              <strong id="queue">API queue</strong>
              {[false, true].map((onDisk) => (
                <label key={String(onDisk)}>
                  <input type="radio" name="storage" checked={disk === onDisk} onChange={() => replay(onDisk)} />
                  {onDisk ? "On disk" : "Memory only"}
                </label>
              ))}
            </div>
            <p id="helper">
              {disk
                ? "The API app also writes edits to disk, restores them on launch and retries when online."
                : "The API app shows edits immediately and retries while open. Closing it clears its queue."}{" "}
              {step === "saved" && replayNote
                ? <span aria-hidden="true">{replayNote}</span>
                : "The clientdb app has local storage enabled."}
            </p>
          </div>
        </form>
      </div>
      <p className={styles.disclaimer}>Simulated steps, not a speed test. Both versions use the same data and an online laptop. The server accepts this save.</p>
    </section>
  );
}

export function TryAgain() {
  return (
    <a href="#compare" className={styles.again} onClick={() => {
      document.querySelector<HTMLFormElement>("#programme")?.reset();
    }}>
      Try the save again <ArrowUp />
    </a>
  );
}
