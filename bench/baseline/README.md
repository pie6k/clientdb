# What the legacy baseline measures

`yarn bench` runs the current in-memory client. To put older measurements in parentheses beside the new ones, it also reads `legacy-core.results.ndjson` here and matches records by row count (`N`). It doesn't run the older client. An unpaired value means there was no matching measurement.

`legacy-core.bench.ts` creates 100 parent rows, distributes `N` child rows among them and times creation, the first indexed count, 100 counts and 100 updates to one row. It estimates retained heap from the difference between two garbage collections. There's no network, Postgres, browser rendering or permission check in this workload.

## Compare like with like

| Metric | Why the columns differ |
| --- | --- |
| Creation | The legacy script creates all `N` rows. The current script times at most 20,000 optimistic creates on a separate client. |
| Heap | The legacy script measures after individual creates. The current client measures after bulk ingest, before hydrating all entities. |
| Repeated counts | The legacy counts use a parent ID. The current counts also filter by name. |
| Ingest, hydration and observed writes | Only the current runner times these paths separately. |

## Reproduce only with a compatible legacy checkout

The script imports an absolute `core/index` path for the older `createClientDb` and `defineEntity` APIs. It isn't a standalone benchmark of today's `@clientdb/core`. If you have the matching implementation and its dependencies, point a working copy of the script at that entry point. Run with `tsx` available and garbage collection exposed:

```sh
NS=10000,50000,100000 node --expose-gc --import tsx legacy-core.bench.ts
```

It prints one JSON object per size. Save stdout separately with the exact revision, machine and runtime. Don't overwrite the comparison input to test a branch. For a release comparison, run the same current workload against both the release and the branch under matching conditions.
