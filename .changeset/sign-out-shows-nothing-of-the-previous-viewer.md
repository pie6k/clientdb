---
"@clientdb/client": patch
---

After `$clear()` (sign-out), the client no longer brings back the previous viewer's data, which `live()` and `useLive` components then showed until the next sync or a reload.

Two paths did it. In a browser, a component re-rendering while `$clear()` ran read data, which started the client again: it loaded the signed-out viewer's rows, session and `$viewerId` from IndexedDB before they were deleted. And a pull, bootstrap or socket message that was on its way when `$clear()` began was still applied when it arrived, with memory storage too. The client now starts again only once storage is cleared, and a closed connection's requests are cancelled and their answers dropped. A `$ready()` waiting through `$clear()` waits for the client that starts again, and a `$sync()` whose pull `$clear()` cancelled resolves. The Swift client already drops answers that arrive after `clear()`, and starts again only after the stored copy is deleted.
