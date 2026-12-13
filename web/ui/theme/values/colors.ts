export type ColorScheme = "light" | "dark";

/** The attribute on `<html>` that switches the color scheme: `data-scheme="dark"`. */
export const SCHEME_ATTRIBUTE = "data-scheme";

/** Shared by the landing page, docs, and portalled controls such as search. */
const paper = { light: "#fafbf9", dark: "#0c0f15" };
const surface = { light: "#fff", dark: "#131821" };
const ink = { light: "#14171a", dark: "#f2f4f8" };
const rule = { light: "#d8dcd9", dark: "#303847" };
const accent = { light: "#173df1", dark: "#809fff" };
const onAccent = { light: "#fff", dark: "#081127" };
const tint = { light: "#edf1ff", dark: "#182748" };
const hover = { light: "#f6f8fc", dark: "#1d2433" };

/**
 * Every color role, per scheme. A role names what a color is for, never what it looks like, so a scheme or a theme
 * changes the look by changing values here; components never branch on the scheme. The values started as shadcn's
 * new-york neutral tokens, so the ported components match the shadcn reference.
 *
 * Interaction states are not roles: `theme.color` derives hover and active from a fill (see `STATE_DERIVATION`).
 * The `*Hover` roles below exist only where the resting color is transparent or a translucent tint whose hover isn't
 * a step of it.
 */
