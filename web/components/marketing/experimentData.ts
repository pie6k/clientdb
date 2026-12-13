import { createSchema, model, t } from "@clientdb/schema";

export function checklistSchema(load: "lazy" | "eager") {
  return createSchema({
    user: model({ name: t.string() }, { load: "eager" }),
    project: model({
      name: t.string(),
      inviteCode: t.string().nullable().restricted(),
    }, { load: "eager" }),
    member: model({
      role: t.string(),
      user: t.belongsTo("user", { inverse: "memberships" }),
      project: t.belongsTo("project", { inverse: "members" }),
    }, { load: "eager", unique: [["projectId", "userId"]] }),
    todo: model({
      title: t.string(),
      done: t.boolean().default(false),
      project: t.belongsTo("project", { inverse: "todos" }),
      author: t.belongsTo("user", { inverse: "todos" }).mayBeUnreadable(),
    }, { load: "eager" }),
    comment: model({
      body: t.string(),
      todo: t.belongsTo("todo", { inverse: "comments" }),
    }, { load }),
  });
}

export const website = { id: "site", name: "Website", inviteCode: null };
export const seed = {
  project: [website],
  user: [{ id: "maya", name: "Maya" }, { id: "sam", name: "Sam" }],
  member: [
    { id: "member-maya", userId: "maya", projectId: website.id, role: "member" },
    { id: "member-sam", userId: "sam", projectId: website.id, role: "admin" },
  ],
  todo: [
    { id: "docs", projectId: website.id, authorId: "maya", title: "Update docs", done: false },
    { id: "release", projectId: website.id, authorId: "sam", title: "Publish package", done: false },
  ],
};
