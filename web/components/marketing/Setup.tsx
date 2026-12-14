import { createTestClient, LoopbackServer } from "@clientdb/client/testing";
import { useLive } from "@clientdb/react";
import { Check, Folder, Globe2, LockKeyhole, RotateCcw, Table2, X } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { checklistSchema, projects, website } from "./experimentData";
import { CodeTabs, Source, Tabs } from "./SourceViewer";
import styles from "./Setup.module.css";
import layout from "./Walkthrough.module.css";

const paths = [
  ["generator", "Prisma schema"], ["pull", "Existing database"], ["native", "TypeScript"],
] as const;
export type SchemaPath = (typeof paths)[number][0];

function Entity({ name, fields }: { name: string; fields: string[] }) {
  return <div className={styles.entity}>
    <strong><Table2 size={17} aria-hidden />{name}</strong>
    {fields.map((field) => <code key={field}>{field}</code>)}
  </div>;
}

export function Schema({ path, onChange, relations = false }: {
  path: SchemaPath; onChange: (path: SchemaPath) => void; relations?: boolean;
}) {
  const linked = relations || path !== "native";
  return <>
    {relations ? <Source file="relations" /> : (
      <Tabs label="Schema source" options={paths} value={path} onChange={onChange}>
        <Source file={path} />
      </Tabs>
    )}
    <div className={styles.diagram} data-linked={linked}>
      <div className={styles.entities}>
        <Entity name="Project" fields={["name", "isPublic", ...(linked ? ["todos"] : [])]} />
        <span aria-hidden className={styles.connector} />
        <Entity name="Todo" fields={["title", "done", linked ? "project" : "projectId"]} />
      </div>
      <p>{relations ? <>Read <code>todo.project.name</code> in one direction and <code>project.todos</code> in the other.</> :
        path === "generator" ? <>Run <code>npx prisma generate</code>. The clientdb generator picks up your existing relations.</> :
        path === "pull" ? <>In a configured Prisma project, <code>db pull</code> reads your Postgres schema. Review the models and add the clientdb generator before running <code>generate</code>.</> :
        <>For now, a task only stores its project’s ID. Next, make it a relation.</>}</p>
    </div>
  </>;
}

function Role({ admin, setAdmin }: { admin: boolean; setAdmin: (admin: boolean) => void }) {
  const name = useId();
  return <fieldset className={styles.role} aria-label="View as">
    {["User", "Admin"].map((label, index) => (
      <label key={label}>
        <input type="radio" name={name} checked={Number(admin) === index} onChange={() => setAdmin(index === 1)} />
        {label}
      </label>
    ))}
  </fieldset>;
}

function Projects({ rows, action }: { rows: ReadonlyArray<(typeof projects)[number]>; action?: ReactNode }) {
  return <div className={styles.projects}>
    <div className={styles.projectHeading}><strong>Projects</strong>{action}</div>
    <ul aria-label="Projects" aria-live="polite">
      {rows.map(({ id, name, isPublic }) => (
        <li key={id}>
          <Folder size={19} aria-hidden />{name}
          <span>{isPublic ? <Globe2 size={15} aria-hidden /> : <LockKeyhole size={15} aria-hidden />}
            {isPublic ? "Public" : "Private"}</span>
        </li>
      ))}
    </ul>
  </div>;
}

export function Permissions() {
  const [admin, setAdmin] = useState(false);
  return <>
    <CodeTabs label="Project rules" options={[["read", "Read"], ["write", "Write"], ["permissions", "All rules"]]} />
    <Projects rows={projects.filter((row) => row.isPublic || admin)}
      action={<Role admin={admin} setAdmin={setAdmin} />} />
  </>;
}

