import { ChevronDown } from "lucide-react";
import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { CopyButton } from "../CodeFrame";
import type { files } from "./snippets";
import styles from "./Walkthrough.module.css";

export type FileId = keyof typeof files;
export type Sources = Record<FileId, { title: string; code: string; html: string; folded: number }>;
export const SourceContext = createContext<Sources | null>(null);

export function Tabs<Value extends string>({ label, options, value, onChange, children }: {
  label: string; options: readonly (readonly [Value, string])[]; value: Value; onChange: (value: Value) => void; children: ReactNode;
}) {
  const id = useId();
  return (
    <div className={styles.tabs}>
      <div role="tablist" aria-label={label}>
        {options.map(([key, name], index) => (
          <button type="button" key={key} role="tab" id={`${id}-${key}`} aria-selected={value === key}
            tabIndex={value === key ? 0 : -1} aria-controls={id} onClick={() => onChange(key)}
            onKeyDown={(event) => {
              const last = options.length - 1;
              const next = event.key === "Home" ? 0 : event.key === "End" ? last :
                event.key === "ArrowRight" ? (index + 1) % options.length :
                event.key === "ArrowLeft" ? (index + last) % options.length : null;
              if (next === null) return;
              event.preventDefault();
              const target = options[next]![0];
              onChange(target);
              document.getElementById(`${id}-${target}`)?.focus();
            }}>{name}</button>
        ))}
      </div>
      <div role="tabpanel" id={id} aria-labelledby={`${id}-${value}`}>{children}</div>
    </div>
  );
}

export function CodeTabs({ label, options, compact = false }: {
  label: string; options: readonly (readonly [FileId, string])[]; compact?: boolean;
}) {
  const [file, setFile] = useState(options[0]![0]);
  const [open, setOpen] = useState(false);
  const source = <Source file={file} />;
  return <div>
    {compact && <button type="button" className={styles.mobileToggle} aria-expanded={open} onClick={() => setOpen(!open)}>
      <ChevronDown size={15} aria-hidden />{open ? "Hide code" : "Show code"}
    </button>}
    {options.length === 1 ? <div className={styles.tabs}>{source}</div> :
      <Tabs label={label} options={options} value={file} onChange={setFile}>{source}</Tabs>}
  </div>;
}

export function Source({ file }: { file: FileId }) {
  const source = useContext(SourceContext)![file];
  return (
    <div className={styles.source} data-slot="code-frame" data-file={file} key={file}>
      <div className={styles.sourceBar}>
        <span title={source.title}>{source.title}</span>
        <CopyButton getText={() => source.code} />
      </div>
      <SourceBody source={source} />
    </div>
  );
}

function SourceBody({ source }: { source: Sources[FileId] }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <div className={styles.code} data-collapsed={!expanded}
        dangerouslySetInnerHTML={{ __html: source.html }} />
      {source.folded > 0 && (
        <button type="button" className={styles.fold} aria-expanded={expanded} onClick={(event) => {
          const frame = event.currentTarget.closest("[data-slot]");
          if (expanded) frame?.scrollIntoView({ block: "start" });
          setExpanded(!expanded);
        }}>
          <ChevronDown size={15} aria-hidden />
          {expanded ? "Show fewer lines" : `Show ${source.folded} more ${source.folded === 1 ? "line" : "lines"}`}
        </button>
      )}
    </>
  );
}
