# Implement a compatible client

The protocol determines which messages cross the network. The replica determines what a person sees after applying them. Test both: a client can decode a packet correctly and still lose a pending edit.

1. Read [the wire contract](protocol.md) alongside the [JSON Schema](protocol.schema.json). Use the [protocol guide](https://clientdb.com/docs/reference/protocol) to follow one request from startup to confirmation.
2. Decode the [schema interchange format](schema-ir.schema.json). `exportSchema` from `@clientdb/schema` produces this description, not database contents. The [sample schemas](schemas/) are fixed inputs.
3. Compare your schema IDs, interest hashes and row digests with [the expected encodings](hashes.json).
4. Apply the [replica semantics](replica.md) to each step in the [vectors](vectors/), checking the expected observation after **every** step. Validate the vector shape against [its schema](vector.schema.json).

## Check a change

TypeScript uses `checkVector` in `@clientdb/core`. Swift consumes the same vectors. The [server conformance suite](../packages/server/test/conformance.test.ts) applies local commits as system writes against Postgres to compare cascades and resulting rows.

Run `yarn spec:generate` at the repository root to regenerate schemas, hashes and vectors from the reference implementation. Review any differences before committing: a changed expectation can affect every supported client. CI checks reproducibility.