function Trace({ admin, write }: { admin: boolean; write: boolean }) {
  const rejected = write && !admin;
  const steps = write ? [
    ["POST /api/sync/pull", <code>{`{ type: "update", model: "project", id: "site", data: { name: "Website v2" } }`}</code>],
    ["Write permission", `Only admins can rename projects. This session has admin = ${admin}.`],
    ["Postgres", admin ? <code>UPDATE "Project" SET name = 'Website v2' WHERE id = 'site'</code> : "Permission denied. No UPDATE runs."],
    [admin ? "Accepted" : "Rejected", admin ? "Website v2 is saved." : "The client restores Website."],
  ] as const : [
    ["GET /api/sync/bootstrap", `Initial sync as ${admin ? "an admin" : "a user"}`],
    ["Read permission", "Public projects, or any project for admins."],
    ["Postgres filter", <code>{`WHERE "isPublic" = TRUE OR ${admin ? "TRUE" : "FALSE"}`}</code>],
    ["Projects sent", projects.filter((row) => row.isPublic || admin).map((row) => row.name).join(", ")],
  ] as const;
  return <ol className={styles.trace}>
    {steps.map(([name, detail], index) => (
      <li key={name}>
        <span aria-hidden>{index < 3 ? index + 1 : rejected ? <X size={16} /> : <Check size={16} />}</span>
        <div><strong>{name}</strong><p>{detail}</p></div>
      </li>
    ))}
  </ol>;
}

export function Route({ prisma }: { prisma: boolean }) {
  const [admin, setAdmin] = useState(false);
  const [mode, setMode] = useState<"read" | "write">("read");
  const [replay, setReplay] = useState(0);
  return <>
    <div>
      <CodeTabs compact key={String(prisma)} label="Server code" options={[
        ["route", "Next.js"], ["engine", "Engine"], ...(prisma ? [["prisma", "Schema"]] as const : []), ["node", "Realtime"],
      ]} />
      <p className={layout.hint}>{mode === "write" ?
        <>HTTP sync sends queued edits with the next <code>pull</code> request.</> :
        <>For live updates, use a Node server that supports WebSocket upgrades.</>}</p>
    </div>
    <div className={styles.request} data-experiment="route">
      <div className={styles.session}>
        <Role admin={admin} setAdmin={setAdmin} />
        <button type="button" aria-label="Replay trace" title="Replay trace" onClick={() => setReplay(replay + 1)}>
          <RotateCcw size={16} />
        </button>
      </div>
      <Tabs label="HTTP sync" options={[["read", "Read"], ["write", "Write"]]} value={mode} onChange={setMode}>
        <div aria-live="polite" aria-atomic="true">
          <Trace key={`${mode}-${admin}-${replay}`} admin={admin} write={mode === "write"} />
        </div>
      </Tabs>
    </div>
  </>;
}

function createAdmin() {
  const schema = checklistSchema("lazy");
  const server = new LoopbackServer(schema, { mode: "manual" });
  server.seed("project", projects);
  return createTestClient(schema, { server });
}

function LocalProjects() {
  const [{ db, server }] = useState(createAdmin);
  const [status, setStatus] = useState<"Admin" | "Pending" | "Confirmed" | "Refused">("Admin");
  const rows = useLive(() => projects.map(({ id }) => db.project.get(id)!.toJSON()));
  const original = db.project.get(website.id)!.name === website.name;

  useEffect(() => {
    if (status !== "Pending") return;
    const timer = setTimeout(() => server.deliver(), 900);
    return () => clearTimeout(timer);
  }, [server, status]);

  function rename() {
    const edit = db.project.get(website.id)!.update({ name: original ? "Website v2" : website.name });
    db.$flush();
    setStatus("Pending");
    edit.confirmed.then(() => setStatus("Confirmed"), () => setStatus("Refused"));
  }
  return <div className={styles.local} data-experiment="client">
    <Projects rows={rows} action={<span role="status">{status}</span>} />
    <button type="button" disabled={status === "Pending"} onClick={rename}>
      {original ? "Rename Website" : "Restore original name"}
    </button>
  </div>;
}

export function ClientView() {
  return <>
    <CodeTabs label="Client code" options={[["db", "Client"], ["projects", "Read"], ["update", "Edit"], ["liveDb", "Realtime"]]} />
    <LocalProjects />
  </>;
}
