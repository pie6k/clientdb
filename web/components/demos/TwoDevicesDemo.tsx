"use client";

import type { ClientDb, TransactionHandle } from "@clientdb/client";
import { createTestClient } from "@clientdb/client/testing";
import { live } from "@clientdb/react";
import { createSchema, model, t } from "@clientdb/schema";
import { CheckIcon, LaptopIcon, SmartphoneIcon, Undo2Icon, WifiIcon, WifiOffIcon } from "lucide-react";
import { useState } from "react";
import styled, { keyframes } from "styled-components";
import { Button } from "../../ui/components/Button";
import { theme } from "../../ui/theme";

const schema = createSchema({
  todo: model({ title: t.string(), done: t.boolean() }, { load: "eager" }),
});

function createDemo() {
  const tasks = ["Test the invite flow", "Publish the changelog", "Send the launch email"];
  const todo = tasks.map((title, index) => ({ id: String(index), title, done: index === 0 }));
  const laptop = createTestClient(schema, { seed: { todo }, latencyMs: 320 });
  const phone = createTestClient(schema, { server: laptop.server, latencyMs: 320 });
  return { laptop, phone };
}

export const TwoDevicesDemo = live(() => {
  const [{ laptop, phone }] = useState(createDemo);
  const [online, setOnline] = useState(true);
  const { db } = laptop;
  const [pending, setPending] = useState(0);

  // $pendingCount is a snapshot. A confirmation need not change any of the visible rows.
  function track(handle?: TransactionHandle) {
    if (!handle) return;
    const refresh = () => setPending(db.$pendingCount);
    refresh();
    void handle.confirmed.then(refresh, refresh);
  }

  return (
    <Demo id="try-it" aria-label="Try clientdb">
      <Hint>Check off a task. Then try it offline.</Hint>
      <Window role="region" aria-label="Laptop">
        <Bar>
          <LaptopIcon size={18} /> Laptop
          <Status role="status" data-online={online} data-pending={pending > 0}>
            {!online ? (pending ? `Offline · ${pending} pending` : "Offline") : pending ? "Syncing…" : "Synced"}
          </Status>
        </Bar>
        <Title>Launch checklist <OpenCount db={db} /></Title>
        <Tasks>
          {db.todo.orderBy("id").all.map((task) => (
            <li key={task.id}>
              <Toggle role="checkbox" aria-checked={task.done} onClick={() => track(task.update({ done: !task.done }))}>
                <i>{task.done && <CheckIcon size={14} strokeWidth={3} />}</i>
                {task.title}
              </Toggle>
            </li>
          ))}
        </Tasks>
        <Controls>
          <Button variant="ghost" size="sm" disabled={!db.$canUndo} onClick={() => track(db.$undo()?.handle)}>
            <Undo2Icon /> Undo
          </Button>
          <Button variant={online ? "outline" : "default"} size="sm" onClick={() => {
            laptop.setOnline(!online);
            setOnline(!online);
          }}>
            {online ? <WifiOffIcon /> : <WifiIcon />}
            {online ? "Go offline" : "Reconnect"}
          </Button>
        </Controls>
      </Window>
      <Connection aria-hidden data-syncing={online && pending > 0} data-online={online} />
      <Phone role="region" aria-label="Phone">
        <SmartphoneIcon size={18} /> Phone
        <span>{!online ? "Last sync" : pending ? "Updating…" : "Synced"}</span>
        <OpenCount db={phone.db} />
      </Phone>
      <figcaption>Two clientdb clients with a simulated server.</figcaption>
    </Demo>
  );
});

const OpenCount = live(({ db }: { db: ClientDb<typeof schema> }) => {
  const count = db.todo.where({ done: false }).count;
  return (
    <Count aria-live="polite">
      <Progress aria-hidden>
        {db.todo.orderBy("id").all.map((task) => (
          <i key={task.id} data-done={task.done} />
        ))}
      </Progress>
      {count} open
    </Count>
  );
});

const Demo = styled.figure`
  padding: 1.5rem clamp(1rem, 3.75vw, 3.5rem);
  border-radius: 1.25rem;
  background-color: var(--paper);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18'%3E%3Ccircle cx='9' cy='9' r='.85' fill='%235475bb' fill-opacity='.25'/%3E%3C/svg%3E");
  figcaption {
    text-align: center;
    font-size: 0.8125rem;
    margin-top: 1.125rem;
    color: var(--muted);
  }
  ${theme.media.belowSm} {
    padding: 1rem 0.8125rem;
    figcaption { font-size: 0.75rem; margin-top: 0.875rem; }
  }
`;

const Hint = styled.div`
  ${theme.type.body.medium.center}
  margin-bottom: 1.125rem;
  ${theme.media.belowSm} { margin-bottom: 0.75rem; }
`;

