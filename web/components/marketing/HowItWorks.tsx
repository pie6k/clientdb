"use client";

import { ArrowRightIcon, CodeXmlIcon, DatabaseIcon, LaptopIcon, ServerIcon, ShieldCheckIcon } from "lucide-react";
import { Tabs } from "radix-ui";
import styled from "styled-components";
import { theme } from "../../ui/theme";
import { CodeFrame } from "../CodeFrame";
import { Copy, Heading, Section } from "./Landing";
import type { SNIPPETS } from "./snippets";

interface Example {
  id: keyof typeof SNIPPETS;
  label: string;
  detail: string;
  title: string;
  html: string;
}

const icons = {
  view: CodeXmlIcon,
  schema: DatabaseIcon,
  permissions: ShieldCheckIcon,
  route: ServerIcon,
  client: LaptopIcon,
};

export function HowItWorks({ examples }: { examples: Example[] }) {
  return (
    <Section id="code">
      <Heading>What changes in your code?</Heading>
      <Intro>
        The checkbox updates one task. The count asks how many are open.
        Want that count in a sidebar too? Read it from the same local copy.
        You don&rsquo;t write another endpoint, repeat the permission rules or tell the sidebar when to refresh.
      </Intro>
      <Steps defaultValue="view" orientation="vertical">
        <Tabs.List aria-label="Checklist code examples">
          {examples.map(({ id, label, detail }) => {
            const Icon = icons[id];
            return (
              <Step key={id} value={id}>
                <Icon size={18} aria-hidden />
                <span>{label}<small>{detail}</small></span>
              </Step>
            );
          })}
        </Tabs.List>
        {examples.map(({ id, title, html, detail }) => (
          <Panel key={id} value={id} forceMount>
            <p>{detail}</p>
            <div data-scheme="dark">
              <CodeFrame html={html} title={title} wrap />
            </div>
          </Panel>
        ))}
      </Steps>
      <Comparison />
    </Section>
  );
}

/** Counted in the two reference builds in pie6k/clientdb-token-benchmark. */
function Comparison() {
  return (
    <Results id="before-after">
      <div>
        <h3>What about a whole app?</h3>
        <p>
          We built the same issue tracker with Next.js server actions and with clientdb.
          Both took about 1,000 lines. The difference was how much we had to keep in sync by hand.
        </p>
        <details>
          <summary>What we counted</summary>
          <p>
            For features like projects, labels and comments, we counted server actions versus sync
            routes, and places in the code that refresh cached data. These are counts from those two
            builds, not requests per click.
          </p>
        </details>
      </div>
      <div>
        Server endpoints
        <strong><span>18</span> <ArrowRightIcon /> 1</strong>
      </div>
      <div>
        Manual cache refreshes
        <strong><span>24</span> <ArrowRightIcon /> 0</strong>
      </div>
    </Results>
  );
}

const Intro = styled(Copy)`
  max-width: 45rem;
`;

const Steps = styled(Tabs.Root)`
  ${theme.grid.gap("block")}
  grid-template-columns: minmax(0, 1fr);
  margin-top: ${theme.gap.section};
  ${theme.media.lg} {
    grid-template-columns: 37fr 58fr;
    column-gap: 5%;
    margin-top: ${theme.gap.region};
  }
`;

const Step = styled(Tabs.Trigger)`
  display: flex;
  text-align: left;
  align-items: flex-start;
  gap: 1rem;
  width: 100%;
  padding: 1rem 0;
  cursor: pointer;
  border-top: 1px solid ${theme.color.border};
  font-size: 1.125rem;
  font-weight: 540;
  color: var(--muted);
  svg {
    margin-top: 0.25rem;
    flex-shrink: 0;
    color: ${theme.color.textSecondary};
  }
  small {
    display: block;
    ${theme.type.bodyLarge}
    margin-top: 0.375rem;
    color: var(--muted);
  }
  &:hover, &[data-state="active"] { color: var(--ink); }
  &[data-state="active"] {
    border-color: ${theme.color.brand};
    svg { color: ${theme.color.brand}; }
  }
  &:focus-visible {
    outline: 2px solid ${theme.color.brand};
    outline-offset: 0;
    border-top-color: transparent;
    & + button { border-top-color: transparent; }
  }
  ${theme.media.belowLg} {
    padding: 0.75rem 0;
    font-size: 1rem;
    small { display: none; }
  }
`;

const Panel = styled(Tabs.Content)`
  /* Stack examples in one grid cell so the tallest sets the height before the first click. */
  grid-area: 2 / 1;
  &[data-state="inactive"] { visibility: hidden; }
  min-width: 0;
  display: flex;
  flex-direction: column;
  p {
    min-height: 4.5em;
    color: var(--muted);
    margin-bottom: 1rem;
  }
  > div { flex: 1; }
  ${theme.media.lg} {
    grid-area: 1 / 2;
    p { display: none; }
  }
  [data-slot="code-frame"] {
    background: #121722;
    border-radius: ${theme.radius.xl};
    height: 100%;
  }
  pre {
    padding: clamp(0.75rem, 2vw, 1.5rem);
    letter-spacing: normal;
    font-size: clamp(0.75rem, 1.05vw, 0.875rem);
    line-height: 1.55;
  }
`;

const Results = styled.div`
  ${theme.grid.columns(2).gap("block").alignStart}
  margin-top: ${theme.gap.region};
  padding: clamp(1.25rem, 4vw, 3rem);
  border-radius: ${theme.radius.xl};
  background: var(--paper);
  color: var(--muted);
  font-size: 0.9375rem;
  > div:first-child { grid-column: 1 / -1; }
  details { margin-top: 0.875rem; }
  summary {
    cursor: pointer;
    color: var(--ink);
    font-weight: 500;
    user-select: none;
  }
  h3 {
    font-size: clamp(1.5rem, 2.5vw, 1.875rem);
    font-weight: 530;
    color: var(--ink);
    letter-spacing: -0.04em;
  }
  p {
    margin-top: 0.5rem;
    max-width: 28rem;
    font-size: 1rem;
    text-wrap: pretty;
  }
  strong {
    ${theme.flex.alignCenter.gap("related")}
    font-size: clamp(2.25rem, 4.5vw, 4rem);
    font-weight: 500;
    letter-spacing: -0.055em;
    color: ${theme.color.brand};
  }
  span { color: var(--ink); }
  svg { color: ${theme.color.textSecondary}; stroke-width: 1.5; }
  ${theme.media.md} {
    grid-template-columns: 2fr 0.8fr 1fr;
    > div:first-child { grid-column: auto; }
  }
  ${theme.media.belowLg} {
    > div:not(:first-child) {
      display: flex;
      flex-direction: column-reverse;
      justify-content: flex-end;
      align-self: stretch;
    }
  }
`;
