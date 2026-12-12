"use client";

import { ArrowDownIcon, ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import styled, { keyframes } from "styled-components";
import { Button } from "../../ui/components/Button";
import { theme } from "../../ui/theme";
import { vars } from "../../ui/theme/variables";

export function Hero({ children }: { children: ReactNode }) {
  return (
    <Intro>
      <div>
        <h1>Read and write locally.<br /><span>Sync with Postgres.</span></h1>
        <Copy>
          clientdb is a TypeScript library that keeps a copy of each user&rsquo;s data in their browser.
          Edits show up immediately, even offline.
        </Copy>
        <Actions>
          <Start />
          <Button asChild variant="ghost" size="lg">
            <a href="#try-it">Try the demo <ArrowDownIcon /></a>
          </Button>
        </Actions>
      </div>
      <Art>{children}</Art>
    </Intro>
  );
}

function Start() {
  return (
    <Button asChild size="lg">
      <Link href="/docs/quick-start">Get started <ArrowRightIcon /></Link>
    </Button>
  );
}

export function ClosingCta() {
  return (
    <Close>
      <Heading>Start with your own tables.</Heading>
      <Actions>
        <Start />
        <Button asChild variant="outline" size="lg">
          <Link href="/docs">Read the docs</Link>
        </Button>
      </Actions>
    </Close>
  );
}

export const Landing = styled.div`
  --ink: color-mix(in oklab, ${theme.color.text} 93%, ${theme.color.brand});
  --muted: color-mix(in oklab, ${theme.color.textSecondary} 80%, var(--ink));
  --paper: color-mix(in oklab, ${theme.color.canvas} 97%, ${theme.color.brand});
  ${vars.colorProperty("textSecondary")}: color-mix(in oklab, ${theme.color.text} 63%, ${theme.color.canvas});
  --cdb-font-mono: var(--font-geist-mono);
  color: var(--ink);
  letter-spacing: -0.015em;

  main, header > div, footer > div {
    max-width: ${theme.container.page};
    @media (width >= 100rem) { max-width: 80rem; }
  }
  main {
    margin-inline: auto;
    padding-inline: ${theme.inset.page};
  }
  header > div {
    height: ${theme.size(17)};
    ${theme.media.belowLg} { gap: ${theme.gap.inline}; }
  }
  header nav a { font-size: 0.9375rem; }
  a[aria-label="clientdb home"] {
    font-size: 1.25rem;
    letter-spacing: -0.05em;
  }
  button, a {
    user-select: none;
  }
`;

export const Section = styled.section`
  border-top: 1px solid ${theme.color.border};
  padding-block: clamp(3.25rem, 7.2vw, 6.5rem);
`;

export const Heading = styled.h2`
  font-size: clamp(2rem, 3.65vw, 3.125rem);
  font-weight: 530;
  line-height: 1.08;
  letter-spacing: -0.052em;
  text-wrap: balance;
`;

export const Copy = styled.p`
  margin-top: ${theme.size(5)};
  max-width: 31rem;
  font-size: clamp(1rem, 1.55vw, 1.125rem);
  line-height: 1.55;
  text-wrap: pretty;
  color: var(--muted);
`;

const Intro = styled.section`
  ${theme.grid.alignCenter}
  padding-block: clamp(3rem, 6vw, 5.75rem);
  gap: 2rem;
  h1 {
    font-size: clamp(1.9rem, 9.6vw, 4rem);
    line-height: 1.04;
    font-weight: 540;
    letter-spacing: -0.062em;
    span { color: ${theme.color.brand}; }
  }
  p {
    font-size: clamp(1.0625rem, 1.65vw, 1.25rem);
    margin-top: 1.625rem;
  }
  ${theme.media.md} {
    grid-template-columns: 55fr 45fr;
    gap: 0;
    h1 { font-size: clamp(2rem, 5.18vw, 3.875rem); }
    p { width: 88%; }
  }
  @media (width >= 100rem) {
    h1 { font-size: 4.25rem; }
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

const Actions = styled.div`
  ${theme.flex.alignCenter.wrap.gap("inline")}
  margin-top: 2rem;
  [data-slot="button"] {
    height: 2.875rem;
    font-size: 0.9375rem;
    letter-spacing: -0.015em;
    padding-inline: clamp(0.75rem, 1.6vw, 1.25rem);
  }
  [data-variant="default"] {
    ${theme.color.brand.interactive.asSurface}
  }
`;

const Close = styled(Section)`
  ${theme.flex.column.alignStart}
  ${theme.media.md} {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    ${Actions} { margin: 0; }
  }
`;