export const COLOR_ROLES = {
  /** The page. */
  canvas: paper,
  /** Cards and other surfaces raised off the page. */
  raised: surface,
  /** Popovers, menus and other floating surfaces. */
  overlay: surface,
  /** Wells, placeholders and quiet fills set into a surface. */
  sunken: hover,
  /** Behind a modal: dims the page. */
  scrim: { light: "oklch(0 0 0 / 50%)", dark: "oklch(0 0 0 / 50%)" },

  text: ink,
  /** Supporting text: descriptions, metadata, placeholders' neighbors. */
  textSecondary: { light: "#4c5158", dark: "#b6becb" },
  muted: { light: "#666e78", dark: "#929cac" },
  control: { light: "#858b96", dark: "#778499" },

  border: rule,
  borderControl: rule,

  /** The primary action and selection. */
  accent,
  accentHover: { light: "#0e2abb", dark: "#a2b9ff" },
  onAccent,
  /** Secondary actions: a quiet solid fill. */
  neutral: hover,
  onNeutral: ink,
  /** The hovered or highlighted item of a menu, list or ghost control. */
  highlight: tint,
  onHighlight: accent,

  /** Destructive text, icons and borders. */
  danger: { light: "oklch(0.577 0.245 27.325)", dark: "oklch(0.704 0.191 22.216)" },
  /** Destructive buttons and badges: softened in the dark, where the full red glares. */
  dangerFill: {
    light: "oklch(0.577 0.245 27.325)",
    dark: "color-mix(in oklab, oklch(0.704 0.191 22.216) 60%, transparent)",
  },
  onDanger: { light: "oklch(1 0 0)", dark: "oklch(1 0 0)" },

  /** The border a focused control takes. */
  focus: { light: "#6378ce", dark: "#89a6ff" },
  /** The ring around a focused control. */
  focusRing: {
    light: "color-mix(in oklab, #6378ce 50%, transparent)",
    dark: "color-mix(in oklab, #89a6ff 50%, transparent)",
  },
  /** The ring around an invalid control. */
  focusRingDanger: {
    light: "color-mix(in oklab, oklch(0.577 0.245 27.325) 20%, transparent)",
    dark: "color-mix(in oklab, oklch(0.704 0.191 22.216) 40%, transparent)",
  },

  /** The fill of inputs, selects and textareas. */
  field: surface,
  /** Outlined buttons at rest and hovered. */
  outline: surface,
  outlineHover: tint,
  /** Ghost buttons hovered. */
  ghostHover: tint,
  /** Select triggers hovered: only the dark scheme's translucent field lightens. */
  fieldHover: { light: "transparent", dark: "color-mix(in oklab, oklch(1 0 0 / 15%) 50%, transparent)" },
  /** A chosen option's tint, behind a selected choice card. */
  selectedTint: {
    light: "color-mix(in oklab, oklch(0.205 0 0) 5%, transparent)",
    dark: "color-mix(in oklab, oklch(0.922 0 0) 10%, transparent)",
  },

  /** A switch's track when off, and its thumb off and on. */
  track: { light: "oklch(0.922 0 0)", dark: "color-mix(in oklab, oklch(1 0 0 / 15%) 80%, transparent)" },
  thumb: { light: "oklch(1 0 0)", dark: "oklch(0.985 0 0)" },
  thumbOn: { light: "oklch(1 0 0)", dark: "oklch(0.205 0 0)" },

  /** Tab labels at rest; a selected tab's fill and edge (the dark scheme outlines it). */
  tabText: { light: "color-mix(in oklab, oklch(0.145 0 0) 60%, transparent)", dark: "oklch(0.708 0 0)" },
  tabSelected: { light: "oklch(1 0 0)", dark: "color-mix(in oklab, oklch(1 0 0 / 15%) 30%, transparent)" },
  tabSelectedBorder: { light: "transparent", dark: "oklch(1 0 0 / 15%)" },

  /** Keys and chips set on an inverse surface, such as a shortcut inside a tooltip. */
  inverseTint: {
    light: "color-mix(in oklab, oklch(1 0 0) 20%, transparent)",
    dark: "color-mix(in oklab, oklch(0.145 0 0) 10%, transparent)",
  },

  /** A destructive menu item under the pointer or keyboard. */
  dangerHighlight: {
    light: "color-mix(in oklab, oklch(0.577 0.245 27.325) 10%, transparent)",
    dark: "color-mix(in oklab, oklch(0.704 0.191 22.216) 20%, transparent)",
  },
  /** A selected day hovered: the dark scheme lets the hover win over the selection, the light one keeps it. */
  selectedHover: {
    light: "oklch(0.205 0 0)",
    dark: "color-mix(in oklab, oklch(0.269 0 0) 50%, transparent)",
  },
  onSelectedHover: { light: "oklch(0.985 0 0)", dark: "oklch(0.985 0 0)" },
  /** Knobs that stay white in either scheme: slider thumbs, the gap around a focused handle's ring. */
  knob: { light: "oklch(1 0 0)", dark: "oklch(1 0 0)" },

  /** clientdb's brand: highlights, diagrams, the active docs link. */
  brand: accent,
  onBrand: onAccent,
  /** A quiet tint of the brand behind callouts and selected rows. */
  brandTint: tint,
  /** Code blocks and inline code. */
  code: surface,
  /** Something to watch out for. */
  warning: { light: "oklch(0.666 0.179 58.318)", dark: "oklch(0.828 0.189 84.429)" },

  /** Done, healthy, complete. */
  success: { light: "oklch(0.723 0.219 149.579)", dark: "oklch(0.792 0.209 151.711)" },

  sidebar: { light: "oklch(0.985 0 0)", dark: "oklch(0.205 0 0)" },
  sidebarText: { light: "oklch(0.145 0 0)", dark: "oklch(0.985 0 0)" },
  sidebarAccent: { light: "oklch(0.205 0 0)", dark: "oklch(0.488 0.243 264.376)" },
  sidebarOnAccent: { light: "oklch(0.985 0 0)", dark: "oklch(0.985 0 0)" },
  sidebarHighlight: { light: "oklch(0.97 0 0)", dark: "oklch(0.269 0 0)" },
  sidebarOnHighlight: { light: "oklch(0.205 0 0)", dark: "oklch(0.985 0 0)" },
  sidebarBorder: { light: "oklch(0.922 0 0)", dark: "oklch(1 0 0 / 10%)" },
  sidebarFocus: { light: "oklch(0.708 0 0)", dark: "oklch(0.556 0 0)" },

  chart1: { light: "oklch(0.87 0 0)", dark: "oklch(0.87 0 0)" },
  chart2: { light: "oklch(0.556 0 0)", dark: "oklch(0.556 0 0)" },
  chart3: { light: "oklch(0.439 0 0)", dark: "oklch(0.439 0 0)" },
  chart4: { light: "oklch(0.371 0 0)", dark: "oklch(0.371 0 0)" },
  chart5: { light: "oklch(0.269 0 0)", dark: "oklch(0.269 0 0)" },
} satisfies Record<string, Record<ColorScheme, string>>;

export type ColorRole = keyof typeof COLOR_ROLES;

/** Non-color values that differ per scheme. */
export const SCHEME_EFFECTS = {
  /** A decorative photo behind content: dimmed and desaturated in the dark so it doesn't glare. */
  backdropImageFilter: { light: "none", dark: "brightness(0.2) grayscale(100%)" },
  /** `display` for an asset drawn for one scheme, such as a screenshot taken in light or in dark. */
  lightOnlyDisplay: { light: "block", dark: "none" },
  darkOnlyDisplay: { light: "none", dark: "block" },
} satisfies Record<string, Record<ColorScheme, string>>;

/**
 * How hover and active follow from a fill: mixed toward the page in OKLab by these shares. One rule for every fill
 * and both schemes, since moving toward the page softens a dark fill on a light page and a light fill on a dark one.
 */
export const STATE_DERIVATION = { hoverPercent: 10, activePercent: 18 };
