"use client";

import type { TransactionHandle } from "@clientdb/client";
import { createTestClient, type TestClient } from "@clientdb/client/testing";
import { live } from "@clientdb/react";
import { createSchema, model, t } from "@clientdb/schema";
import { CheckIcon, LaptopIcon, SmartphoneIcon, Undo2Icon, WifiIcon, WifiOffIcon } from "lucide-react";
import { useState } from "react";
import styled, { keyframes } from "styled-components";
import { Button } from "../../ui/components/Button";
import { theme } from "../../ui/theme";
import { Heading, Section } from "../marketing/Landing";
import { launchTasks } from "../marketing/Story";

const schema = createSchema({
  todo: model({ title: t.string(), done: t.boolean() }, { load: "eager" }),
});

function createDemo() {
  const todo = launchTasks.map((title, index) => ({ id: String(index), title, done: index === 0 }));
  const laptop = createTestClient(schema, { seed: { todo }, latencyMs: 320 });
  const phone = createTestClient(schema, { server: laptop.server, latencyMs: 320 });
  return { laptop, phone };
}

export function TwoDevicesDemo() {
  const [{ laptop, phone }] = useState(createDemo);
  return (
    <Section id="try-it">
      <Intro>
        <Heading>Try it offline.</Heading>
        <p>
          Take the laptop offline and check off a task. Reconnect to see the phone catch up.
        </p>
      </Intro>
      <Devices>
        <Device client={laptop} name="Laptop" />
        <Device client={phone} name="Phone" />
      </Devices>
      <Caption>Two clientdb clients connected to a simulated server in this tab.</Caption>
    </Section>
  );
}

const Device = live(({ client, name }: { client: TestClient<typeof schema, {}>; name: "Laptop" | "Phone" }) => {
  const [online, setOnline] = useState(true);
  const { db } = client;
  const [pending, setPending] = useState(0);
  const Icon = name === "Laptop" ? LaptopIcon : SmartphoneIcon;

  // $pendingCount is a snapshot. A confirmation need not change any of the visible rows.
  function track(handle?: TransactionHandle) {
    if (!handle) return;
    const refresh = () => setPending(db.$pendingCount);
    refresh();
    void handle.confirmed.then(refresh, refresh);
  }

  return (
    <Window role="region" aria-label={name}>
      <Bar>
        <Icon size={18} /> {name}
        <Status role="status" data-online={online} data-pending={pending > 0}>
          {!online ? (pending ? `Offline · ${pending} pending` : "Offline") : pending ? "Syncing…" : "Synced"}
        </Status>
      </Bar>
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
        <Button variant="outline" size="sm" onClick={() => {
          client.setOnline(!online);
          setOnline(!online);
        }}>
          {online ? <WifiOffIcon /> : <WifiIcon />}
          {online ? "Go offline" : "Reconnect"}
        </Button>
      </Controls>
    </Window>
  );
});

const Intro = styled.div`
  ${theme.grid.gap("group").alignCenter}
  p {
    color: var(--muted);
    font-size: 1.125rem;
    max-width: 28rem;
    text-wrap: pretty;
  }
  ${theme.media.md} {
    grid-template-columns: 1fr 1fr;
    gap: 2rem;
  }
`;

const Devices = styled.div`
  ${theme.grid.gap("group")}
  margin-block: clamp(1.25rem, 4vw, 2.5rem) 1.25rem;
  padding: clamp(0.75rem, 4vw, 3.75rem);
  background: var(--paper);
  border-radius: ${theme.radius.xl};
  ${theme.media.md} {
    grid-template-columns: 1fr 1fr;
    gap: 2rem;
  }
  ${theme.media.belowSm} {
    padding: 0;
    background: none;
    gap: 0.75rem;
  }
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
  font-weight: 550;
  border-bottom: 1px solid ${theme.color.border};
  ${theme.media.belowMd} { padding-block: 0.625rem; }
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
  padding: 0.75rem;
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

const Caption = styled.p`
  ${theme.type.body.secondary.center}
  text-wrap: balance;
`;
