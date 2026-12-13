"use client";

import { FileTextIcon, HashIcon, SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import type { SearchEntry } from "../lib/docs";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "../ui/components/Command";
import { Kbd } from "../ui/components/Kbd";
import { theme } from "../ui/theme";

let indexRequest: Promise<SearchEntry[]> | null = null;

function loadIndex() {
  indexRequest ??= fetch("/search.json").then((response) => response.json() as Promise<SearchEntry[]>);
  return indexRequest;
}

/** The header's search field: opens a palette over every docs page and section (⌘K or /). */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && event.target.closest("input, textarea, [contenteditable]");
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open && !entries) void loadIndex().then(setEntries);
    if (!open) setQuery("");
  }, [open, entries]);

  const results = useMemo(() => rank(entries ?? [], query), [entries, query]);
  const sections: [string, SearchEntry[]][] = query.trim() ? [["Results", results]] : groupBySection(results);

  return (
    <>
      <Trigger type="button" onClick={() => setOpen(true)} onPointerEnter={() => void loadIndex()} aria-label="Search docs">
        <SearchIcon aria-hidden />
        <TriggerLabel>Search docs…</TriggerLabel>
        <TriggerKbd>⌘K</TriggerKbd>
      </Trigger>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search the docs"
        description="Find a page or section"
        shouldFilter={false}
      >
        <CommandInput placeholder="Search the docs…" value={query} onValueChange={setQuery} />
        <ResultList>
          <CommandEmpty>{entries ? "Nothing found." : "Loading…"}</CommandEmpty>
          {sections.map(([section, items]) => (
            <CommandGroup key={section} heading={section}>
              {items.map((entry) => (
                <CommandItem
                  key={entry.href}
                  value={entry.href}
                  onSelect={() => {
                    setOpen(false);
                    router.push(entry.href);
                  }}
                >
                  {entry.href.includes("#") ? <HashIcon /> : <FileTextIcon />}
                  <ResultText>
                    <ResultTitle>
                      {entry.title}
                      {query.trim() && <ResultSection> · {entry.section}</ResultSection>}
                    </ResultTitle>
                    {entry.text && <ResultSnippet>{entry.text}</ResultSnippet>}
                  </ResultText>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </ResultList>
      </CommandDialog>
    </>
  );
}

/**
 * Every word of the query must appear in the entry. Title matches outrank body matches, and whole pages outrank
 * their sections; without a query, the pages themselves are listed in reading order.
 */
function rank(entries: SearchEntry[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries.filter((entry) => !entry.href.includes("#"));
  const scored: { entry: SearchEntry; score: number }[] = [];
  for (const entry of entries) {
    const title = entry.title.toLowerCase();
    const heading = title.split(" › ").pop()!;
    const text = entry.text.toLowerCase();
    if (!words.every((word) => title.includes(word) || text.includes(word))) continue;
    let score = 0;
    for (const word of words) {
      if (heading.startsWith(word)) score += 6;
      else if (heading.includes(word)) score += 4;
      else if (title.includes(word)) score += 2;
      else score += 1;
    }
    if (heading.includes(query.toLowerCase().trim())) score += 4;
    if (!entry.href.includes("#")) score += 1;
    if (entry.section === "API reference" && /[$.()]|[a-z][A-Z]/.test(query)) score += 3;
    scored.push({ entry, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 40)
    .map(({ entry }) => {
      const match = entry.text.toLowerCase().indexOf(words[0]!);
      const start = match > 50 ? entry.text.lastIndexOf(" ", match - 32) + 1 : 0;
      return { ...entry, text: (start ? "…" : "") + entry.text.slice(start, start + 200) };
    });
}

function groupBySection(entries: SearchEntry[]) {
  const groups = new Map<string, SearchEntry[]>();
  for (const entry of entries) groups.set(entry.section, [...(groups.get(entry.section) ?? []), entry]);
  return [...groups];
}

const Trigger = styled.button`
  ${theme.flex.alignCenter.gap("inline")}
  ${theme.field.md.paddingX.radius}
  height: 40px;
  width: clamp(12rem, 19vw, 17rem);
  border: 1px solid ${theme.color.borderControl};
  ${theme.color.field.asBg}
  ${theme.color.textSecondary.asColor}
  font-size: .9375rem;
  font-weight: 450;
  ${theme.icon.size("18px")}
  cursor: pointer;
  ${theme.motion.transition("colors")}
  ${theme.state.hover(`border-color: ${theme.color.focus};`)}
  ${theme.state.focusRing}

  ${theme.media.belowMd} {
    width: 40px;
    padding-inline: 0;
    border: none;
    ${theme.color.text.asColor}
    ${theme.color.ghost.interactive.asBg}
    justify-content: center;
  }
`;

const TriggerLabel = styled.span`
  flex: 1;
  text-align: left;
  ${theme.media.belowMd} {
    display: none;
  }
`;

const TriggerKbd = styled(Kbd)`
  ${theme.media.belowMd} {
    display: none;
  }
`;

const ResultList = styled(CommandList)`
  max-height: min(${theme.size(110)}, 60vh);
`;

const ResultText = styled.span`
  ${theme.flex.column}
  min-width: 0;
`;

const ResultTitle = styled.span`
  ${theme.type.body.medium.ellipsis}
  font-size: .9375rem;
`;

const ResultSection = styled.span`
  ${theme.type.caption.secondary}
`;

const ResultSnippet = styled.span`
  ${theme.type.caption.secondary.ellipsis}
  font-size: .8125rem;
`;
