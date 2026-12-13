"use client";

import styled from "styled-components";
import { theme } from "../ui/theme";

export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Brand href={href} aria-label="clientdb home">
      <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
        <ellipse cx="16" cy="7" rx="14" ry="5.5" />
        <path d="M2 11q14 8 28 0v5c0 7.4-28 7.4-28 0ZM2 20q14 8 28 0v5c0 7.4-28 7.4-28 0Z" />
      </svg>
      clientdb
    </Brand>
  );
}

const Brand = styled.a`
  && {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    font-size: 1.65rem;
    font-weight: 690;
    letter-spacing: -.055em;
    line-height: 1.3;
    ${theme.color.text.asColor}
    ${theme.state.hover(theme.color.brand.asColor)}

    @media (max-width: 520px) {
      font-size: 1.35rem;
      gap: 6px;
    }
  }
  svg {
    width: 1.15em;
    height: 1.15em;
    ${theme.color.brand.asColor}
  }
`;
