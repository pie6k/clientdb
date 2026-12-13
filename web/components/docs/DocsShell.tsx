"use client";

import { MenuIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import styled from "styled-components";
import type { NavSection } from "../../lib/docs";
import { theme } from "../../ui/theme";
import { HEADER_HEIGHT, SiteHeader } from "../SiteHeader";

/** Sidebar navigation beside the page; a drawer below `lg`. */
export function DocsShell({ nav, children }: { nav: NavSection[]; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const sidebar = document.getElementById("docs-nav");
    const current = sidebar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (sidebar && current && sidebar.clientHeight) {
      const top = current.getBoundingClientRect().top - sidebar.getBoundingClientRect().top;
      if (top < 0 || top + current.offsetHeight > sidebar.clientHeight) {
        sidebar.scrollTop += top - sidebar.clientHeight / 3;
      }
    }
    if (!open) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, pathname]);

  const menu = (
    <MenuButton type="button" onClick={() => setOpen((value) => !value)} aria-label="Menu" aria-expanded={open} aria-controls="docs-nav">
      {open ? <XIcon /> : <MenuIcon />}
      <span>Menu</span>
    </MenuButton>
  );
  return (
    <>
      <SiteHeader menu={menu} />
      <Layout>
        <Sidebar id="docs-nav" data-open={open || undefined} aria-label="Docs">
          {nav.map((section) => (
            <Group key={section.title}>
              <GroupTitle>{section.title}</GroupTitle>
              <ul>
                {section.pages.map((page) => (
                  <li key={page.href}>
                    <NavItem href={page.href} onClick={() => setOpen(false)} aria-current={pathname === page.href ? "page" : undefined}>
                      {page.navTitle}
                    </NavItem>
                  </li>
                ))}
              </ul>
            </Group>
          ))}
        </Sidebar>
        <Main id="main">{children}</Main>
      </Layout>
    </>
  );
}

const Layout = styled.div`
  width: var(--site-width);
  margin-inline: auto;

  ${theme.media.lg} {
    ${theme.grid.columns("13rem minmax(0, 1fr)")}
    column-gap: ${theme.size(10)};
  }
`;

const MenuButton = styled.button`
  ${theme.flex.center.gap("tight")}
  height: 40px;
  padding-inline: 10px;
  border-radius: ${theme.radius.md};
  ${theme.color.ghost.interactive.asBg}
  ${theme.icon.size("20px")}
  cursor: pointer;
  &[aria-expanded="true"] {
    ${theme.color.highlight.asSurface}
  }
  @media (max-width: 359px) { span { display: none; } }
  ${theme.media.lg} { display: none; }
`;

const Sidebar = styled.nav`
  ${theme.flex.column.gap("section")}
  padding-block: ${theme.size(11)};
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: ${theme.color.border} transparent;

  ${theme.media.belowLg} {
    display: none;
    position: fixed;
    inset: ${HEADER_HEIGHT} 0 0;
    z-index: ${theme.z.floating};
    padding: ${theme.size(6)} 5%;
    ${theme.color.canvas.asBg}

    &[data-open] {
      display: flex;
    }
  }

  ${theme.media.lg} {
    position: sticky;
    top: ${HEADER_HEIGHT};
    align-self: start;
    max-height: calc(100vh - ${HEADER_HEIGHT});
    padding-right: ${theme.size(2)};
  }
`;

const Group = styled.div`
  ${theme.flex.column.gap("inline")}

  ul {
    ${theme.flex.column}
    border-left: 1px solid ${theme.color.border};
  }
`;

const GroupTitle = styled.p`
  font-weight: 600;
  letter-spacing: -.025em;
`;

const NavItem = styled(Link)`
  display: block;
  margin-left: -1px;
  padding: 6px 14px;
  border-left: 2px solid transparent;
  font-size: .9375rem;
  line-height: 1.45;
  ${theme.color.textSecondary.asColor}
  ${theme.media.belowLg} {
    padding-block: 10px;
    font-size: 1rem;
  }
  ${theme.motion.transition("colors")}
  ${theme.state.hover(`color: ${theme.color.text}; border-left-color: ${theme.color.textSecondary};`)}

  &[aria-current] {
    ${theme.color.brand.asColor}
    ${theme.color.brandTint.asBg}
    border-radius: 0 ${theme.radius.sm} ${theme.radius.sm} 0;
    border-left-color: ${theme.color.brand};
    font-weight: 550;
  }
  &:focus-visible {
    outline: 2px solid ${theme.color.focus};
    outline-offset: -2px;
  }
`;

const Main = styled.main`
  min-width: 0;
`;
