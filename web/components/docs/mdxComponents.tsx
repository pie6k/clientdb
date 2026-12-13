"use client";

import { LinkIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";
import styled from "styled-components";
import { theme } from "../../ui/theme";
import { CodeFrameShell } from "../CodeFrame";

type PreProps = ComponentProps<"pre"> & { "data-language"?: string; "data-title"?: string };

export function CodeBlock({ "data-language": language, "data-title": title, children, ...props }: PreProps) {
  return (
    <CodeFrameShell title={title} language={language}>
      <pre {...props}>{children}</pre>
    </CodeFrameShell>
  );
}

export function DocLink({ href = "", children, ...props }: ComponentProps<"a">) {
  if (href.startsWith("/") || href.startsWith("#")) {
    return (
      <Link href={href} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" {...props}>
      {children}
    </a>
  );
}

function anchored(Tag: "h2" | "h3") {
  return function Heading({ id, children, ...props }: ComponentProps<"h2">) {
    return (
      <Tag id={id} {...props}>
        <AnchorLink href={`#${id}`} data-slot="anchor" aria-label="Link to this section">
          <LinkIcon />
        </AnchorLink>
        {children}
      </Tag>
    );
  };
}

export const Heading2 = anchored("h2");
export const Heading3 = anchored("h3");

export function Table(props: ComponentProps<"table">) {
  return (
    <TableScroll>
      <table {...props} />
    </TableScroll>
  );
}

const AnchorLink = styled.a`
  position: absolute;
  left: max(-5vw, -24px);
  top: 50%;
  translate: 0 -50%;
  ${theme.flex.center}
  width: ${theme.size(5)};
  height: ${theme.size(5)};
  opacity: 0;
  ${theme.color.textSecondary.asColor}
  ${theme.icon.size(theme.size(3.5))}
  ${theme.motion.transition("opacity")}

  *:hover > & ,
  &:focus-visible {
    opacity: 1;
  }
`;

const TableScroll = styled.div`
  width: 100%;
  overflow-x: auto;
  margin-block: ${theme.gap.block};
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.lg};
  ${theme.color.raised.asBg}

  & table {
    width: 100%;
    font-size: .975rem;
    line-height: 1.55;
  }
  & th {
    text-align: left;
    font-weight: 560;
    ${theme.color.text.asColor}
    ${theme.color.sunken.asBg}
  }
  & th,
  & td {
    padding: ${theme.size(2.5)} ${theme.size(3.5)};
    border-bottom: 1px solid ${theme.color.border};
    vertical-align: top;
  }
  & tr:last-child td {
    border-bottom: 0;
  }
  /* Let names like syncIntervalMs contribute their intrinsic width before
     the table allocates space to longer descriptions. */
  @media (width > 40rem) {
    & th, & td:first-child {
      overflow-wrap: normal;
    }
  }

  @media (max-width: 40rem) {
    & table, & tbody, & tr, & td {
      display: block;
    }
    & thead {
      position: absolute;
      clip-path: inset(50%);
      width: 1px;
      height: 1px;
      overflow: hidden;
    }
    & tr {
      padding: ${theme.size(3.5)};
    }
    & tr + tr {
      border-top: 1px solid ${theme.color.border};
    }
    & td {
      padding: 0;
      border: 0;
    }
    & td + td {
      margin-top: ${theme.size(2)};
    }
    & td::before {
      content: attr(data-column);
      display: block;
      margin-bottom: ${theme.size(1)};
      ${theme.type.body.medium}
      ${theme.color.muted.asColor}
    }
  }
`;
