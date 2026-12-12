"use client";

import { Check, Minus } from "lucide-react";
import { useState } from "react";
import styles from "./Guide.module.css";

const roles = ["Member", "Admin", "Non-member"] as const;

export function AccessPreview() {
  const [role, setRole] = useState<(typeof roles)[number]>("Member");
  const member = role !== "Non-member";
  const admin = role === "Admin";
  return (
    <figure className={styles.preview}>
      <figcaption>Illustration · Change the viewer’s role</figcaption>
      <fieldset aria-label="Project role">
        {roles.map((choice) => (
          <label key={choice}>
            <input name="role" type="radio" checked={choice === role} onChange={() => setRole(choice)} />
            {choice}
          </label>
        ))}
      </fieldset>
      <div role="status" aria-atomic="true">
        <dl>
          <dt>name</dt>
          <dd>{member ? <><Check />Sent</> : <><Minus />Not sent</>}</dd>
          <dt>inviteCode</dt>
          <dd>{admin ? <><Check />Sent</> : <><Minus />Not sent</>}</dd>
        </dl>
        <p>{!member
          ? "The device receives no project row."
          : admin
            ? "The device receives the project, including its invite code."
            : "The device receives the project without its invite code."}</p>
      </div>
    </figure>
  );
}
