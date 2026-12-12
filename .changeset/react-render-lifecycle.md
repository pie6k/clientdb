---
"@clientdb/react": patch
---

`live()` and `useLive()` keep the visible component subscribed while a transition suspends and release subscriptions from failed or abandoned renders.
