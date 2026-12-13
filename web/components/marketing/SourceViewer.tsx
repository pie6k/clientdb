import { ChevronDown, ChevronsUpDown, FileCode2 } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CopyButton } from "../CodeFrame";
import type { files } from "./snippets";
import styles from "./Walkthrough.module.css";

export type FileId = keyof typeof files;
export type Sources = Record<FileId, { title: string; code: string; html: string; folded: number }>;
export const SourceContext = createContext<Sources | null>(null);

export function Choice<Value extends string>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [Value, string])[]; value: Value; onChange: (value: Value) => void;
}) {
  return (
    <label className={styles.choice}>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value as Value)}>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden />
    </label>
  );
}

export function Source({ file, children, flash = 0, reveal = false }: { file: FileId; children?: ReactNode; flash?: number; reveal?: boolean }) {
  const source = useContext(SourceContext)![file];
  const [open, setOpen] = useState(reveal);
  useEffect(() => {
    if (reveal) setOpen(true);
  }, [reveal]);
  return (
    <div className={styles.source} data-slot="code-frame" data-file={file} data-open={open}>
      <div className={styles.sourceBar}>
        <FileCode2 size={17} aria-hidden />
        <span title={source.title}>{source.title}</span>
        <button type="button" aria-expanded={open} className={styles.mobileToggle} onClick={() => setOpen(!open)}>
          <ChevronDown size={15} />{open ? "Hide code" : "Show code"}
        </button>
        {children}
        <CopyButton key={file} getText={() => source.code} />
      </div>
      <SourceBody key={file} source={source} flash={flash} />
    </div>
  );
}

function SourceBody({ source, flash }: { source: Sources[FileId]; flash: number }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <div className={styles.code} data-collapsed={!expanded} data-flash={flash && (flash % 2 ? "odd" : "even")}
        dangerouslySetInnerHTML={{ __html: source.html }} />
      {source.folded > 0 && (
        <button type="button" className={styles.fold} aria-expanded={expanded} onClick={(event) => {
          const frame = event.currentTarget.closest("[data-slot]");
          if (expanded) frame?.scrollIntoView({ block: "start" });
          setExpanded(!expanded);
        }}>
          <ChevronsUpDown size={15} aria-hidden />
          {expanded ? "Show fewer lines" : `Show ${source.folded} more ${source.folded === 1 ? "line" : "lines"}`}
        </button>
      )}
    </>
  );
}
