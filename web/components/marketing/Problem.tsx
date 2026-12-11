"use client";

import { FileCodeIcon, WifiOffIcon } from "lucide-react";
import type { ReactNode } from "react";
import styled, { keyframes } from "styled-components";
import { theme } from "../../ui/theme";
import { Container, Section, SectionHeader } from "./primitives";
import { SidebarCountDemo } from "./SidebarCountDemo";

const PROBLEMS: { title: string; text: string; picture: ReactNode }[] = [
  {
    title: "Every click waits for the server",
    text: "Open a project, open a todo, go back: each screen sends its own request and shows a spinner, even for data it loaded a moment ago.",
    picture: <WaitPicture />,
  },
  {
    title: "The same checks in every endpoint",
    text: "Every route asks again who the user is, whether they're in the project, whether they're an admin. Write it twenty times, and one day it's forgotten once.",
    picture: <RepeatPicture />,
  },
  {
    title: "Screens drift out of sync",
    text: "The sidebar count and the list come from two different queries. Change one todo, and someone has to remember to refresh both. Try it:",
    picture: <SidebarCountDemo mode="classic" />,
  },
  {
    title: "No connection, no app",
    text: "On a train or a flaky network, the app shows errors. A change made offline is simply lost.",
    picture: <OfflinePicture />,
  },
];

export function Problem() {
  return (
    <Section aria-labelledby="why-title" id="why">
      <Container>
        <SectionHeader
          id="why-title"
          eyebrow="Why it exists"
          title="Why web apps feel slow and take so much code"
          lead="Most apps load data the same way: each screen asks the server for its piece, waits, and draws it. That one habit causes four everyday problems."
        />
        <Grid>
          {PROBLEMS.map((problem) => (
            <Card key={problem.title}>
              <Picture>{problem.picture}</Picture>
              <CardCopy>
                <CardTitle>{problem.title}</CardTitle>
                <CardText>{problem.text}</CardText>
              </CardCopy>
            </Card>
          ))}
        </Grid>
        <Fits>
          <FitsCopy>
            <FitsTitle>But the data usually fits on the device</FitsTitle>
            <CardText>
              A team&rsquo;s projects and todos, a company&rsquo;s customers, a product&rsquo;s issues: thousands of rows,
              not billions. If each device simply held all the data its user may see, every screen could read it at once.
            </CardText>
          </FitsCopy>
          <Stat>
            <StatValue>100,000 rows</StatValue>
            <StatLabel>take about 17 MB in the browser</StatLabel>
          </Stat>
        </Fits>
      </Container>
    </Section>
  );
}

function WaitPicture() {
  const requests = [
    { label: "Open “Launch”", ms: 320 },
    { label: "Open a todo", ms: 260 },
    { label: "Back to “Launch”", ms: 310 },
  ];
  return (
    <Timeline aria-hidden>
      {requests.map((request, index) => (
        <TimelineRow key={request.label}>
          <span>{request.label}</span>
          <Bar style={{ width: `${request.ms / 4}%`, animationDelay: `${index * 400}ms` }} />
          <Ms>{request.ms} ms</Ms>
        </TimelineRow>
      ))}
    </Timeline>
  );
}

function RepeatPicture() {
  const files = ["GET  /projects/[id]/todos", "PATCH /todos/[id]", "GET  /sidebar/counts"];
  return (
    <Files aria-hidden>
      {files.map((file) => (
        <File key={file}>
          <FileName>
            <FileCodeIcon /> {file}
          </FileName>
          <CodeLine>const user = await requireUser();</CodeLine>
          <CodeLine data-repeat>if (!isMember || (isPrivate && !isAdmin)) …</CodeLine>
        </File>
      ))}
    </Files>
  );
}

function OfflinePicture() {
  return (
    <Offline aria-hidden>
      <OfflineBar>
        <WifiOffIcon /> Failed to fetch
      </OfflineBar>
      <SkeletonLine style={{ width: "85%" }} />
      <SkeletonLine style={{ width: "65%" }} />
      <LostEdit>Your change was not saved</LostEdit>
    </Offline>
  );
}

const load = keyframes`
  0% { transform: scaleX(0); }
  60%, 100% { transform: scaleX(1); }
`;

const Grid = styled.div`
  ${theme.grid.gap("related")}

  ${theme.media.md} {
    ${theme.grid.columns(2)}
  }
`;

