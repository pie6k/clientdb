---
"@clientdb/server": patch
---

Prisma `DateTime @db.Time` and `@db.Timetz` columns now sync. They were read as `null` (`08:30:00` isn't a date), and a write to one was rejected as not fitting its column. They now read as that time on 1970-01-01 (a `@db.Time` in UTC), as Prisma reads them, whatever the server's time zone. A write stores the UTC time of day of the value.
