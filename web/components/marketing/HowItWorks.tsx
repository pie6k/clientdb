"use client";

import { ArrowRightIcon } from "lucide-react";
import { Tabs } from "radix-ui";
import styled from "styled-components";
import { theme } from "../../ui/theme";
import { CodeFrame } from "../CodeFrame";
import { Heading, Section } from "./Landing";

interface Example {
  label: string;
  detail: string;
  title: string;
  html: string;
}

export function HowItWorks({ examples }: { examples: Example[] }) {
  return (
    <Section id="how-it-works">
      <Heading>How it works</Heading>
      <Steps defaultValue={examples.at(-1)!.title} orientation="vertical">
        <Tabs.List aria-label="How to add clientdb">
          {examples.map(({ label, title, detail }, index) => (
            <Step key={title} value={title}>
              <span>0{index + 1}</span>
              <span>{label}<small>{detail}</small></span>
            </Step>
          ))}
        </Tabs.List>
        {examples.map(({ title, html, detail }) => (
          <Panel key={title} value={title} forceMount>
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
        <h3>One issue tracker, built twice.</h3>
        <p>
          We counted endpoints and cache refresh calls in the Next.js server actions version and the
          clientdb version. Both took about 1,000 lines.
        </p>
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
  align-items: baseline;
  gap: 1rem;
  width: 100%;
  padding: 1rem 0;
  cursor: pointer;
  border-top: 1px solid ${theme.color.border};
  font-size: 1.125rem;
  font-weight: 540;
  color: var(--muted);
  span:first-child {
    font: 500 0.8125rem ${theme.font.mono};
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
    span:first-child { color: ${theme.color.brand}; }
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
  ${theme.grid.columns(2).gap("block").alignCenter}
  margin-top: ${theme.gap.region};
  padding: clamp(1.25rem, 4vw, 3rem);
  border-radius: ${theme.radius.xl};
  background: var(--paper);
  color: var(--muted);
  font-size: 0.9375rem;
  > div:first-child { grid-column: 1 / -1; }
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