const Window = styled.div`
  ${theme.color.canvas.asBg}
  border-radius: ${theme.radius.lg};
  border: 1px solid ${theme.color.border};
  box-shadow: 0 2px 4px #13204a08, 0 14px 26px -10px #13204a1c;
`;

const Bar = styled.div`
  ${theme.flex.alignCenter.gap("inline")}
  padding: 1rem 1.25rem;
  font-weight: 500;
  font-size: 0.9375rem;
  border-bottom: 1px solid ${theme.color.border};
  ${theme.media.belowMd} { padding-block: 0.625rem; }
`;

const Title = styled.div`
  ${theme.flex.alignCenter.justifyBetween.gap("inline")}
  padding: 1.125rem 1.25rem 0.375rem;
  font-size: 1.25rem;
  font-weight: 570;
  letter-spacing: -0.035em;
  ${theme.media.belowSm} { font-size: 1.0625rem; padding-top: 0.75rem; }
`;

const Count = styled.span`
  ${theme.flex.alignCenter.gap("inline")}
  ${theme.type.body.medium.tabular}
  ${theme.color.brand.asColor}
  margin-left: auto;
  letter-spacing: -0.01em;
  white-space: nowrap;
`;

const Progress = styled.span`
  display: flex;
  gap: 2px;
  i {
    width: 0.6875rem;
    height: 0.375rem;
    border-radius: 2px;
    background: ${theme.color.brand.alpha(18)};
  }
  i[data-done="true"] { background: currentColor; }
  @media (prefers-reduced-motion: no-preference) {
    i { transition: background 180ms ease-out; }
  }
  @media (width < 23rem) { display: none; }
`;

const Phone = styled(Window)`
  ${theme.flex.alignCenter.gap("inline")}
  padding: 1rem 1.25rem;
  font-weight: 500;
  font-size: 0.9375rem;
  > span:first-of-type { ${theme.type.caption.mono} color: var(--muted); }
  ${theme.media.belowMd} { padding-block: 0.75rem; }
`;

const travel = keyframes`
  from { transform: translateY(-1.3rem); }
  to { transform: translateY(1.3rem); }
`;

const Connection = styled.div`
  ${theme.flex.alignCenter.justifyCenter}
  position: relative;
  height: 2.625rem;
  overflow: hidden;
  &::before {
    content: "";
    position: absolute;
    border-left: 1px dashed ${theme.color.brand};
    height: 100%;
  }
  &[data-online="false"]::before { border-color: var(--muted); }
  &[data-syncing="true"]::after {
    content: "";
    position: absolute;
    border-radius: 50%;
    width: 0.5rem;
    height: 0.5rem;
    background: ${theme.color.brand};
    @media (prefers-reduced-motion: no-preference) {
      animation: ${travel} 640ms ease-in-out infinite;
    }
  }
  ${theme.media.belowSm} { height: 1.75rem; }
`;

const Status = styled.span`
  ${theme.flex.alignCenter.gap("inline")}
  ${theme.type.caption.mono}
  margin-left: auto;
  color: var(--muted);
  &::before {
    content: "";
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: ${theme.color.success};
  }
  &[data-pending="true"]::before { background: ${theme.color.warning}; }
  &[data-online="false"]::before { background: ${theme.color.textSecondary}; }
`;

const Tasks = styled.ul`
  padding: 0.25rem 0.75rem 0.75rem;
  ${theme.media.belowMd} { padding-block: 0.25rem; }
`;

const checked = keyframes`
  from { background-color: ${theme.color.brandTint}; }
  to { background-color: transparent; }
`;

const Toggle = styled.button`
  ${theme.flex.alignCenter.gap("related")}
  ${theme.state.focusRing}
  width: 100%;
  border-radius: ${theme.radius.md};
  padding: 0.625rem;
  cursor: pointer;
  ${theme.media.belowMd} { padding-block: 0.5rem; }
  &:hover { background: var(--paper); }
  i {
    ${theme.flex.center}
    width: 1.125rem;
    height: 1.125rem;
    border-radius: 0.3125rem;
    border: 1px solid ${theme.color.textSecondary};
  }
  &[aria-checked="true"] {
    color: var(--muted);
    text-decoration: line-through;
    i { ${theme.color.brand.asSurface} border: 0; }
    @media (prefers-reduced-motion: no-preference) {
      animation: ${checked} 800ms ease-out;
    }
  }
`;

const Controls = styled.div`
  ${theme.flex.alignCenter.justifyBetween}
  padding: 0.75rem;
  border-top: 1px solid ${theme.color.border};
  ${theme.media.belowMd} { padding-block: 0.5rem; }
`;
