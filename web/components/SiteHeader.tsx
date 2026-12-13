"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import styled from "styled-components";
import { theme } from "../ui/theme";
import { GitHubIcon } from "./GitHubIcon";
import { SearchButton } from "./SearchDialog";
import { GITHUB_URL } from "./site";
import { ThemeToggle } from "./ThemeToggle";
import { Wordmark } from "./Wordmark";

/** The header's height, which in-page anchors scroll clear of. */
export const HEADER_HEIGHT = "var(--header-height)";

const NAV_LINKS = [
  { href: "/docs", label: "Docs" },
  { href: "/docs/try", label: "Quickstart" },
  { href: "/docs/guides", label: "Guides" },
  { href: "/docs/public-api-overview", label: "API reference" },
];

export function SiteHeader({ menu }: { menu?: ReactNode }) {
  const pathname = usePathname();
  const inDocs = pathname.startsWith("/docs/") && !NAV_LINKS.some(({ href }) => pathname === href);
  return (
    <Bar>
      <SkipLink href="#main">Skip to content</SkipLink>
      <Inner>
        <Wordmark />
        <Nav aria-label="Main">
          {NAV_LINKS.map(({ href, label }) => (
            <NavLink key={href} href={href} aria-current={pathname === href ? "page" : inDocs && href === "/docs" ? "location" : undefined}>
              {label}
            </NavLink>
          ))}
        </Nav>
        <Actions>
          <SearchButton />
          <GitHub href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="clientdb on GitHub">
            <GitHubIcon /><span>GitHub</span>
          </GitHub>
          <ThemeToggle />
          {menu}
        </Actions>
      </Inner>
    </Bar>
  );
}

const Bar = styled.header`
  position: sticky;
  top: 0;
  z-index: ${theme.z.sticky};
  ${theme.color.canvas.asBg}
`;

const Inner = styled.div`
  ${theme.flex.alignCenter}
  gap: clamp(24px, 4vw, 64px);
  height: ${HEADER_HEIGHT};
  width: var(--site-width);
  margin-inline: auto;
  border-bottom: 1px solid ${theme.color.border};
  font-weight: 550;

  ${theme.media.belowLg} { gap: ${theme.gap.inline}; }
`;

const Nav = styled.nav`
  display: none;
  gap: clamp(20px, 2.3vw, 32px);

  ${theme.media.lg} {
    display: flex;
  }
`;

const NavLink = styled(Link)`
  ${theme.flex.alignCenter}
  min-height: 44px;
  ${theme.motion.transition("colors")}
  ${theme.state.hover(theme.color.brand.asColor)}

  &[aria-current] {
    ${theme.color.brand.asColor}
  }
`;

const Actions = styled.div`
  ${theme.flex.alignCenter}
  gap: 22px;
  margin-left: auto;
  margin-right: -10px;

  ${theme.media.belowLg} { gap: 6px; }
  ${theme.media.belowSm} { gap: 0; }
`;

const GitHub = styled.a`
  ${theme.flex.alignCenter.gap("inline")}
  min-height: 44px;
  ${theme.icon.size("1.15em")}
  ${theme.state.hover(theme.color.brand.asColor)}

  ${theme.media.belowMd} {
    width: 40px;
    justify-content: center;
    span { display: none; }
  }
`;

const SkipLink = styled.a`
  position: absolute;
  top: ${theme.size(2)};
  left: ${theme.size(2)};
  z-index: ${theme.z.overlay};
  ${theme.control.sm.layout.height.paddingX.radius}
  ${theme.color.accent.asSurface}
  ${theme.type.body}
  transform: translateY(-200%);

  &:focus-visible {
    transform: none;
  }
`;
