# Running the clientdb benchmarks

Pick the measurement you want to explain. If Alice's todo changes locally but Bob waits to see it, `bench:server` and `bench:scale` cover delivery. The client-only `bench` script can't measure that wait.

Run commands from the repository root with Node 22+ and the Yarn version in `package.json`.

```sh
yarn install --immutable
NS=10000,50000 yarn bench
```

`yarn bench` enables Node's garbage collector and warms up both signals and MobX. It measures bulk ingest, optimistic creation, heap growth after ingest, entity hydration, indexed queries, repeated updates and observer work. Use positive multiples of 100 for `NS`: the count check assumes equal groups. The create loop caps at 20,000 even for larger datasets. The script reads `baseline/legacy-core.results.ndjson` to format its table; see the [baseline notes](./baseline/) before comparing columns.

## Prepare an isolated database

Use a disposable Postgres **cluster**, not just a spare database on a shared server. These scripts create and drop databases, sometimes forcibly. Scale can reset statement statistics across the cluster. The trigger suite issues checkpoints. Use a direct URL with `CREATEDB` and access to the new databases. Clear any unrelated `DIRECT_URL`: `engine.migrate()` can otherwise run against that database instead of the temporary one.

```sh
unset DIRECT_URL
export CLIENTDB_TEST_PG='postgresql://localhost:5432/postgres'
yarn workspace @clientdb/prisma generate
```

Replace the URL with your local test connection. Generation prepares both `bench:prisma` and `bench:scale`. For `bench:triggers` and `bench:scale`, use Linux with local Postgres visible under `/proc`. Run one benchmark at a time. Other Postgres processes can distort CPU and write-ahead log measurements.

## Choose a workload

| Command | Measurement and controls |
| --- | --- |
| `yarn bench:server` | Seeding, role-specific downloads, updates, throughput, reconnect, visibility changes, local HTTP snapshots and inline sync. Set `VISIBLE` and `HIDDEN`. Keep at least 1,000 visible rows for the indexed write loops. `commitToClientMs` starts **before** mutation, so it includes the write. |
| `yarn bench:access` | Median time from a role change to newly readable rows arriving or disappearing, plus hiding one row. Use `VISIBLE`, `HIDDEN` and `RUNS`; keep `RUNS` at most `VISIBLE`. |
| `yarn bench:serverless` | `PUSHES` shared across `INSTANCES` in one process and pool, then the median of five pulls after 1,000 changes each. No hosted function startup. |
| `yarn bench:prisma` | Compare native and mapped storage with `UPLOADS` row pairs. Measures load, confirmed updates and creates, plus direct Prisma transactions under capture. Seeding methods differ, so seed times don't isolate trigger overhead. |
| `yarn bench:lazy` | Pull payload bytes for unrelated edits, edits to held rows and idle pulls as the local dataset grows. Keep `WRITES` below `CUSTOMERS`. Compare `INTEREST=0` with the default; this strips interest fields, not permissions. |
| `yarn bench:reads` | Setup and warmed in-process relation loads, full per-viewer downloads and lookups by ID. Vary `USERS`, `DEVICES` and `RUNS`. No HTTP or inline drain. |
| `yarn bench:triggers` | Compare `MODES=none,capture,engine` for single and concurrent upserts and bulk writes. Check latency, throughput, time to drain, WAL and CPU. Tune `SINGLE`, `CONCURRENCY`, `SECONDS` and `BULK`; keep `BULK` at most `DEVICES`. Requires `CHECKPOINT`; optional `WALINSPECT=1` needs `pg_walinspect`. |

For a CPU profile of repeated revalidation after granting access, run `node --import tsx bench/_reval.ts`. It warms up five times, profiles ten calls and writes `prof-reval.cpuprofile` in the working directory.

## Scale up one variable at a time

`yarn bench:scale` runs all five suites unless you set `SUITES`. Start small. The runner forks local processes for Node servers, Prisma writers and clients. Check open-file limits, available ports, disk space for template copies and connection limits before increasing concurrency. Leave `PORT` unset for multiple servers.

```sh
SUITES=rate BASE_CLIENTS=100 RATES=10,30,60 LABEL=smoke yarn bench:scale
SUITES=clients,poll RATE=30 CLIENTS=100,500 POLL_CLIENTS=100,500 POLL_MS=5000 yarn bench:scale
SUITES=bootstrap,full RATE=30 STORMS=1,10 BASE_CLIENTS=100 FULL_CLIENTS=5 yarn bench:scale
```

| Suite | What varies | What to inspect |
| --- | --- | --- |
| `rate` | `RATES` at `BASE_CLIENTS` simulated WebSockets | Target versus achieved writes/s, failures, skipped writes (`behind`) and delivery latency. Stops early on saturation. |
| `clients` | Increasing `CLIENTS` at `RATE` writes/s | Connected sockets, deliveries/s, missed percentage, pool waits and event-loop delay. |
| `poll` | Increasing `POLL_CLIENTS` at `RATE` | Request and delivery latency at `POLL_MS`. Pulls can combine edits; the runner doesn't count expected deliveries for polls. |
| `bootstrap` | `STORMS` simultaneous first downloads under writes | `storms`: per-client latency, total completion time, failures, rows, bytes and peak server memory. |
| `full` | `FULL_CLIENTS` real clients alongside `BASE_CLIENTS` simulations | `realVsSimulated` separates when a value is readable in memory from packet arrival in a second measurement window. |

`commitToVisible` starts when the writer's Prisma call resolves. Simulated clients retain no rows. Only simulated sockets contribute expected delivery counts, so use `clients` or `rate` for that comparison. Check histogram counts before interpreting zeros. Group CPU is relative to one core; machine CPU is relative to the whole host.

### Keep runs comparable

- `DATASET=100k`, `1m` and `10m` grow total rows without expanding the active groups. `wide` expands each viewer's dataset and each write's audience. Each suite copies a retained `clientdb_scale_tpl_…` database. `RESEED=1` rebuilds it; use this after fixture changes. `KEEP_DB=1` keeps run copies too.
- If `pg_stat_statements` is installed or can be created, ensure it's preloaded and the role can reset its counters. The runner tries to create it and resets counters before timed steps when available.
- Hold `WARMUP_S`, `MEASURE_S`, `INSTANCES`, `POOL_MAX`, `WRITERS` and `WRITER_POOL` fixed across comparisons. Test `SNAPSHOTS=1` separately for process-local bootstrap caching. `PROFILE=1` records server CPU profiles; summarize them with `node --import tsx bench/scale/profile.ts bench/results/scale/profiles/smoke/*.cpuprofile` for `LABEL=smoke`.
- Save stdout. The client and server overwrite `bench/results/client.json` and `bench/results/server.json`. Prisma and scale write timestamped JSON under `bench/results/` and `bench/results/scale/`. The other package scripts report to the terminal.
- To compare a release and a branch, run matching workloads in separate checkouts with their own lockfiles and generated clients. Record the revision, command, machine, Node and Postgres settings. Repeat runs and report variation. These commands exercise workspace code, not an installed release.
