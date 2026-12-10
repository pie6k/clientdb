import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { declareClaim, generateId, storageOf } from "@clientdb/schema";
import { ExternalTables, createEngine, createSession, defineModelRules, definePermissions, type ExternalMapping, type SyncEngine } from "@clientdb/server";
import { fromPrisma } from "@clientdb/prisma";
import { scalar } from "./invoices";

const PG_URL = process.env.CLIENTDB_TEST_PG;
const describePg = PG_URL ? describe : describe.skip;

const datamodel = {
  models: [
    {
      name: "Event",
      dbName: null,
      primaryKey: null,
      fields: [
        { ...scalar, name: "id", type: "String", isId: true },
        { ...scalar, name: "day", type: "DateTime", nativeType: ["Date", []] },
        { ...scalar, name: "at", type: "DateTime", nativeType: ["Timestamp", ["3"]] },
        { ...scalar, name: "atZoned", type: "DateTime", nativeType: ["Timestamptz", ["3"]] },
        { ...scalar, name: "opens", type: "DateTime", nativeType: ["Time", ["3"]] },
        { ...scalar, name: "opensZoned", type: "DateTime", nativeType: ["Timetz", ["3"]] },
      ],
    },
    { name: "User", dbName: null, primaryKey: null, fields: [{ ...scalar, name: "id", type: "String", isId: true }] },
  ],
  enums: [],
} as const;

const staff = declareClaim("staff");
const schema = fromPrisma(datamodel);
const permissions = definePermissions(schema, [
  defineModelRules(schema, "user", {
    read: (user, $) => {
      return user.id.is($.viewer.id);
    },
  }),
  defineModelRules(schema, "event", {
    read: (_row, $) => {
      return $.claim(staff);
    },
  }),
]);

const day = Date.UTC(2026, 11, 10);
const at = Date.UTC(2026, 11, 10, 8, 30);
const opens = Date.UTC(1970, 0, 1, 8, 30, 15, 250);

/**
 * Prisma stores a `@db.Date` as a date (its UTC midnight), a `DateTime` without a zone as UTC wall time, and a
 * `@db.Time` as the UTC time of day of a date on 1970-01-01. They read the same whatever the server's time zone: the
 * `tz` vitest project runs this file again at UTC+14, where a date read as local midnight would be the previous day.
 */
describePg("date and timestamp columns of Prisma-managed tables, in any server time zone", () => {
  const name = `clientdb_dates_${Math.random().toString(36).slice(2, 10)}`;
  let pool: pg.Pool;
  let engine: SyncEngine<typeof schema>;
  const session = { ...createSession("user-1"), claims: { staff: true as const } };
  const fields = schema.meta.event!.fieldNames;
  const tables = () => new ExternalTables(schema, storageOf(schema) as ExternalMapping);

  beforeAll(async () => {
    const admin = new pg.Client({ connectionString: PG_URL });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    await admin.end();
    const url = new URL(PG_URL!);
    url.pathname = `/${name}`;
    pool = new pg.Pool({ connectionString: url.toString(), max: 4 });
    await pool.query(`CREATE TABLE "Event" (id text PRIMARY KEY, day date NOT NULL, at timestamp(3) NOT NULL, "atZoned" timestamptz(3) NOT NULL, opens time(3) NOT NULL, "opensZoned" timetz(3) NOT NULL)`);
    await pool.query(`CREATE TABLE "User" (id text PRIMARY KEY)`);
    engine = createEngine({ permissions, database: pool });
    await engine.setup();
  }, 60_000);

  afterAll(async () => {
    await engine?.stop();
    await pool?.end();
    const admin = new pg.Client({ connectionString: PG_URL });
    await admin.connect();
    await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin.end();
  });

  it("reads a row the app wrote as the dates and instants it holds", async () => {
    const id = generateId();
    await pool.query(`INSERT INTO "Event" VALUES ($1, '2026-12-10', '2026-12-10 08:30:00', '2026-12-10T08:30:00Z', '08:30:15.25', '10:30:15.25+02')`, [id]);
    const event = { id, day, at, atZoned: at, opens, opensZoned: opens };
    expect(await tables().get(pool, "default", "event", id, null)).toEqual(event);

    const loaded = await engine.partialMany(session, [{ model: "event", field: "id", key: id }]);
    const upsert = loaded.actions.find((action) => action.type === "upsert" && action.id === id);
    const row = upsert && "row" in upsert ? (upsert.row as unknown[]) : [];
    expect(Object.fromEntries(fields.map((field, i) => [field, row[i]]))).toEqual(event);

    await engine.sequenceNow();
    const log = await pool.query(`SELECT action FROM clientdb.log WHERE action->>'kind' = 'row' AND action->>'id' = $1 ORDER BY position DESC LIMIT 1`, [id]);
    expect((log.rows[0]?.action as { content?: Record<string, unknown> }).content).toMatchObject(event);
    // The drain reads captured rows as `to_jsonb` wrote them.
    const captured = await pool.query(`SELECT to_jsonb(e) AS row FROM "Event" e WHERE id = $1`, [id]);
    expect(tables().sql("event")!.fromJson(captured.rows[0].row)).toEqual(event);
    expect(tables().sql("event")!.fromJson({ opens: "23:59:59.999", opensZoned: "08:30:00+05:30:15" })).toEqual({
      opens: Date.UTC(1970, 0, 1, 23, 59, 59, 999),
      opensZoned: Date.UTC(1970, 0, 1, 3, 0, -15),
    });
  });

  it("stores the date and instants a write carries, and logs them as stored", async () => {
    const id = generateId();
    await engine.systemWrite([{ type: "create", model: "event", id, data: { id, day, at, atZoned: at, opens, opensZoned: opens } }]);
    await engine.sequenceNow();
    const stored = await pool.query(
      `SELECT day::text, to_char(at, 'YYYY-MM-DD HH24:MI') AS at, ("atZoned" = '2026-12-10T08:30:00Z') AS "atZoned", opens::text, ("opensZoned" = '08:30:15.25Z') AS "opensZoned" FROM "Event" WHERE id = $1`,
      [id],
    );
    expect(stored.rows[0]).toEqual({ day: "2026-12-10", at: "2026-12-10 08:30", atZoned: true, opens: "08:30:15.25", opensZoned: true });
    const log = await pool.query(`SELECT action FROM clientdb.log WHERE action->>'kind' = 'row' AND action->>'id' = $1 ORDER BY position DESC LIMIT 1`, [id]);
    expect((log.rows[0]?.action as { content?: Record<string, unknown> }).content).toMatchObject({ day, at, atZoned: at, opens, opensZoned: opens });
    expect(await tables().update(pool, "default", "event", id, { day: Date.UTC(2026, 11, 11), opens: Date.UTC(1970, 0, 1, 23, 45) })).toEqual({
      id,
      day: Date.UTC(2026, 11, 11),
      at,
      atZoned: at,
      opens: Date.UTC(1970, 0, 1, 23, 45),
      opensZoned: opens,
    });
  });
});
