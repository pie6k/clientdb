"use client";

import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, CopyIcon, PencilIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import styled from "styled-components";
import type { DocMeta, Heading } from "../../lib/docs";
import { Button } from "../../ui/components/Button";
import { theme } from "../../ui/theme";
import { HEADER_HEIGHT } from "../SiteHeader";
import { GITHUB_URL } from "../site";

interface DocArticleProps {
  title: string;
  description: string;
  section: string;
  headings: Heading[];
  editPath: string;
  /** The page as Markdown, for "Copy page". */
  markdown: string;
  prev: DocMeta | null;
  next: DocMeta | null;
  children: ReactNode;
}

export function DocArticle({ title, description, section, headings, editPath, markdown, prev, next, children }: DocArticleProps) {
  return (
    <Layout>
      <Article>
        <Header>
          <HeaderRow>
            <Eyebrow>{section}</Eyebrow>
            <CopyPage markdown={markdown} />
          </HeaderRow>
          <Title>{title}</Title>
          {description && <Description>{description}</Description>}
        </Header>
        <Prose>{children}</Prose>
        <Footer>
          <EditLink href={`${GITHUB_URL}/edit/${editPath}`} target="_blank" rel="noreferrer">
            <PencilIcon aria-hidden />
            Edit this page on GitHub
          </EditLink>
          <Pager aria-label="Previous and next pages">
            {prev ? (
              <PagerLink href={prev.href} data-direction="prev">
                <PagerLabel>
                  <ArrowLeftIcon aria-hidden /> Previous
                </PagerLabel>
                <PagerTitle>{prev.navTitle}</PagerTitle>
              </PagerLink>
            ) : (
              <span />
            )}
            {next && (
              <PagerLink href={next.href} data-direction="next">
                <PagerLabel>
                  Next <ArrowRightIcon aria-hidden />
                </PagerLabel>
                <PagerTitle>{next.navTitle}</PagerTitle>
              </PagerLink>
            )}
          </Pager>
        </Footer>
      </Article>
      {headings.length > 1 && <TableOfContents headings={headings} />}
    </Layout>
  );
}

function CopyPage({ markdown }: { markdown: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(markdown);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
      {copied ? "Copied" : "Copy Markdown"}
    </Button>
  );
}

