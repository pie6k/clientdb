"use client";

import { CheckIcon, LoaderIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { theme } from "../../ui/theme";

const TODOS = [
  { id: "1", title: "Book the venue" },
  { id: "2", title: "Send the invitations" },
  { id: "3", title: "Order the T-shirts" },
];

const REQUEST_MS = 700;

/**
 * A sidebar with a project's open-todo count next to that project's list. "classic" mimics two separate server
 * queries: the list refetches after a change, the sidebar count keeps its stale value. "clientdb" reads both from one
 * local copy, so both change at once.
 */
export function SidebarCountDemo({ mode }: { mode: "classic" | "clientdb" }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState<string | null>(null);
  const [sidebarDone, setSidebarDone] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const toggle = (id: string) => {
    if (saving) return;
    const next = new Set(done);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    if (mode === "clientdb") {
      setDone(next);
      setSidebarDone(next.size);
      return;
    }
    setSaving(id);
    timer.current = setTimeout(() => {
      setSaving(null);
      setDone(next);
    }, REQUEST_MS);
  };

  const reset = () => {
    clearTimeout(timer.current);
    setSaving(null);
    setDone(new Set());
    setSidebarDone(0);
  };

  const listOpen = TODOS.length - done.size;
  const sidebarOpen = TODOS.length - sidebarDone;
  const stale = mode === "classic" && sidebarOpen !== listOpen;

  return (
    <Window>
      <Sidebar>
        <SidebarLabel>Projects</SidebarLabel>
        <ProjectRow data-active>
          <span>Launch</span>
          <Count data-stale={stale || undefined} aria-label={`${sidebarOpen} open todos`}>
            {sidebarOpen}
          </Count>
        </ProjectRow>
        <ProjectRow>
          <span>Website</span>
          <Count>2</Count>
        </ProjectRow>
      </Sidebar>
      <Main>
        <MainTitle>
          Launch <Muted>· {listOpen} open</Muted>
        </MainTitle>
        <List>
          {TODOS.map((todo) => {
            const isDone = done.has(todo.id);
            const isSaving = saving === todo.id;
            return (
              <li key={todo.id}>
                <Row type="button" aria-pressed={isDone} data-done={isDone || undefined} onClick={() => toggle(todo.id)}>
                  <Tick data-saving={isSaving || undefined}>
                    {isSaving ? <LoaderIcon aria-hidden /> : isDone && <CheckIcon aria-hidden />}
                  </Tick>
                  <span>{todo.title}</span>
                </Row>
              </li>
            );
          })}
        </List>
        <Footer>
          <Status data-stale={stale || undefined}>
            {saving
              ? "Waiting for the server…"
              : stale
                ? `The sidebar still says ${sidebarOpen}`
                : done.size
                  ? mode === "clientdb"
                    ? "Both updated in the same frame"
                    : "In sync"
                  : "Check off a todo"}
          </Status>
          {done.size > 0 && (
            <ResetButton type="button" onClick={reset} aria-label="Reset">
              <RotateCcwIcon aria-hidden />
            </ResetButton>
          )}
        </Footer>
      </Main>
    </Window>
  );
}

const Window = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.6fr);
  width: 100%;
  max-width: ${theme.size(110)};
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.lg};
  ${theme.color.canvas.asBg}
  ${theme.elevation.raised}
  overflow: hidden;
  text-align: left;
`;

const Sidebar = styled.div`
  ${theme.flex.column.gap("tight")}
  padding: ${theme.size(2.5)};
  border-right: 1px solid ${theme.color.border};
  ${theme.color.sunken.alpha(50).asBg}
`;

const SidebarLabel = styled.span`
  padding-inline: ${theme.size(1.5)};
  ${theme.type.caption.medium.secondary}
`;

const ProjectRow = styled.div`
  ${theme.flex.alignCenter.justifyBetween.gap("inline")}
  padding: ${theme.size(1)} ${theme.size(1.5)};
  border-radius: ${theme.radius.sm};
  ${theme.type.caption}

  &[data-active] {
    ${theme.color.canvas.asBg}
    font-weight: 500;
  }
`;

const Count = styled.span`
  min-width: ${theme.size(5)};
  padding: 0 ${theme.size(1.5)};
  border-radius: ${theme.radius.full};
  ${theme.color.sunken.asBg}
  ${theme.type.caption.mono.center}
  ${theme.motion.transition("colors")}

  &[data-stale] {
    ${theme.color.danger.asColor}
    box-shadow: 0 0 0 1px ${theme.color.danger.alpha(50)};
  }
`;

const Main = styled.div`
  ${theme.flex.column.gap("inline")}
  padding: ${theme.size(2.5)} ${theme.size(3)};
`;

const MainTitle = styled.p`
  ${theme.type.body.semibold}
`;

const Muted = styled.span`
  ${theme.type.body.secondary}
  font-weight: 400;
`;

const List = styled.ul`
  ${theme.flex.column.gap("tight")}
  padding: 0;
  list-style: none;
`;

const Row = styled.button`
  ${theme.flex.alignCenter.gap("inline")}
  width: 100%;
  padding: ${theme.size(1)} ${theme.size(1.5)};
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.sm};
  ${theme.type.caption}
  text-align: left;
  cursor: pointer;
  ${theme.state.focusRing}
  ${theme.motion.transition("colors")}

  &:hover {
    border-color: ${theme.color.brand.alpha(40)};
  }
  &[data-done] span {
    text-decoration: line-through;
    ${theme.color.textSecondary.asColor}
  }
`;

const Tick = styled.i`
  ${theme.flex.center}
  flex-shrink: 0;
  width: ${theme.size(3.5)};
  height: ${theme.size(3.5)};
  border: 1px solid ${theme.color.borderControl};
  border-radius: ${theme.radius.sm};
  ${theme.icon.size(theme.size(2.5))}

  [data-done] > & {
    border-color: transparent;
    ${theme.color.brand.asSurface}
  }
  &[data-saving] {
    border-color: transparent;
    ${theme.icon.size(theme.size(3))}
    ${theme.icon.color(theme.color.textSecondary)}

    svg {
      animation: ${theme.motion.spin} 1s linear infinite;
    }
  }
`;

const Footer = styled.div`
  ${theme.flex.alignCenter.justifyBetween.gap("inline")}
  min-height: ${theme.size(6)};
`;

const Status = styled.span`
  ${theme.type.caption.secondary}

  &[data-stale] {
    ${theme.color.danger.asColor}
  }
`;

const ResetButton = styled.button`
  ${theme.flex.center}
  width: ${theme.size(6)};
  height: ${theme.size(6)};
  border-radius: ${theme.radius.sm};
  ${theme.icon.size(theme.size(3.5))}
  ${theme.icon.color(theme.color.textSecondary)}
  cursor: pointer;
  ${theme.state.focusRing}

  &:hover {
    ${theme.color.sunken.asBg}
  }
`;
