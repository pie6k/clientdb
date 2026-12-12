# Shared test schemas

`@clientdb/fixtures` is a private workspace. Use it in repository tests when you need a schema shared by multiple packages. It isn't installed by applications.

- `issuesSchema` connects users, memberships, teams, issues and comments. Use it for a small relation graph, archive operations and membership changes.
- `agencySchema` supplies a larger graph for testing how access changes propagate.

Import the schema and its inferred type from the workspace entry point. The `issues` and `agency` namespaces also expose their model definitions. Keep an isolated test's custom schema in the test itself. If a shared change affects exported schema or conformance data, run `yarn spec:generate` and review the generated diff.
