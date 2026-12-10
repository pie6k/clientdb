---
"@clientdb/client": patch
---

A write made while the client is about to send its outbox is no longer sent without a base, which a server that pruned transaction ids (after `retention.transactions`, 90 days by default) refused as `Stale`, losing the write.

The client stamps each transaction with the sync id it is first sent from, stores those bases, then sends. It collected what to send only after storing them, so a write made in between (IndexedDB takes a few milliseconds) went out with no base. Since 0.5.0, a write made during that window, for example while typing during a background pull, could be rejected `Stale` with "the server may have applied this transaction already". It now goes with the next send, stamped then. The Swift client had the same window and is fixed too.
