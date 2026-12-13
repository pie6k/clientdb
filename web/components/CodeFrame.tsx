"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import styled from "styled-components";
import { theme } from "../ui/theme";

const LANGUAGE_LABELS: Record<string, string> = {
  ts: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  json: "JSON",
  bash: "Terminal",
  sh: "Terminal",
  prisma: "Prisma",
  swift: "Swift",
  sql: "SQL",
  text: "Text",
  txt: "Text",
};

export function CopyButton({ getText }: { getText: () => string }) {
  const [copied, setCopied] = useState(false);
  return (
    <CopyTrigger
      type="button"
      aria-label={copied ? "Copied" : "Copy code"}
      data-copied={copied || undefined}
      onClick={async () => {
        await navigator.clipboard.writeText(getText());
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </CopyTrigger>
  );
}

/** A code block with a header naming its file or language and a copy button. `children` is the highlighted `<pre>`. */
export function CodeFrameShell({
  title,
  language,
  children,
  className,
}: {
  title?: string;
  language?: string;
  children: ReactNode;
  className?: string;
}) {
  const body = useRef<HTMLDivElement>(null);
  const label = title ?? (language ? (LANGUAGE_LABELS[language] ?? language) : undefined);
  return (
    <Frame className={className} data-slot="code-frame">
      <Header>
        <span>{label}</span>
        <CopyButton getText={() => body.current?.querySelector("pre")?.textContent ?? ""} />
      </Header>
      <Body ref={body} data-slot="code-body">{children}</Body>
    </Frame>
  );
}

export const Frame = styled.div`
  position: relative;
  min-width: 0;
  overflow: hidden;
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.lg};
  ${theme.color.code.asBg}
`;

const Header = styled.div`
  ${theme.flex.alignCenter.justifyBetween.gap("inline")}
  height: 52px;
  padding-inline: 20px 10px;
  border-bottom: 1px solid ${theme.color.border};
  ${theme.color.text.asColor}
  font: 560 1rem ${theme.font.sans};

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @media (max-width: 520px) {
    padding-inline: 12px 4px;
    font-size: .94rem;
  }
`;

export const Body = styled.div`
  & pre {
    overflow-x: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    padding: 20px;
    background: transparent !important;
    font: clamp(.8125rem, 1.08vw, .9375rem)/1.65 ${theme.font.mono};
    letter-spacing: -.025em;
    tab-size: 2;
    @media (max-width: 1020px) { padding: 16px; font-size: .8125rem; }
    @media (max-width: 520px) { padding: 12px; font-size: clamp(.75rem, 3.4vw, .875rem); }
  }
  & code {
    font: inherit;
  }
`;

const CopyTrigger = styled.button`
  ${theme.flex.center}
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: ${theme.radius.md};
  ${theme.color.textSecondary.asColor}
  ${theme.color.ghost.interactive.asBg}
  ${theme.motion.transition("colors")}
  ${theme.icon.size(theme.size(3.5))}
  cursor: pointer;
  ${theme.state.hover(theme.color.brand.asColor)}
  ${theme.state.focusRing}

  &[data-copied] {
    ${theme.color.success.asColor}
  }
`;
