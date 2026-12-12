# Reproduce a sync simulation

This private workspace checks how concurrent edits, membership changes and disconnected clients interact. It builds a deterministic sequence from a seed, runs the simulated database, server and clients, then compares each client's state and delivery history to an independent expected result. It doesn't connect to Postgres.

Run from the repository root:

```bash
yarn sim --histories 3000 --workers 2
yarn sim --trace 1043
```

The normal run exercises named scenarios before random histories. `--start` selects the first seed. When a violation appears, rerun its printed seed with `--trace` and compare the first unexpected delivery with the viewer's access at that point.

The checks cover unreadable data, missing or stale rows within a client's loaded range, incorrect group membership and delivery of content to unauthorized viewers. To check the simulator itself, `--variant noReplaySince` deliberately breaks a rule and should expose failures. Use real database tests for SQL and transaction behavior.
