"use client";
import { live } from "@clientdb/react";
import { useState } from "react";
import { db } from "@/sync/db";
import { Todos } from "./projects/[projectId]/todos";

export const Project = live(() => {
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(false);
  const project = db.project.first;
  async function sync() {
    setSyncing(true);
    try {
      await db.$sync();
      setError(false);
    } catch {
      setError(true);
    } finally {
      setSyncing(false);
    }
  }
  return (
    <>
      <header>
        <strong>{db.$viewer?.name}</strong>
        <output>{db.$pendingCount ? `${db.$pendingCount} pending` : error ? "Sync failed" : db.$status}</output>
        <button disabled={syncing} onClick={sync}>{syncing ? "Syncing…" : "Sync now"}</button>
      </header>
      <h1>{project?.name ?? "No shared projects"}</h1>
      {project && <Todos projectId={project.id} />}
    </>
  );
});
