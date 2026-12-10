---
"@clientdb/server": patch
---

A Prisma `DateTime @db.Date` column reads as its UTC midnight whatever the server's time zone. A server running east of UTC (`TZ=Europe/Warsaw`) read dates as local midnight, so clients received each date a day early, and the sync log recorded the same wrong value after every write.
