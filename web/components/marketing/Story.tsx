"use client";

import { ArrowRightIcon, CheckIcon, CloudUploadIcon, ListChecksIcon, RefreshCwIcon, ServerIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import styled, { keyframes } from "styled-components";
import { theme } from "../../ui/theme";
import { Copy, Heading, Section } from "./Landing";

export function Story({ children }: { children: ReactNode }) {
  return (
    <>
      <Section id="why">
        <Question>Why does a checkbox take so much work?</Question>
        <Scenario>
          Imagine building a shared checklist. One request loads the tasks. Another counts how many
          are open. Now every edit has to keep two answers up to date.
        </Scenario>
        <Paths>
          <Path>
            <h3>With separate requests</h3>
            <ol>
              <li><CheckIcon /> Check off a task</li>
              <li><ServerIcon /> Wait for the server to save it</li>
              <li><RefreshCwIcon /> Refresh the list and the count</li>
            </ol>
            <p>Forget to refresh the count and it still includes the finished task. Offline, the whole sequence stalls.</p>
          </Path>
          <Path data-local>
            <h3>With clientdb</h3>
            <ol>
              <li><CheckIcon /> Check off a task</li>
              <li><ListChecksIcon /> The list and count update together</li>
              <li><CloudUploadIcon /> Sync the edit in the background</li>
            </ol>
            <p>Both views read the same tasks in the browser. Offline, you keep working and clientdb sends your edits when you reconnect.</p>
          </Path>
        </Paths>
      </Section>
      <Mechanism id="how-it-works">
        <div>
          <Heading>How clientdb keeps your tasks in sync.</Heading>
          <Copy>
            The list and the count depend on the same two things: the data in Postgres and your permissions.
          </Copy>
          <Copy>
            <strong>When you open the checklist,</strong> your server sends all the tasks you can see in one go.
            If only admins can see &ldquo;Approve the budget&rdquo;, that task never reaches a regular member&rsquo;s browser.
          </Copy>
          <Copy>
            <strong>When you check off a task,</strong> the browser updates its copy. Your server checks the edit,
            saves it in Postgres and shares it on the next sync. If the server refuses the edit, clientdb undoes it.
          </Copy>
          <Link href="/docs/server/conflicts">What if two people edit the same task? <ArrowRightIcon size={16} /></Link>
        </div>
        <Art>{children}</Art>
      </Mechanism>
    </>
  );
}

const Question = styled(Heading)`
  max-width: 20em;
`;

const Scenario = styled(Copy)`
  max-width: 43rem;
`;

const Paths = styled.div`
  ${theme.grid.gap("group")}
  margin-top: clamp(1.75rem, 4vw, 3rem);
  ${theme.media.md} { grid-template-columns: 1fr 1fr; }
`;

const Path = styled.div`
  --trace: var(--muted);
  --line: ${theme.color.border};
  padding: clamp(1.25rem, 3vw, 2.5rem);
  border-radius: ${theme.radius.xl};
  border: 1px solid var(--line);
  &[data-local] {
    --trace: ${theme.color.brand};
    --line: ${theme.color.brand.alpha(22)};
    background: var(--paper);
  }
  h3 {
    font-size: clamp(1.25rem, 2vw, 1.625rem);
    font-weight: 530;
    letter-spacing: -0.04em;
  }
  ol {
    display: grid;
    gap: 1.25rem;
    margin-block: 1.5rem;
  }
  li {
    ${theme.flex.alignCenter.gap("related")}
    position: relative;
    font-size: clamp(0.875rem, 1.4vw, 1.0625rem);
    font-weight: 500;
  }
  li + li::before {
    content: "";
    position: absolute;
    height: 1.25rem;
    bottom: 100%;
    left: 1.125rem;
    border-left: 1px dashed var(--trace);
  }
  svg {
    width: 2.25rem;
    height: 2.25rem;
    flex-shrink: 0;
    padding: 0.5rem;
    color: var(--trace);
    border-radius: 50%;
    border: 1px solid var(--line);
    background: ${theme.color.canvas};
  }
  p {
    max-width: 28rem;
    color: var(--muted);
    text-wrap: pretty;
  }
`;

const Mechanism = styled(Section)`
  ${theme.grid.alignCenter.gap("section")}
  ${theme.media.lg} {
    grid-template-columns: 1fr 0.94fr;
    gap: 6%;
  }
  strong { color: var(--ink); font-weight: 540; }
  a {
    ${theme.flex.inline.alignCenter.gap("inline")}
    ${theme.color.brand.asColor}
    ${theme.state.underlineOnHover}
    margin-top: 1.25rem;
    font-weight: 500;
    svg { flex-shrink: 0; }
  }
`;

const signal = keyframes`
  to { stroke-dashoffset: -96; }
`;

const Art = styled.div`
  width: 100%;
  max-width: 35rem;
  margin-inline: auto;
  color: ${theme.color.brand};
  --surface: ${theme.color.canvas};
  --line: color-mix(in oklab, currentColor 25%, var(--surface));
  --etch: color-mix(in oklab, currentColor 60%, var(--surface));
  --pale: color-mix(in oklab, currentColor 10%, var(--surface));
  --deep: color-mix(in oklab, currentColor 78%, var(--ink));
  text {
    fill: var(--muted);
    font: 500 15px ${theme.font.mono};
    letter-spacing: 0;
  }
  @media (prefers-reduced-motion: no-preference) {
    [data-flow] { animation: ${signal} 2.5s linear infinite; }
  }
`;
