---
"@clientdb/server": patch
---

Avoid overlapping queries on a single Postgres connection when a bootstrap needs multiple uncached snapshot chunks. Snapshot store reads and writes still run in parallel.