const Card = styled.div`
  ${theme.flex.column}
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.xl};
  ${theme.color.canvas.asBg}
  overflow: hidden;
`;

const Picture = styled.div`
  ${theme.flex.center}
  min-height: ${theme.size(52)};
  padding: ${theme.size(5)};
  border-bottom: 1px solid ${theme.color.border};
  ${theme.color.sunken.alpha(40).asBg}
`;

const CardCopy = styled.div`
  ${theme.flex.column.gap("inline")}
  padding: ${theme.size(5)};
`;

const CardTitle = styled.h3`
  ${theme.type.heading}
`;

const CardText = styled.p`
  ${theme.type.body.secondary.pretty}
`;

const Timeline = styled.div`
  ${theme.flex.column.gap("related")}
  width: 100%;
  max-width: ${theme.size(100)};
`;

const TimelineRow = styled.div`
  display: grid;
  grid-template-columns: ${theme.size(30)} 1fr auto;
  align-items: center;
  gap: ${theme.size(3)};
  ${theme.type.caption.secondary}
`;

const Bar = styled.span`
  justify-self: start;
  height: ${theme.size(2)};
  border-radius: ${theme.radius.full};
  ${theme.color.textSecondary.alpha(35).asBg}
  transform-origin: left;
  animation: ${load} 2.4s ${theme.motion.easing.out} infinite;
`;

const Ms = styled.span`
  ${theme.type.caption.mono.secondary.tabular}
`;

const Files = styled.div`
  ${theme.flex.column.gap("tight")}
  width: 100%;
  max-width: ${theme.size(100)};
`;

const File = styled.div`
  ${theme.flex.column}
  padding: ${theme.size(2)} ${theme.size(3)};
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.md};
  ${theme.color.canvas.asBg}
`;

const FileName = styled.span`
  ${theme.flex.alignCenter.gap("inline")}
  margin-bottom: ${theme.size(1)};
  ${theme.type.caption.medium}
  ${theme.icon.size(theme.size(3.5))}
  ${theme.icon.color(theme.color.textSecondary)}
`;

const CodeLine = styled.code`
  ${theme.type.caption.mono.secondary.ellipsis}

  &[data-repeat] {
    width: fit-content;
    max-width: 100%;
    padding-inline: ${theme.size(1)};
    border-radius: ${theme.radius.sm};
    ${theme.color.danger.alpha(10).asBg}
    ${theme.color.danger.asColor}
  }
`;

const Offline = styled.div`
  ${theme.flex.column.gap("inline")}
  width: 100%;
  max-width: ${theme.size(80)};
  padding: ${theme.size(3)};
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.md};
  ${theme.color.canvas.asBg}
`;

const OfflineBar = styled.span`
  ${theme.flex.alignCenter.gap("inline")}
  padding: ${theme.size(1.5)} ${theme.size(2.5)};
  border-radius: ${theme.radius.sm};
  ${theme.color.danger.alpha(10).asBg}
  ${theme.color.danger.asColor}
  ${theme.type.caption.medium}
  ${theme.icon.size(theme.size(3.5))}
`;

const SkeletonLine = styled.span`
  height: ${theme.size(2)};
  border-radius: ${theme.radius.full};
  ${theme.color.border.asBg}
`;

const LostEdit = styled.span`
  ${theme.type.caption.secondary}
  text-decoration: line-through;
`;

const Fits = styled.div`
  ${theme.grid.gap("block").alignCenter}
  margin-top: ${theme.gap.related};
  padding: ${theme.size(6)};
  border: 1px solid ${theme.color.brand.alpha(35)};
  border-radius: ${theme.radius.xl};
  ${theme.color.brandTint.asBg}

  ${theme.media.md} {
    ${theme.grid.columns("minmax(0, 1.4fr) minmax(0, 1fr)")}
  }
`;

const FitsCopy = styled.div`
  ${theme.flex.column.gap("inline")}
`;

const FitsTitle = styled.h3`
  ${theme.type.title}
`;

const Stat = styled.div`
  ${theme.flex.column.gap("tight")}

  ${theme.media.md} {
    align-items: center;
    text-align: center;
  }
`;

const StatValue = styled.span`
  ${theme.type.headline.tabular}
  ${theme.color.brand.asColor}
`;

const StatLabel = styled.span`
  ${theme.type.body.secondary}
`;
