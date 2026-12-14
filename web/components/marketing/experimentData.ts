import { createSchema, model, t } from "@clientdb/schema";

export function checklistSchema(load: "lazy" | "eager") {
  return createSchema({
    project: model({
      name: t.string(),
      isPublic: t.boolean(),
    }, { load: "eager" }),
    todo: model({
      title: t.string(),
      done: t.boolean().default(false),
      project: t.belongsTo("project", { inverse: "todos" }),
    }, { load: "eager" }),
    comment: model({
      body: t.string(),
      todo: t.belongsTo("todo", { inverse: "comments" }),
    }, { load }),
  });
}

export const website = { id: "site", name: "Website", isPublic: true };
export const projects = [
  website,
  { id: "app", name: "Mobile app", isPublic: true },
  { id: "billing", name: "Billing", isPublic: false },
];
export const seed = {
  project: [website],
  todo: [
    { id: "docs", projectId: website.id, title: "Update docs", done: false },
    { id: "release", projectId: website.id, title: "Publish package", done: false },
  ],
};
