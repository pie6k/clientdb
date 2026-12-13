"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import styled from "styled-components";
import { Button } from "../ui/components/Button";
import { theme } from "../ui/theme";
import { SCHEME_ATTRIBUTE } from "../ui/theme/values/colors";
import { currentScheme, setScheme } from "./colorScheme";

// Both the pre-paint system preference listener and the toggle update this attribute.
function subscribeToScheme(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributeFilter: [SCHEME_ATTRIBUTE] });
  return () => observer.disconnect();
}

/** Switches between light and dark. Both icons render; CSS shows the one for the scheme, so there is no hydration flash. */
export function ThemeToggle() {
  const pressed = useSyncExternalStore(subscribeToScheme, () => currentScheme() === "dark", () => undefined);
  return (
    <Toggle
      variant="ghost"
      size="icon-sm"
      aria-label="Toggle dark mode"
      aria-pressed={pressed}
      onClick={() => setScheme(currentScheme() === "dark" ? "light" : "dark")}
    >
      <SunIcon data-icon="sun" />
      <MoonIcon data-icon="moon" />
    </Toggle>
  );
}

const Toggle = styled(Button)`
  && {
    width: 40px;
    height: 40px;
    ${theme.color.text.asColor}
    ${theme.state.hover(theme.color.brand.asColor)}
    svg { width: 19px; height: 19px; }
    cursor: pointer;
  }

  & [data-icon="sun"] {
    display: none;
  }
  [data-scheme="dark"] & [data-icon="sun"] {
    display: block;
  }
  [data-scheme="dark"] & [data-icon="moon"] {
    display: none;
  }
`;
