# Archived clientdb measurements

These are historical observations, **not results for the current release**. The runners and storage design have changed. In particular, the HTTP payload comparison uses an earlier wire format and the Prisma measurements predate automatic trigger capture. For an actionable result, [run the current benchmarks](README.md) against the revision you plan to deploy.

## Local client

Recorded on 2026-12-01 with Node 22 and exposed garbage collection. The fixture used 100 owners and an indexed collection of child rows. Parentheses show the [legacy baseline](baseline/README.md); its create and memory workloads differ. In particular, garbage collection makes the legacy 100,000-row heap estimate unreliable.

| Backend | Rows | Ingest µs/row | Create µs/row (legacy) | Heap B/row (legacy) | Hydrate µs/entity | First indexed query ms (legacy) | 100 indexed queries ms (legacy) | 100 `update()` ms (legacy) | Observed field write µs |
|---|---|---|---|---|---|---|---|---|---|
| signals | 10,000 | 0.765 | 9.34 (30.98) | 195 (8531) | 0.218 | 0.17 (18.8) | 7.32 (22.9) | 1.55 (0.79) | 11.6 |
| signals | 50,000 | 0.626 | 10.14 (30.47) | 177 (8517) | 0.143 | 0.15 (116.8) | 6.41 (372.8) | 1.15 (0.39) | 11.79 |
| signals | 100,000 | 1.105 | 10.19 (26.61) | 177 (4321) | 0.168 | 0.21 (236.5) | 12 (1499.5) | 1.19 (0.47) | 18.94 |
| mobx | 10,000 | 0.423 | 11.09 (30.98) | 192 (8531) | 0.374 | 0.1 (18.8) | 2.05 (22.9) | 1.31 (0.79) | 10.64 |
| mobx | 50,000 | 0.796 | 10.22 (30.47) | 177 (8517) | 0.158 | 0.18 (116.8) | 6.4 (372.8) | 1.3 (0.39) | 14.09 |
| mobx | 100,000 | 0.889 | 12.53 (26.61) | 177 (4321) | 0.191 | 0.21 (236.5) | 12.1 (1499.5) | 1.48 (0.47) | 25.4 |

Ingest measures incoming row arrays. Hydration measures access to entity wrappers. Local creates and updates include optimistic transaction bookkeeping, not a server round trip. The observed write changes a field without moving the row into or out of the filtered result.

## Local Postgres and two viewers

The server run used Node 22, Postgres 16 and one team with 20,000 visible and 5,000 hidden issues. An admin could see all of them; a member saw only the visible ones. The measurements include no remote network latency. Throughput varied by about 20% across runs on the test host.

| Metric | Result |
|---|---|
| Seeding through the engine (routing + outbox, 500 rows/tx) | 1,994 rows/s |
| Cold bootstrap in-process, admin (25,000 issues) | 151.1 ms |
| Cold bootstrap in-process, member (20,000 issues) | 105.6 ms |
| HTTP NDJSON bootstrap into a client, admin: cold / warm snapshot cache | 195.9 / 92.1 ms |
| Mutation latency (permission checks + routing + outbox), p50 / p99 | 1.17 / 2.74 ms |
| Commit → visible on another client (WebSocket), p50 / p99 | 1.95 / 4.89 ms |
| Throughput, background sequencer, 16 concurrent writers: committed / delivered | 2,855 / 2,848 tx/s |
| Catch-up after 1,000 changes offline (WebSocket reconnect) | 7.1 ms |
| Promote → all 5,000 hidden issues usable on the member's client | 31.5 ms |
| Demote → hidden issues evicted | 12 ms |
| Hide one issue → move-out on the member's client | 3.6 ms |
| Hide an issue with 2,000 comments: per-row re-route / set-based subtree re-tag | 357.6 / 50.5 ms |

## Historical request-only deployment

These measurements called the Fetch handler directly. The request handled sequencing as well as the read or write. The figures omit HTTP transport, infrastructure startup and rendering. The old protocol payload size isn't a prediction for v4.

| Metric | Result |
|---|---|
| Push of one transaction incl. inline sequencing, p50 / p99 | 2.21 / 4.23 ms |
| Pull with nothing new, p50 / p99 | 0.76 / 2.47 ms |
| Push + pull in one request (`POST …/pull` with `transactions`), p50 / p99 | 2.78 / 6.45 ms |
| Pull after 1,000 changes (compacted, streamed) | 12.6 ms, 274 KB (protocol v2 rows as arrays; was 369 KB with v1 objects) |
| Throughput, 8 concurrent serverless instances (each push sequences inline) | 1,399 tx/s |

## Historical Prisma storage comparison

One team had 10,000 uploads with one file each. At the time, the engine stored routing metadata differently for managed and mapped tables. The last two rows describe that old integration. Don't call `engine.track` in an app today. Use [the Prisma guide](https://clientdb.com/docs/schema/prisma) to install capture on existing tables.

| Metric | Engine-owned tables | Prisma-managed tables |
|---|---|---|
| Bootstrap of a team member (20,000 rows) | 148.5 ms | 153.6 ms |
| Client update, confirmed, p50 / p99 | 1.91 / 3.76 ms | 2.45 / 4.87 ms |
| Client create until sequenced, p50 | 1.72 ms | 2.74 ms |
| Adopting 20,000 rows written by Prisma before clientdb (`engine.migrate()`) | n/a | 1.95 s |
| App write with Prisma (upload and file in `$transaction`), p50: plain / with `engine.track` | n/a | 1.34 / 4.67 ms |
