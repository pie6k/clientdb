---
"@clientdb/client": patch
---

Filtered collections with `limit(0)` now report `count === 0` and `isEmpty === true` even when unobserved. Direct `.first` reads no longer sort all matches, and unordered reads stop once the requested window is full.
