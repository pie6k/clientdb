---
"@clientdb/client": patch
---

Reading a relation or `get(id)` reactively now updates when the referenced row disappears, including when a former teammate is no longer visible.
