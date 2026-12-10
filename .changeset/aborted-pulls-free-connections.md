---
"@clientdb/server": patch
---

A pull holds no database connection while it is sent, and a device that leaves before its answer starts frees everything at once.

- A pull now reads everything in its transaction and returns the connection to the pool before its first line, as a bootstrap does. Since 0.9.0, a pull whose device read slowly or stopped reading kept its connection until the stream ended, up to `downloadIdleTimeoutMs` (60 s).
- `createSyncServer` (`attach`, `middleware`, `fastify`) cancels a streamed answer whose device went away while the server prepared it, such as a tab reloaded during its catch-up pull. Before, the stream and its pull were left until the idle timeout. Together with the pull holding its connection, a few reloads within a minute could exhaust the pool and stall every request, and `close()` followed by `pool.end()` waited up to 60 s.
