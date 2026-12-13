import type { ShikiTransformer } from "shiki";

export const SHIKI_OPTIONS = {
  themes: { light: "github-light", dark: "github-dark" },
  defaultColor: false,
  // Keep GitHub's hues with enough contrast on the site's light panels.
  colorReplacements: { "github-light": { "#e36209": "#b94c06", "#d73a49": "#c73141" } },
} as const;

/** Labels a code block with its language and the `title="…"` from its fence meta, for the block's header. */
export const labelTransformer: ShikiTransformer = {
  name: "clientdb:label",
  pre(node) {
    node.properties["data-language"] = this.options.lang;
    const title = /title="([^"]+)"/.exec(this.options.meta?.__raw ?? "")?.[1];
    if (title) node.properties["data-title"] = title;
  },
};
