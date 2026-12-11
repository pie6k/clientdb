"use client";

import { ArrowRightIcon, DatabaseIcon, LaptopIcon, MonitorSmartphoneIcon, ShieldCheckIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styled, { keyframes } from "styled-components";
import { theme } from "../../ui/theme";
import { PermissionsDemo } from "./PermissionsDemo";
import { Container, Section, SectionHeader } from "./primitives";
import { SidebarCountDemo } from "./SidebarCountDemo";

const TERMS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: DatabaseIcon, title: "Data", text: "every row in your Postgres" },
  { icon: ShieldCheckIcon, title: "Permissions", text: "who may see and change which rows" },
  { icon: MonitorSmartphoneIcon, title: "Everything a user sees", text: "every list, count and button in your app" },
];

const STEPS: { title: string; text: string; picture: ReactNode }[] = [
  {
    title: "Write the permissions once",
    text: "A small rules file per model, in your server code, says who may read, create and change what. Every read and every write goes through it, so there's no endpoint to forget.",
    picture: <RulePicture />,
  },
  {
    title: "Send each device its whole share",
    text: "When Maya opens the app, her device downloads every row her rules allow and keeps it. After that it only receives changes.",
    picture: <LoadPicture />,
  },
  {
    title: "Compute every screen on the device",
    text: "Lists, counts and filters are queries on that local copy, so they're instant and always agree. A change shows at once and is sent to the server, which checks the same rules.",
    picture: <SidebarCountDemo mode="clientdb" />,
  },
];

export function Idea() {
  return (
    <Section aria-labelledby="idea-title" id="idea">
      <Container>
        <SectionHeader
          id="idea-title"
          eyebrow="The idea"
          title="Your app is a function of data and permissions"
          lead="Strip any screen down and it comes from two inputs: the data that exists, and what the person looking may see and change. Endpoints, caches and refetching are just ways of computing that again for every screen."
        />
        <Formula aria-label="Data plus permissions gives everything a user sees">
          {TERMS.map(({ icon: Icon, title, text }, index) => (
            <FormulaPart key={title}>
              {index > 0 && <Operator aria-hidden>{index === 1 ? "+" : "="}</Operator>}
              <Term data-result={index === 2 || undefined}>
                <Icon aria-hidden />
                <TermTitle>{title}</TermTitle>
                <TermText>{text}</TermText>
              </Term>
            </FormulaPart>
          ))}
        </Formula>
        <StepsIntro>clientdb takes that literally, in three steps:</StepsIntro>
        <Steps>
          {STEPS.map((step, index) => (
            <Card key={step.title}>
              <Picture>{step.picture}</Picture>
              <CardCopy>
                <StepNumber aria-hidden>{index + 1}</StepNumber>
                <CardTitle>{step.title}</CardTitle>
                <CardText>{step.text}</CardText>
              </CardCopy>
            </Card>
          ))}
        </Steps>
        <DemoTitle>Try it: change a permission, and the screen follows</DemoTitle>
        <PermissionsDemo />
      </Container>
    </Section>
  );
}

function RulePicture() {
  return (
    <Rule aria-hidden>
      <RuleHead>
        <ShieldCheckIcon /> todo · read
      </RuleHead>
      <RuleLine>Project members see shared todos</RuleLine>
      <RuleLine>A private todo: its author and admins</RuleLine>
    </Rule>
  );
}

function LoadPicture() {
  return (
    <LoadRow aria-hidden>
      <Box>
        <DatabaseIcon />
        <Rows>
          {[1, 0, 1, 1, 0, 1].map((mine, index) => (
            <RowLine key={index} data-mine={mine || undefined} />
          ))}
        </Rows>
      </Box>
      <Arrow>
        <ArrowRightIcon />
      </Arrow>
      <Box data-device>
        <LaptopIcon />
        <Rows>
          {[0, 1, 2, 3].map((index) => (
            <RowLine key={index} data-mine data-arrive style={{ animationDelay: `${index * 180}ms` }} />
          ))}
        </Rows>
      </Box>
    </LoadRow>
  );
}

const arrive = keyframes`
  0%, 15% { opacity: 0; transform: translateX(-6px); }
  35%, 100% { opacity: 1; transform: none; }
`;

const Formula = styled.div`
  ${theme.flex.column.alignStretch.gap("inline")}
  max-width: ${theme.size(220)};
  margin-inline: auto;

  ${theme.media.md} {
    flex-direction: row;
  }
`;

