import {
  ArrowLeftRight, ArrowRight, Check, CheckSquare2, Database, FileCode2, Link2, Minus, Plus,
  ShieldCheck, Table2, UserRound, Users, Wifi, type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { LiveQueries } from "./LiveQueries";
import { Choice, Source, type FileId } from "./SourceViewer";
import type { roles as sampleRoles } from "./snippets";
import styles from "./Walkthrough.module.css";
import setup from "./Setup.module.css";

const starts = [
  ["prisma", "Existing · Prisma"],
  ["pull", "Existing · Introspect with Prisma"],
  ["manual", "Existing · Map by hand"],
  ["native", "New · TypeScript"],
] as const;
const startingPoints = {
  prisma: { file: "prisma", text: "Add the generator and run npx prisma generate. Sync just these five models. Email and password hashes stay on the server." },
  pull: { file: "generator", text: "In a configured Prisma project, run npx prisma db pull. Check IDs, relations and private fields. Add the generator and run npx prisma generate." },
  manual: { file: "mapping", text: "Map each typed field to an existing column. Here, done maps to \"Todo\".done. Keep your usual migrations." },
  native: { file: "native", text: "Engine setup creates new tables like m_todo. You still write migrations when existing columns change." },
} as const;

function Model({ name, fields, main = false }: { name: string; fields: string[]; main?: boolean }) {
  return (
    <div className={setup.model} data-primary={main}>
      <strong><Table2 size={15} aria-hidden />{name}</strong>
      {fields.map((field) => <code key={field}>{field}</code>)}
    </div>
  );
}

export function Schema() {
  const [start, setStart] = useState<keyof typeof startingPoints>("prisma");
  const [alternate, setAlternate] = useState(false);
  const [linked, setLinked] = useState(false);
  const point = startingPoints[start];
  const inferred = start === "prisma" || start === "pull";
  const alternateFile = start === "prisma" ? "generator" : start === "pull" ? "prisma" : "native";
  return (
    <>
      <div className={styles.left}>
        <div className={`${setup.starting} ${setup.schemaStart}`}>
          <Choice label="Starting point" options={starts} value={start} onChange={(next) => {
            setStart(next);
            setAlternate(false);
            setLinked(false);
          }} />
          <span>{inferred ? "Prisma → TypeScript" : start === "manual" ? "Your existing columns" : "New tables"}</span>
        </div>
        <Source reveal={alternate} file={linked ? "relations" : alternate ? alternateFile : point.file}>
          {start !== "native" && !linked && (
            <button className={setup.alternate} type="button" aria-pressed={alternate} onClick={() => setAlternate(!alternate)}>
              {alternate ? "Back to source" : start === "prisma" ? "Show generator" : "Show schema"}
            </button>
          )}
        </Source>
        <p className={setup.hint} role="status">
          {linked ? `${inferred ? "Prisma already describes both directions." : "Declare t.belongsTo on Todo with the inverse todos."} One link lets you read it both ways.` : point.text}
        </p>
      </div>
      <div className={styles.preview}>
        <div className={setup.schema}>
          <div className={setup.graph} data-linked={linked}>
            <div>
              <Model name="Project" fields={["name"]} />
              <Model name="Member" fields={["role"]} />
              <Model name="User" fields={["name"]} />
            </div>
            <svg viewBox="0 0 60 280" preserveAspectRatio="none" aria-hidden>
              <path d="M0 34H25Q30 34 30 39V84Q30 89 35 89H60" />
              <path d="M0 246H25Q30 246 30 241V115Q30 110 35 110H60" />
            </svg>
            <div>
              <Model main name="Todo" fields={["title", "done", linked ? "project → Website" : "projectId", linked ? "author → Maya" : "authorId"]} />
              <Model name="Comment" fields={["body"]} />
            </div>
          </div>
          <div className={setup.link}>
            <button type="button" className={setup.action} aria-pressed={linked} onClick={() => setLinked(!linked)}>
              <Link2 size={16} />{linked ? "Show IDs" : "Add relations"}
            </button>
            <div role="status">{linked
              ? <><b>Website</b><span>Update docs · Publish package</span></>
              : <><b>One typed schema</b><span>Shared by client and server</span></>}</div>
          </div>
        </div>
      </div>
    </>
  );
}

const rules = [
  ["helper", "Helper"], ["compose", "Compose"], ["types", "Types"],
  ["todoRules", "Split files"], ["finalRules", "Final rules"],
] as const;
const ruleHints = {
  helper: "Find a project membership with the signed-in viewer’s ID. Name the test once and reuse it.",
  compose: "The viewer ID and admin role must match the same membership. Only then is inviteCode sent.",
  types: "TypeScript catches misspelled fields. A valid type doesn’t give a viewer permission.",
  todoRules: "Import the shared project rule. Reuse it to read tasks and allow edits to just title and done.",
  finalRules: "Combine the rules for all five models. Only the server needs this file.",
};

function PermissionRow({ label, allowed, write = false }: { label: string; allowed: boolean; write?: boolean }) {
  return (
    <div>
      <dt>{label}</dt><dd data-allowed={allowed}>{allowed ? <Check size={15} /> : <Minus size={15} />}
        {write ? allowed ? "Allowed" : "Denied" : allowed ? "Sent" : "Not sent"}
      </dd>
    </div>
  );
}

export function Permissions({ roles }: { roles: typeof sampleRoles }) {
  const [role, setRole] = useState(0);
  const [explore, setExplore] = useState(false);
  const [file, setFile] = useState<keyof typeof ruleHints>("helper");
  const [field, setField] = useState<"done" | "title">("done");
  const viewer = roles[role]!;
  const shown = explore ? file : viewer.inviteCode ? "compose" : "helper";
  return (
    <>
      <div className={styles.left}>
        <div className={setup.starting}>
          <button type="button" aria-expanded={explore} onClick={() => {
            setExplore(!explore);
            setFile(explore ? "helper" : "compose");
          }}>
            {explore ? "Close explorer" : "Explore the rules"} <ArrowRight size={15} />
          </button>
          {explore && <Choice label="Rule example" value={file} options={rules} onChange={setFile} />}
        </div>
        <Source reveal={explore} file={shown} />
        {file === "types" && (
          <div className={setup.starting}>
            <Choice label="Todo field" value={field} options={[["done", "done"], ["title", "title"]]} onChange={setField} />
            <code role="status">{`todo.${field}: ${field === "done" ? "boolean" : "string"}`}</code>
          </div>
        )}
        <p className={setup.hint}>{ruleHints[shown]}</p>
      </div>
      <div className={styles.preview}>
        <div className={setup.window}>
          <strong><Users size={18} />Project role</strong>
          <fieldset className={setup.roles} aria-label="Project role">
            {roles.map(({ name }, position) => (
              <label key={name}>
                <input type="radio" name="project-role" checked={role === position} onChange={() => setRole(position)} />{name}
              </label>
            ))}
          </fieldset>
          <div role="status" aria-atomic="true">
            <dl className={setup.grants}>
              <PermissionRow label="Project and tasks" allowed={viewer.project} />
              <PermissionRow label="Invite code" allowed={viewer.inviteCode} />
              <PermissionRow label="Edit title or status" allowed={viewer.edit} write />
            </dl>
            <p>{!viewer.project ? "No project row reaches this device." : viewer.inviteCode ? "The admin also receives the invite code." : "Members see the tasks without the invite code."}</p>
          </div>
        </div>
      </div>
    </>
  );
}

function Hop({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className={setup.hop}>
      <Icon size={20} /><div><b>{title}</b><span>{children}</span></div>
    </div>
  );
}

export function Route() {
  const [live, setLive] = useState(false);
  const [view, setView] = useState<"server" | "engine" | "browser">("server");
  return (
    <>
      <div className={styles.left}>
        <Source file={view === "server" ? live ? "node" : "route" : view === "engine" ? "engine" : live ? "liveDb" : "db"}>
          <Choice label="Route example" options={[["server", "Server"], ["engine", "Engine"], ["browser", "Browser"]]} value={view} onChange={setView} />
        </Source>
        <p className={setup.hint}>{live
          ? "Use a long-running Node server for upgrades and live: true in the browser. HTTP still handles startup and missing rows."
          : "One Next.js route file serves multiple operations under /api/sync. A request-only host works over HTTP."}</p>
      </div>
      <div className={styles.preview}>
        <div className={setup.route}>
          <Hop icon={Database} title="Postgres">Maya checks off Update docs</Hop>
          <Hop icon={ShieldCheck} title="/api/sync">Sam’s session · admin on Website</Hop>
          <div role="status">
            <Hop icon={live ? Wifi : UserRound} title="Sam sees the checkmark">{live ? "Pushed over the open connection" : "At the next HTTP sync"}</Hop>
          </div>
          <button className={setup.action} type="button" aria-pressed={live} onClick={() => { setLive(!live); setView("server"); }}>
            <Wifi size={17} />{live ? "Use HTTP only" : "Add realtime"}
          </button>
        </div>
      </div>
    </>
  );
}

export function ClientView() {
  const [file, setFile] = useState<Extract<FileId, "db" | "checklist" | "provider">>("checklist");
  const [edits, setEdits] = useState(0);
  return (
    <>
      <div className={styles.left}>
        <Source file={file} flash={file === "checklist" ? edits : 0}>
          <Choice label="Client example" options={[["checklist", "Checklist"], ["db", "Client"], ["provider", "React setup"]]} value={file} onChange={setFile} />
        </Source>
        <p className={setup.hint}>Create the client once with your schema. The checklist edits a task and the sidebar counts the remaining open tasks in Website.</p>
      </div>
      <div className={styles.preview}><LiveQueries offline={false} onEdit={() => setEdits((value) => value + 1)} /></div>
    </>
  );
}

const replacements = [
  ["GET /api/todos", "Local list query"],
  ["GET /api/todos/open-count", "Local .count"],
  ["PATCH /api/todos/:id", "todo.update"],
  ["useTodos + useOpenCount", "Tracked reads"],
  ["useUpdateTodo", "Shared sync route"],
  ["invalidateQueries", "Automatic view updates"],
];

export function Comparison() {
  const [after, setAfter] = useState(false);
  return (
    <>
      <div className={styles.left}>
        <div className={setup.starting}>
          <strong>{after ? "Replaced" : "Before · app code"}</strong>
          <button className={setup.action} type="button" onClick={() => setAfter(!after)}>
            <ArrowLeftRight size={16} />{after ? "Show before" : "Use clientdb"}
          </button>
        </div>
        <ul className={setup.diff} data-after={after} aria-live="polite">
          {replacements.map(([before, replacement]) => (
            <li key={before}>
              <code>{after ? <Minus size={15} /> : <FileCode2 size={15} />}{before}</code>
              {after && <span><Plus size={14} />{replacement}</span>}
            </li>
          ))}
        </ul>
        <p className={setup.hint}><b>Kept:</b> your UI, Postgres, migrations, sign-in, server rules, validation, jobs and side effects. Keep custom operations where you need them.</p>
      </div>
      <div className={styles.preview}>
        <div className={setup.window}>
          <strong><CheckSquare2 size={18} />Website <span>2 open</span></strong>
          {["Update docs", "Publish package"].map((task) => <div className={setup.task} key={task}><span />{task}</div>)}
          <p role="status">{after ? "One sync route. The list and count read the same local tasks." : "This app fetches the list and the count separately."}</p>
        </div>
      </div>
    </>
  );
}
