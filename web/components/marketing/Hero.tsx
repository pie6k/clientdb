"use client";

import { ArrowRightIcon, DatabaseIcon, LaptopIcon, LayoutTemplateIcon, ServerIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import styled from "styled-components";
import { Button } from "../../ui/components/Button";
import { theme } from "../../ui/theme";
import { Container, Lead } from "./primitives";

const LAYERS: { icon: LucideIcon; where: string; title: string; text: string; ours?: boolean }[] = [
  { icon: DatabaseIcon, where: "Yours", title: "Postgres", text: "Your tables, unchanged" },
  { icon: ServerIcon, where: "@clientdb/server", title: "One route on your server", text: "Checks your permission rules", ours: true },
  { icon: LaptopIcon, where: "@clientdb/client", title: "A copy on each device", text: "Queries, writes, offline", ours: true },
  { icon: LayoutTemplateIcon, where: "Yours", title: "Your components", text: "Re-render when data changes" },
];

export function Hero() {
  return (
    <Backdrop aria-labelledby="hero-title">
      <Layout>
        <Copy>
          <Title id="hero-title">
            Your Postgres data on every user&rsquo;s device, <NoWrap>always in sync.</NoWrap>
          </Title>
          <HeroLead>
            clientdb is a TypeScript library for apps on Postgres. It gives each user a copy of the data they&rsquo;re
            allowed to see, keeps it on their device, and syncs every change both ways. Your screens read it instantly,
            with no endpoints to write.
          </HeroLead>
          <Actions>
            <Button size="lg" asChild>
              <Link href="/docs/quick-start">
                Add it to your app <ArrowRightIcon />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="#why">Why it exists</Link>
            </Button>
          </Actions>
        </Copy>
        <Scope aria-label="What clientdb covers">
          <ScopeLabel>Where it sits in your app</ScopeLabel>
          <Layers>
            {LAYERS.map(({ icon: Icon, where, title, text, ours }) => (
              <Layer key={title} data-ours={ours || undefined}>
                <Icon aria-hidden />
                <Where>{where}</Where>
                <LayerTitle>{title}</LayerTitle>
                <LayerText>{text}</LayerText>
              </Layer>
            ))}
          </Layers>
          <ScopeNote>You keep your database, your auth and your hosting. clientdb is the layer in between.</ScopeNote>
        </Scope>
      </Layout>
    </Backdrop>
  );
}

const Backdrop = styled.section`
  position: relative;
  overflow: hidden;
  isolation: isolate;

  &::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background-image:
      linear-gradient(${theme.color.border.alpha(60)} 1px, transparent 1px),
      linear-gradient(90deg, ${theme.color.border.alpha(60)} 1px, transparent 1px);
    background-size: ${theme.size(12)} ${theme.size(12)};
    mask-image: linear-gradient(${theme.color.canvas}, transparent 70%);
  }
`;

const Layout = styled(Container)`
  ${theme.flex.column.gap("region")}
  padding-block: ${theme.size(16)} ${theme.inset.band};

  ${theme.media.lg} {
    padding-top: ${theme.size(20)};
  }
`;

const Copy = styled.div`
  ${theme.flex.column.alignCenter.gap("block")}
  max-width: ${theme.size(240)};
  margin-inline: auto;
  text-align: center;
`;

const Title = styled.h1`
  ${theme.type.hero.balance}
`;

const NoWrap = styled.span`
  white-space: nowrap;
`;

const HeroLead = styled(Lead)`
  max-width: ${theme.size(170)};
`;

const Actions = styled.div`
  ${theme.flex.wrap.justifyCenter.gap("inline")}
`;

const Scope = styled.div`
  ${theme.flex.column.alignCenter.gap("related")}
  width: 100%;
  max-width: ${theme.size(250)};
  margin-inline: auto;
`;

const ScopeLabel = styled.p`
  ${theme.type.caption.medium.uppercase.tracking("wide")}
  ${theme.color.textSecondary.asColor}
`;

const Layers = styled.ol`
  ${theme.grid.gap("related")}
  width: 100%;
  padding: 0;
  list-style: none;

  ${theme.media.sm} {
    ${theme.grid.columns(2)}
  }
  ${theme.media.lg} {
    ${theme.grid.columns(4)}
  }
`;

const Layer = styled.li`
  ${theme.flex.column.gap("tight")}
  position: relative;
  padding: ${theme.size(4)};
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.xl};
  ${theme.color.canvas.asBg}
  ${theme.icon.size(theme.size(5))}
  ${theme.icon.color(theme.color.textSecondary)}

  &[data-ours] {
    border-color: ${theme.color.brand.alpha(45)};
    ${theme.color.brandTint.asBg}
    ${theme.icon.color(theme.color.brand)}
  }

  ${theme.media.lg} {
    & + &::before {
      content: "⇄";
      position: absolute;
      left: calc(-1 * ${theme.gap.related} / 2);
      top: 50%;
      transform: translate(-50%, -50%);
      ${theme.type.body.secondary}
    }
  }
`;

const Where = styled.span`
  margin-top: ${theme.size(1)};
  ${theme.type.caption.mono.secondary}

  [data-ours] > & {
    ${theme.color.brand.asColor}
  }
`;

const LayerTitle = styled.span`
  ${theme.type.heading}
`;

const LayerText = styled.span`
  ${theme.type.body.secondary}
`;

const ScopeNote = styled.p`
  ${theme.type.body.secondary.center.pretty}
`;
