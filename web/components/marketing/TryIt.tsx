"use client";

import Link from "next/link";
import styled from "styled-components";
import { theme } from "../../ui/theme";
import { HundredKDemo } from "../demos/HundredKDemo";
import { TwoDevicesDemo } from "../demos/TwoDevicesDemo";
import { Container, Section, SectionHeader } from "./primitives";

/** From bench/RESULTS.md: one machine, local Postgres 16, Node 22. */
const NUMBERS = [
  { value: "~1 ms", label: "for the server to check and save a change" },
  { value: "~2 ms", label: "until a teammate's open app shows it" },
  { value: "0.15 s", label: "to load 25,000 rows on a fresh device" },
  { value: "177 bytes", label: "of memory per row in the browser" },
];

export function TryIt() {
  return (
    <Section aria-labelledby="try-title" id="try-it">
      <Container>
        <SectionHeader
          id="try-title"
          eyebrow="Live demos"
          title="Try it: two devices in sync, and 100,000 rows"
          lead="Both demos run the real clientdb client in your browser, against a server simulated in memory."
        />
        <Demo>
          <DemoHeader>
            <DemoTitle>Two devices, one list</DemoTitle>
            <DemoText>
              Check a task on one device and watch the other. Take one offline, make a few changes, and bring it back:
              the changes wait on the device and are sent when it reconnects.
            </DemoText>
          </DemoHeader>
          <TwoDevicesDemo />
        </Demo>
        <Demo>
          <DemoHeader>
            <DemoTitle>100,000 issues, filtered as you type</DemoTitle>
            <DemoText>
              Lists, filters, sorting and search run on data that&rsquo;s already in the browser, so they never wait for
              the network.
            </DemoText>
          </DemoHeader>
          <Numbers>
            {NUMBERS.map((number) => (
              <Tile key={number.label}>
                <Value>{number.value}</Value>
                <Label>{number.label}</Label>
              </Tile>
            ))}
          </Numbers>
          <HundredKDemo />
          <Footnote>
            Server numbers are measured on one machine with local Postgres, so they exclude network time.{" "}
            <Link href="/docs/reference/benchmarks">Full benchmarks</Link>
          </Footnote>
        </Demo>
      </Container>
    </Section>
  );
}

const Demo = styled.div`
  ${theme.flex.column.gap("block")}
  max-width: ${theme.size(240)};
  margin-inline: auto;

  & + & {
    margin-top: ${theme.gap.region};
  }
`;

const DemoHeader = styled.div`
  ${theme.flex.column.alignCenter.gap("inline")}
  text-align: center;
`;

const DemoTitle = styled.h3`
  ${theme.type.title.balance}
`;

const DemoText = styled.p`
  max-width: ${theme.size(160)};
  ${theme.type.body.secondary.pretty}
`;

const Numbers = styled.div`
  ${theme.grid.columns(2).gap("related")}

  ${theme.media.lg} {
    ${theme.grid.columns(4)}
  }
`;

const Tile = styled.div`
  ${theme.flex.column.gap("tight")}
  ${theme.surface.panel.padding}
  ${theme.color.canvas.asBg}
`;

const Value = styled.span`
  ${theme.type.display.tabular}
  font-size: clamp(1.5rem, 3.5vw, 2rem);
`;

const Label = styled.span`
  ${theme.type.body.secondary}
`;

const Footnote = styled.p`
  ${theme.type.caption.secondary.center}

  a {
    ${theme.color.brand.asColor}
    ${theme.state.underlineOnHover}
  }
`;