const FormulaPart = styled.div`
  ${theme.flex.column.alignCenter.gap("inline")}
  flex: 1;

  ${theme.media.md} {
    flex-direction: row;
  }
`;

const Operator = styled.span`
  ${theme.type.headline}
  ${theme.color.textSecondary.asColor}
`;

const Term = styled.div`
  ${theme.flex.column.alignCenter.gap("tight")}
  flex: 1;
  align-self: stretch;
  padding: ${theme.size(5)} ${theme.size(4)};
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.xl};
  ${theme.color.canvas.asBg}
  text-align: center;
  ${theme.icon.size(theme.size(6))}
  ${theme.icon.color(theme.color.textSecondary)}

  &[data-result] {
    border-color: ${theme.color.brand.alpha(45)};
    ${theme.color.brandTint.asBg}
    ${theme.icon.color(theme.color.brand)}
  }
`;

const TermTitle = styled.span`
  margin-top: ${theme.size(1)};
  ${theme.type.heading}
`;

const TermText = styled.span`
  ${theme.type.body.secondary.balance}
`;

const StepsIntro = styled.p`
  margin: ${theme.gap.region} 0 ${theme.gap.related};
  ${theme.type.title}
`;

const Steps = styled.ol`
  ${theme.grid.gap("related")}
  padding: 0;
  list-style: none;

  ${theme.media.lg} {
    ${theme.grid.columns(3)}
  }
`;

const Card = styled.li`
  ${theme.flex.column}
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.xl};
  ${theme.color.canvas.asBg}
  overflow: hidden;
`;

const Picture = styled.div`
  ${theme.flex.center}
  min-height: ${theme.size(52)};
  padding: ${theme.size(4)};
  border-bottom: 1px solid ${theme.color.border};
  ${theme.color.sunken.alpha(40).asBg}
`;

const CardCopy = styled.div`
  ${theme.flex.column.gap("inline")}
  padding: ${theme.size(5)};
`;

const StepNumber = styled.span`
  ${theme.flex.center}
  width: ${theme.size(7)};
  height: ${theme.size(7)};
  border-radius: ${theme.radius.full};
  ${theme.color.brandTint.asBg}
  ${theme.color.brand.asColor}
  ${theme.type.caption.semibold}
`;

const CardTitle = styled.h3`
  ${theme.type.heading}
`;

const CardText = styled.p`
  ${theme.type.body.secondary.pretty}
`;

const DemoTitle = styled.h3`
  margin: ${theme.gap.region} 0 ${theme.gap.block};
  ${theme.type.title.center.balance}
`;

const Rule = styled.div`
  ${theme.flex.column.gap("inline")}
  width: 100%;
  max-width: ${theme.size(72)};
  padding: ${theme.size(3)};
  border: 1px solid ${theme.color.brand.alpha(40)};
  border-radius: ${theme.radius.md};
  ${theme.color.canvas.asBg}
`;

const RuleHead = styled.span`
  ${theme.flex.alignCenter.gap("inline")}
  ${theme.type.caption.mono.medium}
  ${theme.color.brand.asColor}
  ${theme.icon.size(theme.size(3.5))}
`;

const RuleLine = styled.span`
  padding: ${theme.size(1.5)} ${theme.size(2)};
  border-radius: ${theme.radius.sm};
  ${theme.color.sunken.asBg}
  ${theme.type.caption}
`;

const LoadRow = styled.div`
  ${theme.flex.alignCenter.gap("related")}
`;

const Box = styled.div`
  ${theme.flex.column.alignCenter.gap("inline")}
  padding: ${theme.size(2.5)};
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.lg};
  ${theme.color.canvas.asBg}
  ${theme.icon.size(theme.size(4))}
  ${theme.icon.color(theme.color.textSecondary)}

  &[data-device] {
    border-color: ${theme.color.brand.alpha(40)};
    ${theme.icon.color(theme.color.brand)}
  }
`;

const Rows = styled.div`
  ${theme.flex.column.gap("tight")}
  width: ${theme.size(16)};
`;

const RowLine = styled.span`
  height: ${theme.size(1.5)};
  border-radius: ${theme.radius.full};
  ${theme.color.border.asBg}

  &[data-mine] {
    ${theme.color.brand.alpha(60).asBg}
  }
  &[data-arrive] {
    animation: ${arrive} 3s ${theme.motion.easing.out} infinite;
  }
`;

const Arrow = styled.span`
  ${theme.icon.size(theme.size(4))}
  ${theme.icon.color(theme.color.textSecondary)}
`;
