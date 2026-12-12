"use client";

import { ArrowDownIcon, ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import styled from "styled-components";
import { Button } from "../../ui/components/Button";
import { theme } from "../../ui/theme";
import { vars } from "../../ui/theme/variables";

export function Hero({ children }: { children: ReactNode }) {
  return (
    <Intro>
      <div>
        <h1>Read and write locally.<br /><span>Sync with Postgres.</span></h1>
        <Copy>
          clientdb is a TypeScript library that keeps each user&rsquo;s data in their browser.
          Edits appear immediately, even offline.
        </Copy>
        <Actions>
          <Start />
          <Button asChild variant="ghost" size="lg">
            <a href="#why">Why it works <ArrowDownIcon /></a>
          </Button>
        </Actions>
      </div>
      {children}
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
      <div>
        <Heading>Start with one screen.</Heading>
        <Copy>
          Follow the Next.js and Prisma guide to build a shared task list.
          The rest of your app can keep using its existing endpoints.
        </Copy>
      </div>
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
  --paper: color-mix(in oklab, ${theme.color.raised} 96%, ${theme.color.brand});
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
    ${theme.media.belowSm} { height: ${theme.size(14)}; }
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
  padding-block: clamp(3.25rem, 6.5vw, 6rem);
  scroll-margin-top: -2rem;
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
  > div > p {
    font-size: clamp(1.0625rem, 1.65vw, 1.25rem);
    margin-top: 1.625rem;
  }
  ${theme.media.lg} {
    grid-template-columns: 53fr 47fr;
    gap: 2%;
    h1 { font-size: clamp(2rem, 4.8vw, 3.75rem); }
    > div > p { width: 92%; }
  }
  ${theme.media.belowLg} {
    max-width: 38rem;
    margin-inline: auto;
    h1 { font-size: clamp(1.875rem, 9.45vw, 3.875rem); }
  }
  ${theme.media.belowSm} {
    gap: 1.375rem;
    padding-top: 1.75rem;
    > div > p { margin-top: 1rem; }
  }
  @media (width >= 100rem) {
    h1 { font-size: 4.125rem; }
  }
`;

const Actions = styled.div`
  ${theme.flex.alignCenter.wrap.gap("inline")}
  margin-top: 2rem;
  ${theme.media.belowSm} { margin-top: 1.25rem; }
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
  ${theme.flex.column.alignCenter}
  text-align: center;
  border-top: 0;
  padding-top: 0;
  p {
    max-width: 35rem;
    text-wrap: balance;
  }
`;
