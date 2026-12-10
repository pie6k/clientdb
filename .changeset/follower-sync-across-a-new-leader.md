---
"@clientdb/client": patch
---

`$sync()` in a tab that isn't the leader no longer waits forever when the leader changes. A tab asks the leader tab to sync for it, and only that leader answered: a tab that became the leader itself (right after `$ready()`, the first tab of a page is still waiting for the leader lock) and a leader that closed before answering left the `$sync()` pending until the tab closed. A tab that becomes the leader now syncs for what it asked, and the other tabs ask it again for theirs. The Swift client has a single client per database and no leader to change.
