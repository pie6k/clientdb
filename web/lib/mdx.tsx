import { evaluate } from "@mdx-js/mdx";
import rehypeShiki from "@shikijs/rehype";
import type { Root } from "mdast";
import * as runtime from "react/jsx-runtime";
import type { ComponentProps } from "react";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { CodeBlock, DocLink, Heading2, Heading3, Table } from "../components/docs/mdxComponents";
import { DataFlow } from "../components/docs/DataFlow";
import { headingAliases } from "./headingAliases";
import { labelTransformer, SHIKI_THEMES } from "./highlight";

/** Repeat column labels when the phone layout stacks each table row. */
function mobileTableLabels() {
  return (tree: Root) => {
    for (const table of tree.children) {
      if (table.type !== "table") continue;
      const [header, ...rows] = table.children;
      if (!header) continue;
      const labels = header.children.map((cell) => cell.children.map((part) => "value" in part ? part.value : "").join(""));
      for (const row of rows) {
        row.children.forEach((cell, i) => {
          cell.data = { ...cell.data, hProperties: { "data-column": labels[i] } };
        });
      }
    }
  };
}

/** Compiles a docs page and renders it with the site's components. Runs at build time (static params). */
export async function renderMdx(source: string, slug: string) {
  const aliases = headingAliases[slug];
  function withAliases(Heading: typeof Heading2) {
    return function Section({ id, children, ...props }: ComponentProps<"h2">) {
      return (
        <Heading id={id} {...props}>
          {id && aliases?.[id]?.map((alias) => (
            <span key={alias} id={alias} className="previous-heading" aria-hidden="true" />
          ))}
          {children}
        </Heading>
      );
    };
  }
  const components = {
    pre: CodeBlock,
    a: DocLink,
    h2: withAliases(Heading2),
    h3: withAliases(Heading3),
    table: Table,
    DataFlow,
  };
  const { default: Content } = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkGfm, mobileTableLabels],
    rehypePlugins: [rehypeSlug, [rehypeShiki, { themes: SHIKI_THEMES, defaultColor: false, transformers: [labelTransformer] }]],
  });
  return <Content components={components} />;
}
