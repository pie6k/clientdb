---
"@clientdb/client": patch
---

`$goOffline()` now stops a pending live connection from opening after its URL resolves. `$reconnectNow()` starts it again.
