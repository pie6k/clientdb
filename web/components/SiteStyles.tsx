"use client";

import { createGlobalStyle } from "styled-components";
import { theme } from "../ui/theme";

/** Site-wide styles on top of the theme's reset: highlighted code in both schemes, selection, anchors. */
export const SiteStyles = createGlobalStyle`
  html {
    /* Short names for the CSS modules and SVG artwork. */
    --ink: ${theme.color.text};
    --body: ${theme.color.textSecondary};
    --accent: ${theme.color.brand};
    --accent-hover: ${theme.color.accentHover};
    --on-accent: ${theme.color.onBrand};
    --paper: ${theme.color.canvas};
    --surface: ${theme.color.raised};
    --rule: ${theme.color.border};
    --tint: ${theme.color.brandTint};
    --hover: ${theme.color.sunken};
    --focus: ${theme.color.focus};
    --muted: ${theme.color.muted};
    --control: ${theme.color.control};
    --mono: ${theme.font.mono};
    --site-width: min(1160px, 88%);
    @media (max-width: 1020px) { --site-width: 92%; }
    @media (max-width: 800px) { --site-width: min(90%, 600px); }
    --header-height: 84px;
    @media (max-height: 820px) { --header-height: 72px; }
    @media (max-width: 800px) { --header-height: 68px; }
    scroll-padding-top: ${theme.size(20)};
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  body {
    font-weight: 450;
    letter-spacing: -.015em;
  }

  a:focus-visible {
    outline: 2px solid ${theme.color.brand};
    outline-offset: 3px;
  }

  ::selection {
    ${theme.color.brand.alpha(25).asBg}
  }

  /* Shiki renders both themes as variables (defaultColor: false); the scheme picks one. */
  .shiki,
  .shiki span {
    color: var(--shiki-light);
    font-style: var(--shiki-light-font-style);
    font-weight: var(--shiki-light-font-weight);
  }
  [data-scheme="dark"] .shiki,
  [data-scheme="dark"] .shiki span {
    color: var(--shiki-dark);
    font-style: var(--shiki-dark-font-style);
    font-weight: var(--shiki-dark-font-weight);
  }
  @media (prefers-color-scheme: dark) {
    html:not([data-scheme]) .shiki,
    html:not([data-scheme]) .shiki span { color: var(--shiki-dark); }
  }
`;
