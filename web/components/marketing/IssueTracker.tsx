import { ChevronDown } from "lucide-react";
import styles from "./Guide.module.css";

function Counts() {
  return (
    <table className={styles.countsTable} aria-label="Code in the finished issue trackers">
      <thead>
        <tr>
          <th scope="col">In the finished apps</th>
          <th scope="col">Without clientdb</th>
          <th scope="col">With clientdb</th>
        </tr>
      </thead>
      <tbody>
        <tr><th scope="row">Server Actions for writes</th><td>17</td><td>0</td></tr>
        <tr><th scope="row"><code>revalidatePath</code> call sites</th><td>24</td><td>0</td></tr>
        <tr><th scope="row">New API route files</th><td>0</td><td>1</td></tr>
        <tr><th scope="row">Lines of TypeScript</th><td>2,610</td><td>2,596</td></tr>
      </tbody>
    </table>
  );
}

function Method() {
  return (
    <details className={styles.method}>
      <summary>How we counted <ChevronDown /></summary>
      <div className={styles.pair}>
        <div>
          <p>We counted exported Server Actions and calls to <code>revalidatePath</code> in the source, not network requests or page reloads. For example, three comment actions share a helper with two calls. That counts as two sites, not six.</p>
          <table className={styles.countsTable} aria-label="Breakdown without clientdb">
            <thead>
              <tr><th scope="col">Without clientdb</th><th scope="col">Actions</th><th scope="col">Call sites</th></tr>
            </thead>
            <tbody>
              <tr><th scope="row">Dashboard</th><td>2</td><td>3</td></tr>
              <tr><th scope="row">Issues</th><td>7</td><td>12</td></tr>
              <tr><th scope="row">Comments</th><td>3</td><td>2</td></tr>
              <tr><th scope="row">Labels</th><td>3</td><td>5</td></tr>
              <tr><th scope="row">Members</th><td>2</td><td>2</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <p>We compared the finished source of two builds from the same starting app. The clientdb build used v0.9.2. Its one new route file handles multiple sync operations. Both builds kept the same auth route and two <code>router.refresh()</code> calls for sign-in and sign-out.</p>
          <p>We counted all tracked <code>.ts</code> and <code>.tsx</code> lines under <code>src/</code>, including blanks, comments, sync setup and permissions. The clientdb build has 14 fewer lines by that count. Include the Prisma schema and SQL migrations and it has 11 more (3,033 vs. 3,022).</p>
        </div>
      </div>
    </details>
  );
}

const changes = [
  {
    label: "Due date",
    title: "Change a due date",
    without: "A Server Action checks access, validates the date and writes it with Prisma. It then tells Next.js to revalidate the issue page and the project page.",
    with: <>The date input calls <code>issue.update</code>. The issue card reads <code>issue.dueDate</code>, so it updates too. A server rule limits edits to team members.</>,
  },
  {
    label: "Comment",
    title: "Add a comment",
    without: <>The add, edit and delete actions share a helper that calls <code>revalidatePath</code> in two places.</>,
    with: <>The form creates a comment. The thread reads <code>issue.comments</code> and the card reads its count. Both update. The server checks membership and sets the author from the signed-in user.</>,
  },
  {
    label: "Member",
    title: "Remove a team member",
    without: "A Server Action runs a Prisma transaction to unassign the member’s issues and delete their membership.",
    with: <>The UI calls <code>membership.delete</code>. The app’s <code>beforeCommit</code> hook runs SQL on the server to unassign the issues in the same transaction.</>,
  },
];

export function IssueTracker() {
  return (
    <section aria-labelledby="workflow">
      <div className={styles.lead}>
        <h2 id="workflow">Stop tracking which pages an edit affects.</h2>
        <p>We built the same issue tracker twice with Next.js and Prisma. The two versions are about the same size. In 24 places, the first version tells Next.js which pages to revalidate after a write. With clientdb, live views track the fields they read instead.</p>
      </div>
      <div className={styles.pair}>
        <Counts />
        <fieldset className={styles.changes} aria-label="Compare an edit in both trackers">
          {changes.map((change, index) => (
            <div key={change.label}>
              <label>
                <input type="radio" name="edit" defaultChecked={index === 0} />
                {change.label}
              </label>
              <div className={styles.change}>
                <h3>{change.title}</h3>
                <dl>
                  <dt>Without clientdb</dt>
                  <dd>{change.without}</dd>
                  <dt>With clientdb</dt>
                  <dd>{change.with}</dd>
                </dl>
              </div>
            </div>
          ))}
        </fieldset>
      </div>
      <p className={styles.note}>One sync route handles writes in the clientdb build. Business rules stay on the server. For example, when you remove a team member, a server hook unassigns their issues.</p>
      <Method />
    </section>
  );
}
