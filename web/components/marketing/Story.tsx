"use client";

import { CircleMinusIcon, ListIcon, LockKeyholeIcon, TagIcon } from "lucide-react";
import { useState } from "react";
import styled from "styled-components";
import { theme } from "../../ui/theme";
import { Copy, Heading, Section } from "./Landing";

export const launchTasks = ["Test the invite flow", "Publish the changelog", "Approve the budget"];

export function Story() {
  const [admin, setAdmin] = useState(false);
  return (
    <>
      <Chapter id="why">
        <div>
          <Heading>Three in the sidebar.<br />Two in the list.</Heading>
          <Copy>
            You remove the Launch tag from a task. The list updates, but the sidebar count comes
            from a different query. Did you refresh that one too?
          </Copy>
          <Copy>
            Each view repeats the same code to fetch data, check permissions and handle loading.
            Your dashboard waits on the network. Offline, it stops working.
          </Copy>
        </div>
        <Timeline aria-label="Two queries, two different answers">
          <li>
            <TagIcon /> <div>Sidebar count<code>GET /tags</code></div>
            <strong>3 tasks</strong>
          </li>
          <li><CircleMinusIcon /> You remove the Launch tag</li>
          <li>
            <ListIcon /> <div>Launch list<code>GET /tasks?tag=launch</code></div>
            <strong>2 tasks</strong>
          </li>
        </Timeline>
      </Chapter>
      <Chapter id="idea">
        <div>
          <Heading>Every view starts with data and permissions.</Heading>
          <Copy>
            What if you fetched all the tasks a user can see at once? The sidebar and the list could
            read from the same copy, right in the browser.
          </Copy>
          <Copy>
            That&rsquo;s what clientdb does. Your server decides which rows to send. When a task or
            a permission changes, clientdb syncs the difference.
          </Copy>
        </div>
        <Figure>
          <Switch>
            View as
            <div role="group" aria-label="View Launch tasks as">
              <button aria-pressed={!admin} onClick={() => setAdmin(false)}>Member</button>
              <button aria-pressed={admin} onClick={() => setAdmin(true)}>Admin</button>
            </div>
          </Switch>
          <Board count={admin ? 3 : 2} />
          <Note><LockKeyholeIcon size={14} /> Only admins can see the budget task.</Note>
        </Figure>
      </Chapter>
    </>
  );
}

function Board({ count }: { count: number }) {
  return (
    <Window aria-live="polite">
      <Sidebar>
        Tags
        <div><TagIcon size={14} /> Launch <strong>{count}</strong></div>
      </Sidebar>
      <List>
        <div>Launch <strong>{count}</strong></div>
        {launchTasks.slice(0, count).map((task, index) => (
          <div key={task}>
            {index === 2 ? <LockKeyholeIcon size={14} /> : <i />}
            {task}
          </div>
        ))}
      </List>
    </Window>
  );
}

const Chapter = styled(Section)`
  ${theme.grid.gap("section").alignCenter}
  & + & {
    border-top: 0;
    padding-top: 0;
  }
  ${theme.media.lg} {
    grid-template-columns: 44fr 52fr;
    gap: 6%;
  }
  p + p { margin-top: 0.8rem; }
`;

const Figure = styled.div`
  ${theme.flex.column.center.gap("group")}
  background: var(--paper);
  border-radius: ${theme.radius.xl};
  padding: clamp(1.375rem, 3.6vw, 3.25rem) clamp(0.625rem, 3vw, 2.75rem);
  ${theme.type.body}
`;

const Timeline = styled.ol`
  padding-inline: clamp(0.5rem, 3vw, 2.75rem);
  position: relative;
  color: var(--muted);
  &::before {
    position: absolute;
    content: "";
    border-left: 1px dashed ${theme.color.textSecondary.alpha(55)};
    inset-block: 2.5rem;
    margin-left: 1.25rem;
  }
  li {
    ${theme.flex.alignCenter}
    position: relative;
    gap: clamp(0.625rem, 1.6vw, 1.25rem);
    padding-block: 1.125rem;
    font-size: clamp(0.875rem, 1.4vw, 1rem);
  }
  svg {
    width: 2.5rem;
    height: 2.5rem;
    padding: 0.625rem;
    border: 1px solid ${theme.color.border};
    border-radius: 50%;
    background: ${theme.color.canvas};
  }
  div {
    font-weight: 550;
    color: var(--ink);
  }
  code {
    display: block;
    margin-top: 0.25rem;
    color: var(--muted);
    font-size: clamp(0.6875rem, 1.125vw, 0.875rem);
    font-weight: 400;
    letter-spacing: normal;
  }
  strong {
    margin-left: auto;
    font-size: clamp(1.125rem, 2vw, 1.625rem);
    font-weight: 500;
    letter-spacing: -0.04em;
    color: var(--ink);
  }
  li:first-child strong {
    color: ${theme.color.danger};
    text-decoration: line-through;
    text-decoration-thickness: 1px;
  }
`;

const Window = styled.div`
  display: grid;
  grid-template-columns: 37% 1fr;
  width: 100%;
  min-height: 11rem;
  background: ${theme.color.canvas};
  border: 1px solid ${theme.color.border};
  border-radius: ${theme.radius.lg};
  box-shadow: 0 2px 4px #13204a08, 0 14px 26px -10px #13204a1c;
  overflow: hidden;
  strong {
    ${theme.flex.center}
    font: 500 0.825rem ${theme.font.mono};
    width: 1.5rem;
    height: 1.5rem;
    border-radius: ${theme.radius.sm};
    ${theme.color.brand.asColor}
    ${theme.color.brandTint.asBg}
  }
  ${theme.media.belowSm} {
    font-size: clamp(0.6875rem, 3.3vw, 0.8125rem);
    strong { width: 1.25rem; height: 1.25rem; }
  }
`;

const Sidebar = styled.div`
  padding: 1rem;
  border-right: 1px solid ${theme.color.border};
  background: ${theme.color.code};
  color: var(--muted);
  div {
    ${theme.flex.alignCenter.gap("inline")}
    color: var(--ink);
    font-weight: 500;
    margin-top: 0.875rem;
  }
  svg { color: ${theme.color.brand}; }
  strong { margin-left: auto; }
  ${theme.media.belowSm} {
    padding-inline: 0.5rem;
    div { gap: 0.25rem; }
  }
`;

const List = styled.div`
  div {
    ${theme.flex.alignCenter.gap("inline")}
    height: 2.5rem;
    padding-inline: clamp(0.625rem, 2vw, 1.25rem);
  }
  div:first-child {
    font-weight: 550;
    height: 3.25rem;
    border-bottom: 1px solid ${theme.color.border};
  }
  i {
    width: 14px;
    height: 14px;
    border: 1.5px solid ${theme.color.textSecondary.alpha(65)};
    border-radius: 50%;
  }
  svg { color: ${theme.color.brand}; }
`;

const Note = styled.p`
  ${theme.flex.center.gap("inline")}
  color: var(--muted);
  font-size: 0.8125rem;
`;

const Switch = styled.div`
  ${theme.flex.alignCenter.gap("related")}
  color: var(--muted);
  div {
    display: flex;
    padding: 3px;
    border-radius: ${theme.radius.md};
    background: ${theme.color.text.alpha(6)};
  }
  button {
    padding: 0.4375rem 0.875rem;
    border-radius: ${theme.radius.sm};
    cursor: pointer;
    font-weight: 500;
    ${theme.state.focusRing}
    &:hover { color: var(--ink); }
    &[aria-pressed="true"] {
      ${theme.color.raised.asSurface}
      ${theme.elevation.raised}
    }
  }
`;