function TableOfContents({ headings }: { headings: Heading[] }) {
  const [active, setActive] = useState<string | null>(headings[0]?.id ?? null);

  useEffect(() => {
    const elements = headings.map((h) => document.getElementById(h.id)).filter((el): el is HTMLElement => el !== null);
    const onScroll = () => {
      const offset = 120;
      let current = elements[0]?.id ?? null;
      for (const el of elements) if (el.getBoundingClientRect().top - offset <= 0) current = el.id;
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [headings]);

  return (
    <Toc aria-label="On this page">
      <TocTitle>On this page</TocTitle>
      <ul>
        {headings.map((heading) => (
          <li key={heading.id}>
            <TocLink href={`#${heading.id}`} data-depth={heading.depth} data-active={active === heading.id || undefined}>
              {heading.text}
            </TocLink>
          </li>
        ))}
      </ul>
    </Toc>
  );
}

const Layout = styled.div`
  ${theme.media.xl} {
    ${theme.grid.columns("minmax(0, 1fr) 11.5rem")}
    column-gap: ${theme.size(10)};
  }
`;

const Article = styled.article`
  min-width: 0;
  max-width: ${theme.container.prose};
  overflow-wrap: anywhere;
  padding-block: ${theme.size(10)} ${theme.size(16)};
  ${theme.media.belowLg} {
    margin-inline: auto;
    padding-top: ${theme.size(6)};
  }
`;

const Header = styled.header`
  ${theme.flex.column.gap("related")}
  padding-bottom: ${theme.size(7)};
  margin-bottom: ${theme.size(6)};
  border-bottom: 1px solid ${theme.color.border};
`;

const HeaderRow = styled.div`
  ${theme.flex.alignCenter.justifyBetween.gap("inline")}
  button {
    margin-right: -10px;
    cursor: pointer;
    ${theme.color.textSecondary.asColor}
    ${theme.state.hover(theme.color.brand.asColor)}
  }
`;

const Eyebrow = styled.p`
  font-size: .9375rem;
  font-weight: 550;
  ${theme.color.brand.asColor}
`;

const Title = styled.h1`
  text-wrap: balance;
  font-size: clamp(2.35rem, 4vw, 3.5rem);
  font-weight: 550;
  letter-spacing: -.056em;
  line-height: 1.07;
`;

const Description = styled.p`
  text-wrap: pretty;
  ${theme.color.textSecondary.asColor}
  font-size: clamp(1.125rem, 1.5vw, 1.3125rem);
  line-height: 1.5;
`;

/** Long-form docs typography: everything MDX emits that isn't a mapped component. */
const Prose = styled.div`
  ${theme.color.textSecondary.asColor}
  font-size: clamp(1.0625rem, 1.3vw, 1.125rem);
  line-height: 1.65;

  & > * + * {
    margin-top: ${theme.size(5)};
  }

  & h2,
  & h3 {
    position: relative;
    ${theme.color.text.asColor}
    text-wrap: balance;
    font-weight: 550;
    letter-spacing: -.05em;
    line-height: 1.15;
  }
  & h2, & h3, & .previous-heading {
    scroll-margin-top: ${theme.size(10)};
  }
  & .previous-heading {
    position: absolute;
    top: 0;
    left: 0;
  }
  & h2 {
    font-size: clamp(1.75rem, 2.4vw, 2.125rem);
    margin-top: ${theme.size(12)};
  }
  & h3 {
    font-size: clamp(1.375rem, 1.75vw, 1.5rem);
    letter-spacing: -.035em;
    margin-top: ${theme.size(10)};
  }
  & h2 + *,
  & h3 + * {
    margin-top: ${theme.size(3)};
  }

  & p {
    max-width: 70ch;
    text-wrap: pretty;
  }
  & strong {
    font-weight: 600;
  }
  & :not(a) > strong {
    ${theme.color.text.asColor}
  }
  & a:not([data-slot]) {
    ${theme.color.brand.asColor}
    font-weight: 540;
    text-decoration-line: underline;
    text-decoration-color: ${theme.color.brand.alpha(35)};
    text-underline-offset: 3px;
    ${theme.motion.transition("colors")}
    ${theme.state.hover(`text-decoration-color: ${theme.color.brand};`)}
  }

  & ul,
  & ol {
    padding-left: ${theme.size(6)};
  }
  & ul {
    list-style: disc;
  }
  & ol {
    list-style: decimal;
  }
  & li {
    margin-top: ${theme.size(1.5)};
    padding-left: ${theme.size(1)};
  }
  & li::marker {
    ${theme.color.textSecondary.asColor}
  }
  & li > ul,
  & li > ol {
    margin-top: ${theme.size(1.5)};
  }

  & :not(pre) > code {
    font-family: ${theme.font.mono};
    font-size: .91em;
    letter-spacing: -.025em;
  }
  & :not(a, pre) > code {
    ${theme.color.text.asColor}
  }

  & blockquote {
    padding-left: ${theme.size(4)};
    border-left: 2px solid ${theme.color.border};
    ${theme.color.textSecondary.asColor}
  }

  & hr {
    border-color: ${theme.color.border};
    margin-block: ${theme.size(10)};
  }

  & [data-slot="code-frame"] {
    margin-block: ${theme.size(6)};
  }

  & .data-flow {
    display: grid;
    grid-template-columns: 1fr 11% 1fr 11% 1fr;
    align-items: start;
    text-align: center;
    padding-block: ${theme.size(4)} ${theme.size(8)};
    border-bottom: 1px solid ${theme.color.border};
    font-size: clamp(.8125rem, 3.6vw, 1.0625rem);
    line-height: 1.45;
  }
  & .data-flow span {
    display: block;
    ${theme.color.textSecondary.asColor}
    font-size: .88em;
  }
  & .data-flow svg {
    display: block;
    width: 100%;
    height: clamp(3rem, 14vw, 5rem);
    margin-bottom: ${theme.size(2)};
    stroke: ${theme.color.brand};
    stroke-linejoin: round;
    stroke-linecap: round;
    fill: none;
  }
  & .data-flow .ink { fill: ${theme.color.brand}; }
  & .data-flow .surface { fill: ${theme.color.canvas}; }
`;

const Footer = styled.footer`
  ${theme.flex.column.gap("block")}
  margin-top: ${theme.size(16)};
  padding-top: ${theme.size(6)};
  border-top: 1px solid ${theme.color.border};
`;

const EditLink = styled.a`
  ${theme.flex.alignCenter.gap("inline")}
  width: fit-content;
  ${theme.type.body.secondary}
  ${theme.icon.size(theme.size(3.5))}
  ${theme.state.hover(theme.color.text.asColor)}
`;

const Pager = styled.nav`
  ${theme.grid.columns(2).gap("related")}
`;

const PagerLink = styled(Link)`
  ${theme.flex.column.gap("tight")}
  ${theme.color.raised.asBg}
  padding: ${theme.inset.panel};
  border-radius: ${theme.radius.lg};
  border: 1px solid ${theme.color.border};
  ${theme.motion.transition("colors")}
  ${theme.state.hover(`border-color: ${theme.color.brand.alpha(50)}; color: ${theme.color.brand};`)}

  &[data-direction="next"] {
    align-items: flex-end;
    text-align: right;
    grid-column: 2;
  }
`;

const PagerLabel = styled.span`
  ${theme.flex.alignCenter.gap("tight")}
  ${theme.type.body.secondary}
  ${theme.icon.size(theme.size(3.5))}
`;

const PagerTitle = styled.span`
  font-weight: 550;
`;

const Toc = styled.nav`
  display: none;

  ${theme.media.xl} {
    display: block;
    position: sticky;
    top: ${HEADER_HEIGHT};
    align-self: start;
    max-height: calc(100vh - ${HEADER_HEIGHT});
    overflow-y: auto;
    padding-block: ${theme.size(11)};
  }

  ul {
    ${theme.flex.column.gap("tight")}
  }
`;

const TocTitle = styled.p`
  font-weight: 600;
  letter-spacing: -.025em;
  margin-bottom: ${theme.size(3)};
`;

const TocLink = styled.a`
  display: block;
  padding-block: ${theme.size(1)};
  ${theme.color.textSecondary.asColor}
  font-size: .9375rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
  ${theme.motion.transition("colors")}
  ${theme.state.hover(theme.color.text.asColor)}

  &[data-depth="3"] {
    padding-left: ${theme.size(3)};
  }
  &[data-active] {
    ${theme.color.brand.asColor}
    font-weight: 550;
  }
`;
