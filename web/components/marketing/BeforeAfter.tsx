"use client";

import styled from "styled-components";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/components/Tabs";
import { theme } from "../../ui/theme";
import { CodeTabs } from "./CodeTabs";
import { Container, Section, SectionHeader } from "./primitives";
import type { HighlightedSnippets } from "./snippets";

/**
 * Counted in the token benchmark's reference implementations (pie6k/clientdb-token-benchmark, `reference/`): the same
 * 11 issue-tracker features built with Next.js server actions and with clientdb.
 */
const MEASURED = [
  { before: "18", after: "1", label: "endpoints on your server", detail: "server actions → one sync route" },
  { before: "24", after: "0", label: "cache refreshes", detail: "to keep other screens up to date" },
];

/**
 * PLACEHOLDER: how many times fewer tokens a coding agent spends building the benchmark features with clientdb.
 * The token benchmark hasn't run yet; set this (e.g. "3×") from its results. The stat stays hidden while null.
 */
const AGENT_TOKENS_RATIO: string | null = null;

export function BeforeAfter({ snippets }: { snippets: HighlightedSnippets }) {
  return (
    <Section aria-labelledby="before-after-title" id="before-after">
      <Container>
        <SectionHeader
          id="before-after-title"
          eyebrow="Less code to write"
          title="Before and after: the same app, without endpoints"
          lead="One project's todo list with a checkbox, written the usual way and with clientdb. The permission checks move into one rules file; the fetching, spinners and refetching disappear."
        />
        <Stats>
          {MEASURED.map((stat) => (
            <Stat key={stat.label}>
              <StatValue>
                <s>{stat.before}</s> → {stat.after}
              </StatValue>
              <StatLabel>{stat.label}</StatLabel>
              <StatDetail>{stat.detail}</StatDetail>
            </Stat>
          ))}
          {AGENT_TOKENS_RATIO && (
            <Stat>
              <StatValue>{AGENT_TOKENS_RATIO}</StatValue>
              <StatLabel>fewer tokens for your coding agent</StatLabel>
              <StatDetail>to build the same features</StatDetail>
            </Stat>
          )}
        </Stats>
        <Footnote>
          Counted in one issue tracker built twice, with Next.js server actions and with clientdb: projects, issues,
          labels, comments, due dates, permissions, filters and members. Both come to about 1,000 lines; the clientdb
          one spends them on screens instead of endpoints, and every change in it shows instantly.
        </Footnote>
        <Tabs defaultValue="normal">
          <TabRow>
            <TabsList>
              <TabsTrigger value="normal">Usual backend</TabsTrigger>
              <TabsTrigger value="clientdb">clientdb</TabsTrigger>
            </TabsList>
          </TabRow>
          <TabsContent value="normal">
            <CodeTabs
              label="Usual backend files"
              snippets={snippets}
              tabs={[
                {
                  id: "query",
                  label: "Query",
                  badge: "Checks permissions",
                  description: "An endpoint to list a project's todos. It checks membership, and hides private todos from non-admins.",
                  files: ["normalQuery"],
                },
                {
                  id: "mutation",
                  label: "Mutation",
                  badge: "Checks permissions again",
                  description: "An endpoint to check off a todo. The same rules, written again in a slightly different way.",
                  files: ["normalMutation"],
                },
                {
                  id: "view",
                  label: "View",
                  description: "The screen fetches the list, shows a spinner and errors, and refetches after every change.",
                  files: ["normalView"],
                },
              ]}
            />
          </TabsContent>
          <TabsContent value="clientdb">
            <CodeTabs
              label="clientdb files"
              snippets={snippets}
              tabs={[
                {
                  id: "permissions",
                  label: "Permissions",
                  badge: "Defined once",
                  description:
                    "Who can see and change what, for every model. Every read and every write, from every device, goes through these rules.",
                  files: ["permissionsBase", "permissionsTodo", "permissionsIndex"],
                },
                {
                  id: "view",
                  label: "View",
                  description:
                    "The screen reads todos that are already on the device. Checking one off shows at once and saves in the background.",
                  files: ["clientLive", "clientUseLive"],
                },
              ]}
            />
          </TabsContent>
        </Tabs>
      </Container>
    </Section>
  );
}

const Stats = styled.div`
  ${theme.grid.gap("related")}
  max-width: ${theme.size(200)};
  margin-inline: auto;

  ${theme.media.sm} {
    grid-template-columns: repeat(auto-fit, minmax(${theme.size(56)}, 1fr));
  }
`;

const Stat = styled.div`
  ${theme.flex.column.alignCenter.gap("tight")}
  ${theme.surface.panel.padding}
  ${theme.color.canvas.asBg}
  text-align: center;
`;

const StatValue = styled.span`
  ${theme.type.headline.tabular}

  s {
    ${theme.color.textSecondary.asColor}
    text-decoration-thickness: 2px;
  }
`;

const StatLabel = styled.span`
  ${theme.type.body.medium}
`;

const StatDetail = styled.span`
  ${theme.type.caption.secondary}
`;

const Footnote = styled.p`
  max-width: ${theme.size(170)};
  margin: ${theme.gap.related} auto ${theme.gap.section};
  ${theme.type.caption.secondary.center.pretty}
`;

const TabRow = styled.div`
  ${theme.flex.justifyCenter}
  margin-bottom: ${theme.gap.block};
`;
