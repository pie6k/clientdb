---
"@clientdb/client": minor
---

**Swift behavior change:** `LiveQuery.count` now matches `rows.count` after applying the limit, like TypeScript. If you relied on the previous total, use `query.limit(nil).count`.
