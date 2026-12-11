"use client";

import {
  ArrowRightIcon,
  AtomIcon,
  CloudOffIcon,
  DatabaseIcon,
  LayersIcon,
  RadioIcon,
  SmartphoneIcon,
  Undo2Icon,
  UserCheckIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import styled from "styled-components";
import { theme } from "../../ui/theme";
import { Container, Section, SectionHeader } from "./primitives";

const FEATURES: { icon: LucideIcon; title: string; text: string; href: string }[] = [
  {
    icon: CloudOffIcon,
    title: "Works offline",
    text: "Data is saved on the device, so the app opens without a network. Changes wait in a queue and are sent in order once it's back.",
    href: "/docs/storage",
  },
  {
    icon: RadioIcon,
    title: "Realtime, or plain HTTP",
    text: "Changes reach other open apps over a WebSocket. On serverless hosts like Vercel, it syncs over HTTP instead.",
    href: "/docs/transports/websocket",
  },
  {
    icon: UserCheckIcon,
    title: "Access changes show live",
    text: "Add someone to a project and its todos appear on their screen; remove them and the todos disappear, with no reload.",
    href: "/docs/server/access-changes",
  },
  {
    icon: Undo2Icon,
    title: "Undo and transactions",
    text: "Group changes so they're saved together, and undo the last change with one call.",
    href: "/docs/client/transactions",
  },
  {
    icon: DatabaseIcon,
    title: "Your own Postgres",
    text: "Data stays in your tables, with no hosted backend or separate sync server. Remove clientdb and it's where it always was.",
    href: "/docs/server/postgres",
  },
  {
    icon: LayersIcon,
    title: "Big data loads in parts",
    text: "Models you don't mark eager, like comments, load the first time something reads them, and stay up to date after that.",
    href: "/docs/guides/load-modes",
  },
  {
    icon: AtomIcon,
    title: "React, MobX, or no framework",
    text: "Use live() or useLive() in React, plug in MobX, or use db.$computed() anywhere.",
    href: "/docs/client/reactivity",
  },
  {
    icon: SmartphoneIcon,
    title: "Web, iPhone and Mac",
    text: "A web app and a SwiftUI app on the same data, each with its own copy on the device. Android and Flutter are coming.",
    href: "/docs/swift",
  },
];

export function Included() {
  return (
    <Section aria-labelledby="included-title" id="included">
      <Container>
        <SectionHeader
          id="included-title"
          eyebrow="Included"
          title="What else comes with it"
          lead="Because every device holds its data and every change goes through one sync path, these come built in."
        />
        <Grid>
          {FEATURES.map(({ icon: Icon, title, text, href }) => (
            <Feature key={title} href={href}>
              <Icon aria-hidden />
              <FeatureTitle>{title}</FeatureTitle>
              <FeatureText>{text}</FeatureText>
              <More>
                Read more <ArrowRightIcon aria-hidden />
              </More>
            </Feature>
          ))}
        </Grid>
      </Container>
    </Section>
  );
}

const Grid = styled.div`
  ${theme.grid.gap("related")}

  ${theme.media.sm} {
    ${theme.grid.columns(2)}
  }
  ${theme.media.xl} {
    ${theme.grid.columns(4)}
  }
`;

const Feature = styled(Link)`
  ${theme.flex.column.gap("inline")}
  ${theme.surface.panel.padding}
  ${theme.color.canvas.asBg}
  ${theme.state.focusRing}
  ${theme.motion.transition("colors")}

  & > svg {
    width: ${theme.size(5)};
    height: ${theme.size(5)};
    ${theme.color.brand.asColor}
  }

  &:hover {
    border-color: ${theme.color.brand.alpha(40)};
  }
`;

const FeatureTitle = styled.h3`
  ${theme.type.heading}
`;

const FeatureText = styled.p`
  ${theme.type.body.secondary.pretty}
`;

const More = styled.span`
  ${theme.flex.alignCenter.gap("tight")}
  margin-top: auto;
  padding-top: ${theme.size(1)};
  ${theme.type.caption.medium}
  ${theme.color.brand.asColor}
  ${theme.icon.size(theme.size(3.5))}
`;
