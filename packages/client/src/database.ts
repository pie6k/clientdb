import {
  clientHeaders,
  CLOSE_CODES,
  FORCE_SYNC_MAX_IDS,
  isErrorCode,
  isKnownAction,
  PARTIAL_MAX_LOADS,
  PROTOCOL_VERSION,
  type ErrorMessage,
  type Limits,
  type PartialRequest,
  type PullRequest,
  interestHash,
  persistedWireRow,
  type AccessPlan,
  type ForceSyncRequest,
  type ForceSyncResult,
  type InterestDelta,
  type ClientMessage,
  type LoadKey,
  type LoadMode,
  type LoadResult,
  type QueryRequest,
  type QueryResult,
  type Replay,
  type ReplayResult,
  type RevalidateRequest,
  type RevalidateResult,
  type TransactionRejection,
  type ServerMessage,
  type SessionPermission,
  type SessionState,
  type StreamMessage,
  type SyncPacket,
  type WireRow,
  type WireTransaction,
  type SchemaCompatibility,
  type SchemaRegistration,
} from "@clientdb/core";
import { isClaim, type AnySchema, type Claim, type ClaimKind, type ClaimValue, type ModelNames, type ViewerModel } from "@clientdb/schema";
import { ClientView, sameSession, sameViewer, type ClientOptions } from "./client";
import type { ReactiveAtom, ReactiveComputed, Reactivity } from "./reactivity";
import type { ClientStorage, StorageFactory } from "./storage";
import type { EntityOf, ModelAccessors, ModelsOption, QueryOptions, ReadOnlyEntity, ReadOnlyModelAccessors, RegisterCheck, TransactionHandle, UndoResult } from "./types";

export type SyncStatus = "idle" | "loading" | "bootstrapping" | "connecting" | "online" | "offline" | "outdated" | "closed";

export interface TabLocks {
  request(name: string, callback: () => Promise<void>): Promise<unknown>;
}

export interface MultiTabOptions {
  /** Channel and lock name (default: the storage name). */
  readonly name?: string;
  readonly locks?: TabLocks;
  readonly BroadcastChannel?: typeof globalThis.BroadcastChannel;
}

export interface DatabaseClientOptions<S extends AnySchema, M extends ModelsOption<S>> extends Omit<ClientOptions<S, M>, "transport" | "loader" | "query" | "forceSync" | "revalidate" | "interest" | "reach" | "sync"> {
  /**
   * `false`: a local database with no server (tests, previews). Default: sync with the server at `url`.
   */
  readonly network?: false;
  /**
   * A custom transport instead of HTTP (tests, in-process servers); `loader` serves partial loads, `query` server
   * queries, `forceSync` row reads, `revalidate` revalidations; `interest` and `reach` steer the custom stream.
   */
  readonly transport?: ClientOptions<S, M>["transport"];
  readonly loader?: ClientOptions<S, M>["loader"];
  readonly query?: ClientOptions<S, M>["query"];
  readonly forceSync?: ClientOptions<S, M>["forceSync"];
  readonly revalidate?: ClientOptions<S, M>["revalidate"];
  readonly interest?: ClientOptions<S, M>["interest"];
  readonly reach?: ClientOptions<S, M>["reach"];
  /**
   * HTTP base of the sync endpoints: absolute (`https://api.example.com/sync`) or relative to the page
   * (`/api/sync`, resolved against `location.href`). Default `"/api/sync"`.
   */
  readonly url?: string;
  /**
   * A token for the server to verify (`Authorization: Bearer …`), e.g. your auth provider's current JWT.
   * Not needed when the sync endpoints are on your app's origin: the session cookie is sent anyway.
   */
  readonly token?: () => Promise<string | null | undefined> | string | null | undefined;
  /**
   * Realtime updates over a WebSocket (default off: the client syncs over HTTP on load, on focus, on an
   * interval and after writes). `{ url }` puts the WebSocket on another host; the client then fetches a
   * short-lived token from `{url of the HTTP endpoints}/token` (see the server's `tokens` option).
   */
  readonly live?: boolean | { readonly url: string };
  readonly WebSocket?: typeof globalThis.WebSocket;
  readonly fetch?: typeof globalThis.fetch;
  /** Backoff between retries after a failed request or a dropped WebSocket (default 250 ms, doubling up to 10 s). */
  readonly reconnect?: { readonly minDelayMs?: number; readonly maxDelayMs?: number };
  /** Persistent local storage, e.g. `indexedDb()`. With stored data the client starts offline-first and resumes. */
  readonly storage?: StorageFactory;
  /** Share one connection between tabs (default: on whenever `storage` is set). */
  readonly multiTab?: boolean | MultiTabOptions;
  /** Pull right after start (default true). */
  readonly syncOnLoad?: boolean;
  /** Pull when the window regains focus, becomes visible or comes back online (default: `!live`). */
  readonly syncOnFocus?: boolean;
  /** Pull every N ms while the tab is visible (default 30 s without `live`; `false` turns it off). */
  readonly syncIntervalMs?: number | false;
  /** Without `live`, sync right after local writes (default true). */
  readonly pushOnWrite?: boolean;
  /** Where focus/visibility/online events come from (default `window`); tests pass an EventTarget. */
  readonly focusTarget?: EventTarget;
  /** Network and storage errors (the client keeps running and retries); `$status` shows `offline`. */
  readonly onError?: (error: Error) => void;
  /**
   * Called once when the server changed a model this client uses (`$version` is `"reloadRequired"`): this code can't
   * sync anymore, so writes are refused until the page reloads. `reload()` reloads the page. Default: in a browser, a
   * `confirm` dialog that reloads when accepted; elsewhere, nothing.
   */
  readonly onReloadRequired?: (event: { readonly reload: () => void }) => void;
}

/** The session the server verified (`db.$session`). Reactive. */
export interface ClientSession {
  /** Writes throw: the client was created with `readOnly: true`, or the server reports a read-only session. */
  readonly readOnly: boolean;
  /**
   * A claim as the server's session callback set it: `db.$session.claim(currentTeamClaim)`. An unset claim reads
   * `false` or `null` (also before the server answered).
   */
  claim<Kind extends ClaimKind>(claim: Claim<string, Kind>): ClaimValue<Kind>;
}

type ViewerEntity<S extends AnySchema> = [ViewerModel<S>] extends [never] ? EntityOf<S, ModelNames<S>> : EntityOf<S, ViewerModel<S>>;

export interface ActionOptions<S extends AnySchema, M = {}> {
  /**
   * Shows the action's outcome before the server answers. Runs before `fn`; the writes inside it (`update`,
   * `create`, `delete`) change rows on this device only: never sent, stored or undoable. They are undone when
   * `fn` fails, and replaced by the synced rows once the sync after `fn` completed. The argument is the client
   * with its write methods, so read-only clients can preview too.
   */
  readonly optimistic?: (db: ClientDb<S, M>) => void;
}

/** Client members of a database client: everything except the models, prefixed with `$`. */
export interface DatabaseApi<S extends AnySchema, M = {}> {
  readonly $schema: S;
  readonly $reactivity: Reactivity;
  /** The signed-in viewer's own row (null when anonymous or not known yet). Reactive. */
  readonly $viewer: ViewerEntity<S> | null;
  /**
   * The signed-in viewer's id, as the server verified it (null when anonymous or not known yet), available before their
   * row loads: `db.todo.create({ authorId: db.$viewerId!, … })`. Reactive.
   */
  readonly $viewerId: string | null;
  /** The rest of the session the server verified: claims and read-only. Reactive. */
  readonly $session: ClientSession;
  readonly $clientId: string;
  readonly $canUndo: boolean;
  readonly $canRedo: boolean;
  readonly $pendingCount: number;
  readonly $tokens: ReadonlySet<string>;
  readonly $lastSyncId: string | null;
  /** Sync state; reactive. */
  readonly $status: SyncStatus;
  /**
   * How the server's schema compares with this client's, after the last answer that said. `"current"`: the same.
   * `"updateAvailable"`: a newer server, but every model this client uses is unchanged, so it keeps syncing (offer a
   * reload). `"reloadRequired"`: a model it uses changed, so it stops syncing and refuses writes (see `onReloadRequired`).
   * Reactive.
   */
  readonly $version: SchemaCompatibility;
  /** `leader` owns the connection; `follower` tabs relay through it. Single-tab clients are leaders. */
  readonly $role: "leader" | "follower";
  /** Runs `fn` as one transaction: applied immediately, sent atomically, undone as one step. */
  $transaction(fn: () => void): TransactionHandle;
  $undo(): UndoResult | null;
  $redo(): UndoResult | null;
  /** Several transactions as one undo step. */
  $undoGroup<T>(fn: () => T): T;
  /**
   * Listens to every transaction the server rejects (their optimistic changes are already undone); returns
   * an unsubscribe function. Without any listener or `onTransactionError`, rejections are logged.
   */
  $onTransactionError(listener: (rejection: TransactionRejection) => void): () => void;
  /**
   * Runs `fn` (a server action, a tRPC mutation, a `fetch`), then waits for a sync that started after it
   * returned, so the changes it made on the server are on this device when the promise resolves. Resolves to
   * `fn`'s result, and rejects with `fn`'s error. When only that sync fails, it still resolves: the client
   * retries in the background and reports the error through `$status` and `onError`.
   *
   * ```ts
   * const project = await db.$action(() => {
   *   return createProject("Launch");
   * });
   * ```
   */
  $action<T>(fn: () => T | Promise<T>, options?: ActionOptions<S, M>): Promise<T>;
  /**
   * A derived value over this client's data, recomputed when what it read changes; works with whichever
   * reactivity the client uses (built-in signals or MobX).
   *
   * ```ts
   * const openCount = db.$computed(() => db.todo.where({ done: false }).count);
   * ```
   */
  $computed<T>(fn: () => T, equals?: (a: T, b: T) => boolean): ReactiveComputed<T>;
  /** Runs `fn` now and whenever this client's data it read changes, with the client's reactivity. Returns a disposer. */
  $effect(fn: () => void): () => void;
  /**
   * Resolves when the eager models are usable, from local storage or the network. Starts the client if it
   * hasn't started yet; safe to call any number of times. While the server can't be reached it stays pending
   * (the client retries); it rejects when the client is outdated (`SchemaOutdatedError`), the server refuses
   * the session (`SyncRequestError` with status 401 or 403) or its `load` (`NotAllowedError`), or the `url`
   * can't be resolved.
   */
  $ready(): Promise<void>;
  /**
   * Pushes pending writes and brings this device up to date with everything the server committed before the
   * call: resolves after a pull that started after it (with a pull in flight, the next one; calls made meanwhile
   * share it), and after the revalidations and loads it started are answered (rows a gained token grants). With a
   * live socket, a barrier on the socket instead of a pull. Follower tabs ask the leader.
   */
  $sync(): Promise<void>;
  /** Drops the WebSocket and reconnects immediately. */
  $reconnectNow(): void;
  /** Simulates going offline until `$reconnectNow()`. */
  $goOffline(): void;
  /** Stops syncing and closes storage. */
  $close(): Promise<void>;
  /**
   * Deletes local data and pending writes (call it on sign-out), in every tab sharing the storage. The client
   * starts again, empty, on next use, once storage is cleared; nothing it was still receiving reaches it.
   */
  $clear(): Promise<void>;
  /** Sends queued transactions now instead of at the end of the current microtask. */
  $flush(): void;
  /** Applies a server packet (custom transports, tests). */
  $receive(packet: SyncPacket): void;
  /** Bulk rows as arrays in schema field order, optionally followed by revision and groups (tests, custom bootstraps). */
  $ingest<N extends ModelNames<S>>(model: N, rows: readonly WireRow[]): void;
  $markCovered<N extends ModelNames<S>>(model: N, field: string | null, key: unknown): void;
  /** @internal The reactive view (used by storage, tabs and tests). */
  readonly $view: ClientView;
}

export type ClientDb<S extends AnySchema, M = {}> = DatabaseApi<S, M> & ModelAccessors<S, M>;

/** Members of `DatabaseApi` that write: a read-only client has none of them. */
type WriteMembers = "$transaction" | "$undo" | "$redo" | "$undoGroup" | "$canUndo" | "$canRedo" | "$viewer";

/** A client created with `readOnly: true`: no create, update, delete, archive, transactions or undo in its types. */
export type ReadOnlyClientDb<S extends AnySchema, M = {}> = Omit<DatabaseApi<S, M>, WriteMembers> & {
  /** The signed-in viewer's own row (null when anonymous or not known yet). Reactive. */
  readonly $viewer: ReadOnlyEntity<ViewerEntity<S>> | null;
} & ReadOnlyModelAccessors<S, M>;

class Deferred {
  readonly promise: Promise<void>;
  resolve!: () => void;
  reject!: (error: Error) => void;
  constructor() {
    this.promise = new Promise((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
    });
    this.promise.catch(() => {});
  }
}

/** The server changed a model this client uses (or speaks another protocol): reload the app. Ids are schema ids. */
export class SchemaOutdatedError extends Error {
  constructor(
    readonly serverSchema: string,
    readonly clientSchema: string,
  ) {
    super(`Schema mismatch: server ${serverSchema}, client ${clientSchema}; reload the app`);
  }
}

/** A sync request the server answered with an error status. */
export class SyncRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }

  /** The server refused the session: retrying won't help until the user signs in again. */
  get unauthorized(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

/**
 * The server's session may not do what the client asked (HTTP 403 `NotAllowed`): `"load"`, download more than
 * the session's `load` allows (the client stops syncing and `$ready()` rejects); `"forceSync"`, repair rows.
 */
export class NotAllowedError extends SyncRequestError {
  override name = "NotAllowedError";
  constructor(
    readonly permission: SessionPermission,
    message: string,
  ) {
    super(403, message);
  }
}

/** The server speaks another protocol (`ProtocolMismatch`, or a message or error code this client doesn't know): reload. */
function protocolMismatch(): SchemaOutdatedError {
  return new SchemaOutdatedError("protocol", String(PROTOCOL_VERSION));
}

/**
 * The error for a failed sync request: `SchemaOutdatedError` for another protocol (409, or an error code this client
 * doesn't know), `NotAllowedError` when the session may not, else `SyncRequestError`.
 */
async function requestFailure(res: Response, what: string): Promise<Error> {
  if (res.status === 409) return protocolMismatch();
  const body = (await res.json().catch(() => null)) as Partial<ErrorMessage> | null;
  if (body?.type === "error" && !isErrorCode(body.code)) return protocolMismatch();
  if (body?.code === "NotAllowed" && body.permission) return new NotAllowedError(body.permission, body.message ?? `${what}: not allowed`);
  return new SyncRequestError(res.status, `${what} failed: ${res.status}${body?.message ? ` ${body.code ? `${body.code}: ` : ""}${body.message}` : ""}`);
}

/** Splits a streamed response body into JSON lines. */
async function* ndjson(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamMessage> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline);
      buffer = buffer.slice(newline + 1);
      if (line) yield JSON.parse(line) as StreamMessage;
    }
  }
  if (buffer.trim()) yield JSON.parse(buffer) as StreamMessage;
}

/** Transactions a request sends for the first time: this tab's (by id) and other tabs' (as stamped for it). */
interface FirstSent {
  readonly own: readonly string[];
  readonly others: readonly WireTransaction[];
}

/** Messages between tabs. */
type TabMessage =
  | { readonly t: "packet"; readonly packet: SyncPacket }
  | { readonly t: "outbox" }
  | { readonly t: "status"; readonly status: SyncStatus }
  | { readonly t: "reset" }
  | { readonly t: "sync"; readonly id: string }
  | { readonly t: "synced"; readonly id: string }
  /** A tab became the leader: followers ask it again for the syncs they wait for (a closing leader answers none). */
  | { readonly t: "leader" }
  /** A follower asks the leader for its server state (after loading from storage, which can lag the leader's packets). */
  | { readonly t: "resync"; readonly tab: string }
  /** The leader's server state, for one tab or (`tab: null`) every follower: they replace theirs with it. */
  | { readonly t: "snapshot"; readonly tab: string | null; readonly state: TabSnapshot }
  /** A follower's new interest, for the leader's stream (replay ids are prefixed with the asking tab's id). */
  | { readonly t: "interest"; readonly add: readonly string[]; readonly replays: readonly Replay[] }
  /** The answer to a replay a tab asked for (by its prefixed id). */
  | { readonly t: "replay"; readonly result: ReplayResult }
  /** A tab signs out: every tab stops and drops its data before that tab clears storage. */
  | { readonly t: "clear" };

interface TabSnapshot {
  readonly rows: Readonly<Record<string, readonly WireRow[]>>;
  readonly tokens: readonly string[];
  readonly planHash: string | null;
  readonly plan: AccessPlan | null;
  readonly syncId: string | null;
  readonly session: SessionState | undefined;
}

/** Tabs sharing storage coordinate through a BroadcastChannel and a Web Lock of this name. */
function tabsOf(options: DatabaseClientOptions<AnySchema, {}>, storage: ClientStorage | null) {
  if (!storage || options.multiTab === false) return null;
  const settings = typeof options.multiTab === "object" ? options.multiTab : {};
  return {
    name: settings.name ?? `clientdb-tabs:${(storage as { name?: string }).name ?? "default"}`,
    BroadcastChannel: settings.BroadcastChannel ?? globalThis.BroadcastChannel,
    locks: settings.locks ?? (globalThis.navigator as { locks?: TabLocks } | undefined)?.locks,
  };
}

/* ------------------------------------------------------------------------------------------------
 * HTTP transport
 * ---------------------------------------------------------------------------------------------- */

const DEFAULT_SYNC_URL = "/api/sync";

/** A mistake in the client's options: retrying can't fix it. */
class ConfigurationError extends Error {}

/** Absolute base URL (no trailing slash); relative URLs resolve against the page's `location`. */
function resolveSyncUrl(url: string = DEFAULT_SYNC_URL, base: string | undefined = (globalThis as { location?: { href?: string } }).location?.href): string {
  let resolved: URL;
  try {
    resolved = new URL(url, base);
  } catch {
    throw new ConfigurationError(
      base
        ? `createDatabaseClient: invalid url "${url}"`
        : `createDatabaseClient: url "${url}" is relative and there is no page location to resolve it against; pass an absolute URL (e.g. "https://app.example.com${url.startsWith("/") ? url : `/${url}`}")`,
    );
  }
  return resolved.href.replace(/\/$/, "");
}

const randomId = () => Math.random().toString(36).slice(2);

/** The server reported another viewer than the stored data's: start over. */
class ViewerChanged extends Error {}

function sessionOf(message: SessionState): SessionState {
  return { viewer: message.viewer, claims: message.claims, readOnly: message.readOnly };
}

class HttpTransport {
  private readonly doFetch: typeof fetch;
  private resolvedBase: string | null = null;
  private resolvedLiveBase: string | null | undefined;
  /** Sent with every request (`ClientDB-Client-Id`), so a server can tell this client's open socket that its session changed. */
  clientId: () => string | null = () => null;
  /** The plan the client evaluates with (`ClientDB-Plan-Hash`): answers carry the plan when it differs. */
  planHash: () => string | null = () => null;
  /** The server's limits, from its last `meta` or `hello` (null before the first). */
  limits: Limits | null = null;
  private syncToken: { token: string; expiresAt: number } | null = null;

  constructor(
    private readonly options: Pick<DatabaseClientOptions<AnySchema, {}>, "url" | "token" | "fetch" | "live">,
    private readonly schema: AnySchema,
  ) {
    this.doFetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** This client's schema id, sent on every request (`ClientDB-Schema`, the WebSocket `hello`'s `schema`). */
  get schemaId(): string {
    return this.schema.id;
  }

  /** Told how the server's schema compares with this client's, on every response that says (`meta`, the WebSocket `hello`). */
  versionChanged: (version: SchemaCompatibility, serverSchema: string) => void = () => {};

  /** Resolved on first use, not at creation: a module-level client is also evaluated during SSR (no `location`). */
  get base(): string {
    return (this.resolvedBase ??= resolveSyncUrl(this.options.url));
  }

  private get liveBase(): string | null {
    if (this.resolvedLiveBase === undefined) this.resolvedLiveBase = typeof this.options.live === "object" ? resolveSyncUrl(this.options.live.url) : null;
    return this.resolvedLiveBase;
  }

  private async token(): Promise<string | null> {
    return (await this.options.token?.()) ?? null;
  }

  /**
   * Sends a request with the client's credentials and schema id. A server that doesn't know the schema id (a newer
   * client than the server's release, say) answers `SchemaUnknown`: the client registers its manifest and asks again.
   */
  private async send(path: string, init: RequestInit = {}, params: Record<string, string> = {}): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
      const token = await this.token();
      const url = new URL(`${this.base}${path}`);
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
      const headers: Record<string, string> = {
        ...clientHeaders({ schema: this.schema.id, clientId: this.clientId(), planHash: this.planHash() }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(init.headers as Record<string, string> | undefined),
      };
      const res = await this.doFetch(url, { ...init, headers });
      if (res.status !== 412 || attempt > 0) return res;
      await this.registerSchema();
    }
  }

  /** Records this client's manifest on the server (`POST …/schema`), so it resolves the client's schema id. */
  async registerSchema(): Promise<void> {
    const res = await this.send("/schema", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ models: this.schema.manifest } satisfies SchemaRegistration) });
    if (!res.ok) throw await requestFailure(res, "schema registration");
  }

  private post(path: string, body: unknown): Promise<Response> {
    return this.send(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  }

  /** A sync token for a WebSocket on another host, minted by the server's `GET …/token`. */
  private async liveToken(): Promise<string | null> {
    if (this.syncToken && this.syncToken.expiresAt - Date.now() > 30_000) return this.syncToken.token;
    return this.renewLiveToken();
  }

  /** When the live socket's sync token expires (epoch ms); null when the socket isn't authenticated by one. */
  get liveTokenExpiresAt(): number | null {
    return this.liveBase ? (this.syncToken?.expiresAt ?? null) : null;
  }

  /** A new sync token, sent on the open socket before the old one expires so the server keeps it open. */
  async renewLiveToken(): Promise<string> {
    const res = await this.send("/token", { credentials: "include" });
    if (!res.ok) throw await requestFailure(res, "/token");
    this.syncToken = (await res.json()) as { token: string; expiresAt: number };
    return this.syncToken.token;
  }

  forgetLiveToken() {
    this.syncToken = null;
  }

  /** WebSocket URL; browsers can't set WebSocket headers, so the token goes in the query string. */
  async liveUrl(): Promise<URL> {
    const url = new URL(`${this.liveBase ?? this.base}/live`);
    url.protocol = url.protocol === "https:" ? "wss:" : url.protocol === "http:" ? "ws:" : url.protocol;
    const token = this.liveBase ? await this.liveToken() : await this.token();
    if (token) url.searchParams.set("token", token);
    return url;
  }

  private async stream(path: string, init: RequestInit, params?: Record<string, string>): Promise<AsyncGenerator<StreamMessage>> {
    const res = await this.send(path, init, params);
    if (!res.ok) throw await requestFailure(res, path);
    if (!res.body) throw new SyncRequestError(res.status, `${path} failed: empty response`);
    return this.checked(ndjson(res.body));
  }

  private async *checked(messages: AsyncGenerator<StreamMessage>): AsyncGenerator<StreamMessage> {
    for await (const message of messages) {
      if (!STREAM_MESSAGES.has(message.type)) throw protocolMismatch();
      if (message.type === "meta") {
        this.limits = message.limits;
        this.versionChanged(message.compatibility, message.schema);
        if (message.compatibility === "reloadRequired") throw new SchemaOutdatedError(message.schema, this.schema.id);
      }
      if (message.type === "error") throw isErrorCode(message.code) ? new Error(`${message.code}: ${message.message}`) : protocolMismatch();
      yield message;
    }
  }

  /** `models`: only these of the models `load` holds whole (`"lazy"`: no rows at all, meta only). */
  bootstrap(options: { models?: readonly string[]; load: LoadMode; signal?: AbortSignal }) {
    const params: Record<string, string> = {};
    if (options.models) params.models = options.models.join(",");
    if (options.load !== "schema") params.load = options.load;
    return this.stream("/bootstrap", options.signal ? { signal: options.signal } : {}, params);
  }

  pull(body: PullRequest, signal?: AbortSignal) {
    return this.stream("/pull", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), ...(signal ? { signal } : {}) });
  }

  /**
   * Rows of lazy models for every load key in `loads` (with their eager relations): one request per `limits.loads`,
   * merged into one answer read at the earliest of their stamps.
   */
  async partial(loads: readonly LoadKey[]): Promise<LoadResult> {
    const results = await Promise.all(chunked(loads, this.limits?.loads ?? PARTIAL_MAX_LOADS).map((chunk) => this.partialChunk(chunk)));
    return merged(results, (result) => ({ actions: result.actions, covered: result.covered }));
  }

  private async partialChunk(loads: readonly LoadKey[]): Promise<LoadResult> {
    const body: PartialRequest = { loads: loads.map((load) => ({ model: load.model, field: load.field, key: load.field === null ? null : String(load.key) })) };
    const res = await this.post("/partial", body);
    if (!res.ok) throw await requestFailure(res, "partial load");
    return (await res.json()) as LoadResult;
  }

  /** Reads held rows again (`POST /revalidate`). */
  async revalidate(request: RevalidateRequest): Promise<RevalidateResult> {
    const res = await this.post("/revalidate", request);
    if (!res.ok) throw await requestFailure(res, "revalidate");
    return (await res.json()) as RevalidateResult;
  }

  /** One page of a server query (`POST /query`). */
  async query(request: QueryRequest): Promise<QueryResult> {
    const res = await this.post("/query", request);
    if (!res.ok) throw await requestFailure(res, "query");
    return (await res.json()) as QueryResult;
  }

  /** Reads rows again (`POST /force-sync`): one request per `limits.forceSyncIds` ids, merged like `partial`. */
  async forceSync(request: ForceSyncRequest): Promise<ForceSyncResult> {
    const results = await Promise.all(
      chunked(request.ids, this.limits?.forceSyncIds ?? FORCE_SYNC_MAX_IDS).map(async (ids) => {
        const res = await this.post("/force-sync", { model: request.model, ids } satisfies ForceSyncRequest);
        if (!res.ok) throw await requestFailure(res, "forceSync");
        return (await res.json()) as ForceSyncResult;
      }),
    );
    return merged(results, (result) => ({ actions: result.actions, covered: result.covered, missing: result.missing }));
  }
}

function chunked<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks.length ? chunks : [[]];
}

/**
 * Answers of one request split by the server's limits, as one: read at the earliest of their stamps, which keeps the
 * merged answer as conservative as its oldest part (each part's rows carry their own stamps).
 */
function merged<T extends LoadResult>(results: readonly T[], lists: (result: T) => Partial<Record<keyof T, readonly unknown[]>>): T {
  if (results.length === 1) return results[0]!;
  const earliest = results.reduce((first, result) => (result.stamp < first.stamp ? result : first));
  const combined: Record<string, unknown[]> = {};
  for (const result of results) for (const [key, list] of Object.entries(lists(result))) (combined[key] ??= []).push(...(list as unknown[]));
  const plan = results.find((result) => result.plan)?.plan;
  return { ...earliest, ...(plan ? { plan } : {}), ...combined };
}

/** Stream lines of this protocol version; any other means the server speaks another (`ProtocolMismatch`). */
const STREAM_MESSAGES: ReadonlySet<string> = new Set<StreamMessage["type"]>(["meta", "rows", "done", "covered", "actions", "replay", "end", "revalidate", "reset", "interestUnknown", "error"]);

/** Server WebSocket messages of this protocol version. */
const SERVER_MESSAGES: ReadonlySet<string> = new Set<ServerMessage["type"]>(["hello", "session", "packet", "replay", "synced", "revalidate", "reset", "error"]);

/* ------------------------------------------------------------------------------------------------
 * Driver: one run of loading and syncing (replaced by `$clear()`)
 * ---------------------------------------------------------------------------------------------- */

interface Driver {
  start(): void;
  ready(): Promise<void>;
  readonly role: "leader" | "follower";
  sync(): Promise<void>;
  /**
   * Resolves once a pull that starts after the call succeeds, however many retries that takes, or once syncing
   * stops (closed, outdated client, refused session).
   */
  afterSync(): Promise<void>;
  reconnectNow(): void;
  goOffline(): void;
  /**
   * Stops syncing and closes storage, journaling unconfirmed transactions first unless `discard` (the data is
   * being cleared). Resolves, and releases the leader lock, once nothing more is written.
   */
  close(options?: { readonly discard?: boolean }): Promise<void>;
  /** Called by the view when new local transactions exist. */
  onLocalTxs(): void;
  /** Called by the view when the replica wants more of the stream (see `ClientOptions.interest`). */
  interest(delta: InterestDelta): void;
}

interface DriverHost {
  readonly view: ClientView;
  readonly http: HttpTransport;
  readonly storage: ClientStorage | null;
  readonly options: DatabaseClientOptions<AnySchema, {}>;
  setStatus(status: SyncStatus): void;
  report(error: unknown): void;
  /** Another tab signs out: drop this driver and the view's data. */
  clearedElsewhere(): void;
  /** Resolves once a sign-out (`$clear()` in this tab or another) finished clearing storage: a driver loads after it. */
  readonly cleared: Promise<void>;
}

const SESSION_RECONNECT_MS = 10_000;

/** The driver was closed (`$close()`, `$clear()`): what it was doing stops before it reaches the view or storage. */
class DriverClosed extends Error {}

/** A follower can adopt a session in memory before it becomes responsible for persisting it. */
function createSession(view: ClientView, storage: ClientStorage | null, ensureOpen: () => void, reset: () => void, announceReset: () => void) {
  let stored: SessionState | undefined;

  function restore(session: SessionState | undefined) {
    stored = session;
    if (session !== undefined) view.setSession(session);
  }

  function persist(session: SessionState | undefined) {
    if (!storage || !session || (stored && sameSession(stored, session))) return;
    stored = session;
    return storage.setSession(session);
  }

  /**
   * Applies the session the server verified. When stored data belongs to another viewer, it is deleted (in
   * memory and on disk) and `ViewerChanged` asks the caller to start over with a bootstrap.
   */
  async function verify(message: SessionState, midStream: boolean) {
    ensureOpen();
    const session = sessionOf(message);
    const previous = stored !== undefined ? stored.viewer : view.viewer;
    const changed = previous !== undefined && !sameViewer(previous, session.viewer);
    if (changed) {
      reset();
      await storage?.clear();
      ensureOpen();
      announceReset();
      stored = undefined;
    }
    view.setSession(session);
    if (changed && midStream) throw new ViewerChanged();
    const saving = persist(session);
    if (saving) await saving;
  }

  return { restore, persist, verify };
}

/** Tracks this tab's durable bases. A leader also drains other tabs' writes from the shared journal. */
function createOutbox(view: ClientView, storage: ClientStorage | null, shared: boolean, ensureOpen: () => void) {
  const journaled = new Map<string, string | undefined>();

  function remember(transactions: readonly WireTransaction[]) {
    for (const tx of transactions) journaled.set(tx.clientTransactionId, tx.baseSyncId);
  }

  /**
   * Everything not yet confirmed, about to be sent: this tab's outbox plus (multi-tab) other tabs' journaled
   * transactions. Each carries its base (`WireTransaction.baseSyncId`), stored before it goes out; `firstSent` names those
   * this send stamps, which count as never sent again if the server refuses the request unapplied (`unsend`).
   */
  async function outgoing(): Promise<{ transactions: WireTransaction[]; firstSent: FirstSent }> {
    const stored = storage && shared ? await storage.outbox() : [];
    ensureOpen();
    const storedBases = new Map<string, string>();
    for (const tx of stored) if (tx.baseSyncId !== undefined) storedBases.set(tx.clientTransactionId, tx.baseSyncId);
    const own = view.stampOutbox(storedBases);
    // Taken with the stamping: a transaction made while the bases are journaled has none, and goes with the next send.
    const transactions = view.unconfirmed();
    await journal();
    ensureOpen();
    if (!stored.length) return { transactions, firstSent: { own, others: [] } };
    const syncId = view.replica.syncId;
    const ids = new Set(transactions.map((tx) => tx.clientTransactionId));
    const stamped: WireTransaction[] = [];
    for (const tx of stored) {
      if (ids.has(tx.clientTransactionId)) continue;
      if (syncId !== null && tx.baseSyncId === undefined) stamped.push({ ...tx, baseSyncId: syncId });
      else transactions.push(tx);
    }
    if (stamped.length) await storage!.outboxPut(stamped);
    return { transactions: transactions.concat(stamped), firstSent: { own, others: stamped } };
  }

  /** The server refused the request unapplied (`reset`): what it sent first counts as never sent. */
  async function unsend(firstSent: FirstSent) {
    if (firstSent.own.length) view.unstampOutbox(firstSent.own);
    await journal();
    if (firstSent.others.length) await storage!.outboxPut(firstSent.others.map(({ baseSyncId: _base, ...tx }) => tx));
  }

  /** Keeps the durable outbox in step with this tab's unconfirmed transactions (and their bases). */
  async function journal() {
    if (!storage) return;
    const current = view.unconfirmed();
    const ids = new Set(current.map((tx) => tx.clientTransactionId));
    const changed = current.filter((tx) => !journaled.has(tx.clientTransactionId) || journaled.get(tx.clientTransactionId) !== tx.baseSyncId);
    const removed = [...journaled.keys()].filter((id) => !ids.has(id));
    remember(changed);
    for (const id of removed) journaled.delete(id);
    await storage.outboxPut(changed);
    await storage.outboxDelete(removed);
  }

  function settle(packet: SyncPacket, report: (error: unknown) => void) {
    const settled = [...(packet.confirmed ?? []), ...(packet.rejected ?? []).map((r) => r.clientTransactionId)];
    if (settled.length && storage) void storage.outboxDelete(settled).catch(report);
    void journal().catch(report);
  }

  return { remember, clear: () => journaled.clear(), journal, outgoing, unsend, settle };
}

/** Pull and live hello both ask for confirmations for other tabs and clients from before a reload. */
function otherClients(transactions: readonly WireTransaction[], own: string) {
  return [...new Set(transactions.map((tx) => tx.clientId).filter((id) => id !== own))];
}

/** All send bookkeeping dies with the socket. */
interface Connection {
  readonly ws: WebSocket;
  readonly sent: Set<string>;
  firstSent: FirstSent;
  /** Null until hello is sent. A disconnect answers every outstanding barrier with false (fall back to HTTP). */
  barriers: Map<string, (answered: boolean) => void> | null;
}

function createLiveTransport(
  { view, http, options }: DriverHost,
  outbox: ReturnType<typeof createOutbox>,
  session: ReturnType<typeof createSession>,
  events: {
    signal: AbortSignal;
    scoped: boolean;
    replays: ReadonlyMap<string, Replay>;
    report(error: unknown): void;
    failed(error: unknown): void;
    opened(): void;
    online(): void;
    disconnected(code: number | undefined, error: ErrorMessage | null): void;
    onServerPacket(packet: SyncPacket): void;
    onReplay(result: ReplayResult): void;
    recover(reason: "reset" | "revalidate"): Promise<void>;
  },
) {
  const { signal, report, failed, onServerPacket, onReplay } = events;
  const load = options.load ?? "schema";
  let current: Connection | null = null;
  let sessionReconnectAt = -Infinity;

  // The HTTP session has other tokens than the socket's. Reconnect with fresh credentials, rate limited
  // in case the two keep disagreeing.
  view.replica.onSessionDiverged = () => {
    if (!current?.barriers || Date.now() - sessionReconnectAt < SESSION_RECONNECT_MS) return;
    sessionReconnectAt = Date.now();
    http.forgetLiveToken();
    current.ws.close();
  };

  function send(connection: Connection, transactions: readonly WireTransaction[]) {
    if (!transactions.length) return;
    for (const tx of transactions) connection.sent.add(tx.clientTransactionId);
    connection.ws.send(JSON.stringify({ type: "transactions", transactions } satisfies ClientMessage));
  }

  async function deliver() {
    const connection = current;
    if (connection?.ws.readyState !== 1) return;
    const { transactions, firstSent } = await outbox.outgoing();
    if (current !== connection) return outbox.unsend(firstSent);
    const unsent = transactions.filter((tx) => !connection.sent.has(tx.clientTransactionId));
    if (!unsent.length) return;
    const previous = connection.firstSent;
    connection.firstSent = { own: [...previous.own, ...firstSent.own], others: [...previous.others, ...firstSent.others] };
    send(connection, unsent);
  }

  /** False before hello or when the connection drops: the driver falls back to a pull. */
  async function barrier(): Promise<boolean> {
    const connection = current;
    if (!connection?.barriers) return false;
    await deliver();
    if (current !== connection) return false;
    const id = randomId();
    const { barriers } = connection;
    const answered = new Promise<boolean>((resolve) => barriers.set(id, resolve));
    connection.ws.send(JSON.stringify({ type: "sync", id } satisfies ClientMessage));
    return answered;
  }

  function endBarriers(connection: Connection | null) {
    if (!connection?.barriers) return;
    for (const resolve of connection.barriers.values()) resolve(false);
    connection.barriers.clear();
  }

  function sendInterest(ws: WebSocket, add: readonly string[], asked: Iterable<Replay>) {
    if (add.length) ws.send(JSON.stringify({ type: "interest", add } satisfies ClientMessage));
    for (const replay of asked) ws.send(JSON.stringify({ type: "interest", add: [], replay } satisfies ClientMessage));
  }

  function open(url: URL) {
    const WS = options.WebSocket ?? globalThis.WebSocket;
    const ws = new WS(url);
    const connection: Connection = { ws, sent: new Set(), firstSent: { own: [], others: [] }, barriers: null };
    current = connection;
    let renewTimer: ReturnType<typeof setTimeout> | null = null;
    // The server closes a token socket when its token expires: send a new one a little before.
    const scheduleRenewal = () => {
      const expiresAt = http.liveTokenExpiresAt;
      if (expiresAt === null) return;
      const remaining = expiresAt - Date.now();
      renewTimer = setTimeout(
        () => {
          if (current !== connection) return;
          http.renewLiveToken().then((token) => {
            if (current !== connection || ws.readyState !== 1) return;
            ws.send(JSON.stringify({ type: "token", token } satisfies ClientMessage));
            scheduleRenewal();
          }, report);
        },
        Math.max(0, remaining - Math.min(30_000, remaining / 5)),
      );
    };
    ws.onopen = () => {
      scheduleRenewal();
      events.opened();
      void outbox.outgoing().then(({ transactions, firstSent }) => {
        if (signal.aborted) return;
        if (current !== connection) return outbox.unsend(firstSent);
        connection.firstSent = firstSent;
        const addresses = events.scoped ? view.replica.interest() : undefined;
        ws.send(
          JSON.stringify({
            type: "hello",
            protocol: PROTOCOL_VERSION,
            schema: http.schemaId,
            clientId: view.clientId,
            planHash: http.planHash(),
            sinceSyncId: view.replica.syncId,
            knownTokens: [...view.replica.tokens],
            clientIds: otherClients(transactions, view.clientId),
            ...(load === "schema" ? {} : { load }),
            ...(addresses ? { interest: addresses } : {}),
          } satisfies ClientMessage),
        );
        send(connection, transactions);
        sendInterest(ws, [], events.replays.values());
        connection.barriers = new Map();
        events.online();
      }, report);
    };
    /** The `error` the server sent before closing: the close code decides, the error adds its detail. */
    let lastError: ErrorMessage | null = null;
    ws.onmessage = (event) => {
      if (signal.aborted) return;
      const message = JSON.parse(String(event.data)) as ServerMessage;
      if (!SERVER_MESSAGES.has(message.type) || (message.type === "error" && !isErrorCode(message.code))) {
        failed(protocolMismatch());
        ws.close();
        return;
      }
      if (message.type === "packet") onServerPacket(message.packet);
      else if (message.type === "replay") onReplay(message);
      else if (message.type === "reset" || message.type === "revalidate") {
        // Nothing applied: the reconnect waits for a fresh load or revalidation.
        void outbox
          .unsend(connection.firstSent)
          .then(() => events.recover(message.type))
          .catch(report);
      } else if (message.type === "synced") {
        if (message.syncId !== null) onServerPacket({ syncId: message.syncId, actions: [] });
        connection.barriers?.get(message.id)?.(true);
        connection.barriers?.delete(message.id);
      } else if (message.type === "hello" || message.type === "session") {
        if (message.type === "hello") {
          http.limits = message.limits;
          http.versionChanged(message.compatibility, message.schema);
          if (message.compatibility === "reloadRequired") {
            failed(new SchemaOutdatedError(message.schema, http.schemaId));
            ws.close();
            return;
          }
        }
        void session.verify(message, true).catch((error) => {
          if (error instanceof ViewerChanged) ws.close();
          else report(error);
        });
      } else if (message.code !== "SchemaUnknown") {
        lastError = message;
      }
    };
    ws.onclose = (event: { readonly code?: number }) => {
      if (renewTimer) clearTimeout(renewTimer);
      if (current === connection) current = null;
      endBarriers(connection);
      events.disconnected(event.code, lastError);
    };
    ws.onerror = () => {};
  }

  return {
    open,
    deliver,
    barrier,
    interest(add: readonly string[], asked: readonly Replay[]) {
      if (current?.barriers) sendInterest(current.ws, add, asked);
    },
    get socket() {
      return current?.ws;
    },
    cancelBarriers() {
      endBarriers(current);
    },
  };
}

function createDriver(host: DriverHost): Driver {
  const { view, http, storage, options } = host;
  const realtime = !!options.live;
  const load = options.load ?? "schema";
  const multiTab = tabsOf(options, storage);
  // A leader doesn't know which rows other tabs hold: multi-tab clients ask for every change.
  const scoped = !multiTab;
  const tabId = randomId();
  const ready = new Deferred();
  // Aborting stops incoming work immediately, but the leader lock must wait for storage to close.
  const storageClosed = new Deferred();
  const cleanups: (() => void)[] = [];
  const followerSyncs = new Map<string, () => void>();
  const requests = new AbortController();
  const { signal } = requests;
  function ensureOpen() {
    if (signal.aborted) throw new DriverClosed();
  }
  function report(error: unknown) {
    if (!signal.aborted) host.report(error);
  }

  // All started tabs journal writes. Only the leader moves on to running the network.
  let phase: "idle" | "started" | "network" = "idle";
  let status: SyncStatus = "idle";
  let role: "leader" | "follower" = multiTab ? "follower" : "leader";
  let channel: BroadcastChannel | null = null;
  let followerRetryTimer: ReturnType<typeof setTimeout> | null = null;
  /** An outdated client or refused session stops waiting for sync; going offline just pauses retries. */
  let stopped = false;
  let offline = false;
  /** Socket closes and failed requests back off independently. */
  let reconnectAttempt = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let retryAttempt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let connecting: Promise<void> | null = null;
  let schemaRegistration: Promise<void> | null = null;
  const recovering: { reset?: Promise<void>; revalidate?: Promise<void> } = {};
  let pushScheduled = false;
  let staleModels: readonly string[] = [];
  /** The pull (or live barrier) in flight, and the one queued behind it, shared by every caller meanwhile. */
  let pulling: Promise<void> | null = null;
  let queuedPull: Promise<void> | null = null;
  const syncWaiters = new Set<() => void>();
  /** Interest at the last answered pull, and replays not answered yet (including followers'). */
  let sentInterest: { readonly hash: string; readonly addresses: ReadonlySet<string> } | null = null;
  const replays = new Map<string, Replay>();
  const outbox = createOutbox(view, storage, !!multiTab, ensureOpen);
  function clearViewer() {
    view.clear();
    outbox.clear();
    replays.clear();
  }
  const session = createSession(view, storage, ensureOpen, clearViewer, () => channel?.postMessage({ t: "reset" } satisfies TabMessage));
  const live = createLiveTransport(host, outbox, session, {
    signal, scoped, replays, report, failed, onServerPacket, onReplay, recover, disconnected,
    opened() {
      reconnectAttempt = 0;
      retryAttempt = 0;
    },
    online() {
      stopped = false;
      setStatus("online");
      ready.resolve();
      // An `$action` whose sync failed is still waiting for one.
      if (syncWaiters.size) void sync().catch(report);
    },
  });
  cleanups.push(() => {
    view.replica.onSessionDiverged = null;
  });

  function setStatus(next: SyncStatus) {
    status = next;
    host.setStatus(next);
    if (role === "leader") channel?.postMessage({ t: "status", status: next } satisfies TabMessage);
  }

  /** New local transactions: journal them, then send (leader) or tell the leader (follower). */
  function onLocalTxs() {
    view.markAllSent();
    if (phase === "idle") return;
    void outbox
      .journal()
      .then(() => {
        if (role === "follower") channel?.postMessage({ t: "outbox" } satisfies TabMessage);
        else void deliver();
      })
      .catch(report);
  }

  /** Leader: sends what the server hasn't seen on this connection (realtime) or pushes via pull. */
  async function deliver() {
    if (signal.aborted || role !== "leader") return;
    if (!realtime) return schedulePush();
    return live.deliver();
  }

  function onServerPacket(received: SyncPacket) {
    ensureOpen();
    const packet = withKnownActions(received);
    view.receive(packet);
    channel?.postMessage({ t: "packet", packet } satisfies TabMessage);
    outbox.settle(packet, report);
  }

  /** The replica wants changes of more addresses, or replays of what they received behind the stream. */
  function onInterest(delta: InterestDelta) {
    const asked = delta.replays.map((replay) => ({ ...replay, id: `${tabId}:${replay.id}` }));
    if (role === "follower" && channel) {
      if (asked.length) channel.postMessage({ t: "interest", add: [], replays: asked } satisfies TabMessage);
      return;
    }
    addInterest(scoped ? delta.add : [], asked);
  }

  /** Leader: tells the stream about new interest (the next pull or the open socket; a new socket sends it all again). */
  function addInterest(add: readonly string[], asked: readonly Replay[]) {
    for (const replay of asked) replays.set(replay.id, replay);
    if (realtime) live.interest(add, asked);
    else if (asked.length) void sync().catch(report);
  }

  /** A replay's answer: this tab's applies here, another tab's goes to it. */
  function onReplay(received: ReplayResult) {
    ensureOpen();
    if (!replays.delete(received.id) && role === "leader") return;
    const result = received.actions ? withKnownActions(received) : received;
    const prefix = `${tabId}:`;
    if (result.id.startsWith(prefix)) view.applyReplay({ ...result, id: result.id.slice(prefix.length) });
    else if (role === "leader") channel?.postMessage({ t: "replay", result } satisfies TabMessage);
  }

  /**
   * Actions of a type this client doesn't know (a newer server) are dropped, and everything held is revalidated, so
   * the client never keeps rows those actions changed.
   */
  function withKnownActions<T extends { readonly actions: readonly { readonly type: string }[] | null }>(answer: T): T {
    const known = answer.actions?.filter(isKnownAction);
    if (!known || known.length === answer.actions!.length) return answer;
    void recover("revalidate").catch(report);
    return { ...answer, actions: known };
  }

  /** A full bootstrap, or a refetch of `models`. A lazy client gets only the session's meta (tokens, plan, sync id, viewer). */
  async function bootstrap(models?: readonly string[]) {
    ensureOpen();
    setStatus("bootstrapping");
    let syncId: string | null = null;
    let ended = false;
    for await (const message of await http.bootstrap({ models, load, signal })) {
      ensureOpen();
      if (message.type === "meta") {
        await session.verify(message, false);
        if (models) continue;
        syncId = message.syncId;
        view.setAccess({ tokens: message.tokens ?? [], planHash: message.planHash, plan: message.plan });
      } else if (message.type === "rows") view.ingest(message.model, message.rows);
      else if (message.type === "covered") view.markLoaded(message.covered);
      else if (message.type === "end") {
        ended = true;
        if (!models) view.receive({ syncId, actions: [] });
      }
    }
    // A stream cut short (a dropped connection, a proxy timeout) has no `end`: what arrived isn't all there is.
    if (!ended) throw new SyncRequestError(0, "bootstrap ended before the server finished sending");
  }

  /**
   * A pruned log calls for revalidating held rows; a reset replaces server state, keeping unsent changes.
   * Join an existing recovery of the same kind. Followers take the leader's result.
   */
  function recover(reason: "reset" | "revalidate"): Promise<void> {
    const active = recovering[reason];
    if (active) return active;
    const work = reason === "reset" ? view.replaceServerState(() => bootstrap(), (meta) => !view.replica.isLazy(meta)) : view.revalidateAll();
    recovering[reason] = work
      .then(() => announce(null))
      .finally(() => {
        delete recovering[reason];
      });
    return recovering[reason];
  }

  /** A first load, a load after the viewer changed, or a refetch of stale models. */
  async function freshLoad(models?: readonly string[]) {
    const stale = staleModels;
    await bootstrap(models);
    if (stale.length) {
      staleModels = staleModels.filter((model) => !stale.includes(model));
      await storage?.refetched(stale);
    }
    announce(null);
  }

  /** Leader: posts its server state (eager models) to followers, which replace theirs with it. */
  function announce(tab: string | null) {
    if (!channel || role !== "leader") return;
    const rows: Record<string, WireRow[]> = {};
    for (const r of view.snapshot()) {
      const meta = view.schema.meta[r.model];
      if (!meta || view.replica.isLazy(meta) || r.row === null) continue;
      (rows[r.model] ??= []).push(persistedWireRow(r));
    }
    const { replica } = view;
    const state: TabSnapshot = { rows, tokens: [...replica.tokens], planHash: replica.planHash, plan: replica.plan, syncId: replica.syncId, session: view.session };
    channel.postMessage({ t: "snapshot", tab, state } satisfies TabMessage);
  }

  /** Follower: replaces its server state with the leader's; lazy models reload what this tab had loaded. */
  function adopt(state: TabSnapshot) {
    if (state.session !== undefined) view.setSession(state.session);
    void view
      .replaceServerState(
        async () => {
          if (state.planHash !== null) view.setAccess({ tokens: state.tokens, planHash: state.planHash, plan: state.plan ?? undefined });
          for (const [model, rows] of Object.entries(state.rows)) view.ingest(model, rows);
          view.receive({ syncId: state.syncId, actions: [] });
        },
        (meta) => !view.replica.isLazy(meta),
      )
      .catch(report);
  }

  function schedulePush() {
    if (options.pushOnWrite === false || pushScheduled) return;
    pushScheduled = true;
    queueMicrotask(() => {
      pushScheduled = false;
      void sync().catch(report);
    });
  }

  /** A pull's interest: the whole set the first time, then its hash with what changed since the last answered pull. */
  function pullInterest(): { fields: Pick<PullRequest, "interest" | "interestHash" | "interestChange">; sent: typeof sentInterest } {
    const list = scoped ? view.replica.interest() : undefined;
    if (!list) return { fields: {}, sent: null };
    const addresses = new Set(list);
    const sent = { hash: interestHash(addresses), addresses };
    const last = sentInterest;
    if (!last) return { fields: { interest: list, interestHash: sent.hash }, sent };
    if (last.hash === sent.hash) return { fields: { interestHash: sent.hash }, sent };
    const add = list.filter((address) => !last.addresses.has(address));
    const remove = [...last.addresses].filter((address) => !addresses.has(address));
    if (add.length + remove.length >= addresses.size) return { fields: { interest: list, interestHash: sent.hash }, sent };
    return { fields: { interestHash: sent.hash, interestChange: { baseHash: last.hash, add, remove } }, sent };
  }

  async function pullOnce() {
    if (view.replica.syncId === null) return freshLoad();
    if (staleModels.length) await freshLoad(staleModels);
    const { transactions, firstSent } = await outbox.outgoing();
    const interest = pullInterest();
    let ended = false;
    try {
      for await (const message of await http.pull({
        ...(load === "schema" ? {} : { load }),
        sinceSyncId: view.replica.syncId,
        knownTokens: [...view.replica.tokens],
        ...interest.fields,
        ...(replays.size ? { replays: [...replays.values()] } : {}),
        clientIds: otherClients(transactions, view.clientId),
        pending: transactions.map((tx) => tx.clientTransactionId),
        transactions,
      }, signal)) {
        ensureOpen();
        if (message.type === "interestUnknown") {
          sentInterest = null;
          return pullOnce();
        }
        sentInterest = interest.sent;
        if (message.type === "meta") await session.verify(message, true);
        else if (message.type === "actions") onServerPacket({ syncId: null, actions: message.actions });
        else if (message.type === "replay") onReplay(message);
        else if (message.type === "end") {
          ended = true;
          onServerPacket({ syncId: message.syncId ?? null, actions: [], confirmed: message.confirmed ?? [], rejected: message.rejected ?? [] });
        } else if (message.type === "revalidate" || message.type === "reset") {
          await outbox.unsend(firstSent);
          await recover(message.type);
          // The outbox stays: send it now, so its confirmations come from the new position.
          return pullOnce();
        }
      }
      if (!ended) throw new SyncRequestError(0, "pull ended before the server finished sending");
    } catch (error) {
      if (!(error instanceof ViewerChanged)) throw error;
      await freshLoad();
    }
  }

  /**
   * Resolves after a pull that started after the call: with a pull in flight, the next one (shared by every
   * caller until it starts). A live socket answers with a barrier instead of a pull.
   */
  function sync(): Promise<void> {
    start();
    if (signal.aborted) return Promise.resolve();
    if (role === "follower" && channel) {
      const id = randomId();
      const done = new Promise<void>((resolve) => followerSyncs.set(id, resolve));
      channel.postMessage({ t: "sync", id } satisfies TabMessage);
      return done;
    }
    if (queuedPull) return queuedPull;
    if (!pulling) return runPull();
    queuedPull = pulling
      .catch(() => {})
      .then(() => {
        queuedPull = null;
        return runPull();
      });
    return queuedPull;
  }

  function runPull(): Promise<void> {
    if (signal.aborted) return Promise.resolve();
    // Only callers already waiting when this pull starts can be satisfied by its answer.
    const waiting = [...syncWaiters];
    pulling = (async () => {
      if (await live.barrier()) return;
      try {
        await pullOnce();
        stopped = false;
        clearRetry();
        retryAttempt = 0;
        if (!realtime || status !== "online") setStatus("online");
        ready.resolve();
      } catch (error) {
        // Closed meanwhile (`$close()`, `$clear()`): the pull was cancelled, which callers of `sync()` don't wait for.
        if (signal.aborted) return;
        failed(error);
        throw error;
      }
    })()
      .then(() => {
        for (const resolve of waiting) if (syncWaiters.delete(resolve)) resolve();
      })
      .finally(() => {
        pulling = null;
      });
    return pulling;
  }

  function backoff(attempt: number): number {
    const min = options.reconnect?.minDelayMs ?? 250;
    const max = options.reconnect?.maxDelayMs ?? 10_000;
    return Math.min(max, min * 2 ** attempt) * (0.5 + Math.random() / 2);
  }

  /** A request failed: an outdated client or a refused session stops; anything else retries with backoff. */
  function failed(error: unknown) {
    if (signal.aborted) return;
    if (error instanceof SchemaOutdatedError) {
      setStatus("outdated");
      return stop(error);
    }
    if (!live.socket) setStatus("offline");
    if ((error instanceof SyncRequestError && error.unauthorized) || error instanceof ConfigurationError) return stop(error);
    scheduleRetry();
  }

  /** Syncing stopped until something new starts it (a focus, `$reconnectNow`): nothing waits for a sync meanwhile. */
  function stop(error: Error) {
    stopped = true;
    ready.reject(error);
    finishWaiters();
  }

  function finishWaiters() {
    for (const resolve of syncWaiters) resolve();
    syncWaiters.clear();
  }

  function clearRetry() {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
  }

  function scheduleRetry() {
    if (signal.aborted || offline || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void resume().catch(report);
    }, backoff(retryAttempt++));
  }

  function resume(): Promise<void> {
    return realtime ? connect() : sync();
  }

  /** Realtime: a first visit needs the viewer's rows before the socket can resume from a sync id. */
  function connect(): Promise<void> {
    if (connecting) return connecting;
    const canConnect = () => !live.socket && !signal.aborted && !offline && role === "leader";
    if (!canConnect()) return Promise.resolve();
    connecting = (async () => {
      try {
        if (recovering.reset) await recovering.reset;
        if (recovering.revalidate) await recovering.revalidate;
        if (view.replica.syncId === null) await freshLoad();
        else if (staleModels.length) await freshLoad(staleModels);
        if (!canConnect()) return;
        setStatus("connecting");
        if (schemaRegistration) await schemaRegistration;
        const url = await http.liveUrl();
        if (canConnect()) live.open(url);
      } catch (error) {
        failed(error);
        throw error;
      }
    })().finally(() => {
      connecting = null;
    });
    return connecting;
  }

  function installTriggers() {
    const target = options.focusTarget ?? (typeof window !== "undefined" ? (window as unknown as EventTarget) : undefined);
    if ((options.syncOnFocus ?? !realtime) && target) {
      const onFocus = () => void sync().catch(report);
      const onVisible = () => {
        if (typeof document === "undefined" || document.visibilityState === "visible") onFocus();
      };
      for (const event of ["focus", "online"]) target.addEventListener(event, onFocus);
      target.addEventListener("visibilitychange", onVisible);
      cleanups.push(() => {
        for (const event of ["focus", "online"]) target.removeEventListener(event, onFocus);
        target.removeEventListener("visibilitychange", onVisible);
      });
    }
    const interval = options.syncIntervalMs ?? (realtime ? false : 30_000);
    if (interval) {
      // Only while the tab is visible: hidden tabs catch up on focus.
      const timer = setInterval(() => {
        if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
        void sync().catch(report);
      }, interval);
      cleanups.push(() => clearInterval(timer));
    }
  }

  function disconnected(code: number | undefined, lastError: ErrorMessage | null) {
    if (signal.aborted || stopped || status === "outdated") return;
    // 4205 (after `revalidate` or `reset`) and 4300 (session changed) reconnect like any other close.
    if (code === CLOSE_CODES.protocolMismatch || code === CLOSE_CODES.notAllowed) {
      const error = code === CLOSE_CODES.protocolMismatch ? protocolMismatch() : new NotAllowedError(lastError?.permission ?? "load", lastError?.message ?? "not allowed");
      failed(error);
      return report(error);
    }
    if (code === CLOSE_CODES.schemaUnknown) {
      // The next socket opens once the server has this client's manifest.
      schemaRegistration = http
        .registerSchema()
        .catch(report)
        .finally(() => {
          schemaRegistration = null;
        });
    }
    if (code === CLOSE_CODES.unauthorized) {
      // The server ended the session: the reconnect asks for a new token.
      http.forgetLiveToken();
      report(new Error(`Unauthorized: ${lastError?.message ?? "the session ended"}`));
    }
    setStatus("offline");
    if (offline) return;
    reconnectTimer = setTimeout(() => void connect().catch(report), backoff(reconnectAttempt++));
  }

  /** True when this tab restored a usable snapshot from storage. */
  async function loadData(): Promise<boolean> {
    setStatus("loading");
    const state = (await storage?.load()) ?? null;
    ensureOpen();
    if (state && state.syncId !== null) {
      session.restore(state.session);
      view.restore(state);
      outbox.remember(state.outbox);
      if (load === "lazy") await storage!.refetched(state.staleModels);
      else staleModels = state.staleModels;
      ready.resolve();
      return true;
    }
    if (state) {
      view.restore({ rows: {}, tokens: [], plan: null, syncId: null, outbox: state.outbox });
      outbox.remember(state.outbox);
    }
    // A tab that ends up a follower has no network of its own: it bootstraps here. A leader retries on failure.
    if (multiTab) await followerBootstrap(0);
    return false;
  }

  /**
   * A tab without stored data downloads its own, and is ready once that's complete: it never waits for another tab,
   * which may be in the background, where browsers throttle timers to about one a minute. A failed download retries
   * with backoff while this tab is a follower; a tab that becomes the leader loads through its own sync instead.
   */
  async function followerBootstrap(attempt: number): Promise<void> {
    if (signal.aborted || role !== "follower" || view.replica.syncId !== null) return;
    const before = status;
    try {
      await bootstrap();
      // The leader's status messages say how the shared connection is; this tab's own download is done.
      if (status === "bootstrapping") setStatus(before);
      if (view.replica.syncId !== null) ready.resolve();
    } catch (error) {
      if (error instanceof SchemaOutdatedError) throw error;
      report(error);
      if (signal.aborted || role !== "follower") return;
      followerRetryTimer = setTimeout(() => {
        followerRetryTimer = null;
        void followerBootstrap(attempt + 1).catch((failure: Error) => {
          report(failure);
          ready.reject(failure);
        });
      }, backoff(attempt));
    }
  }

  async function startNetwork() {
    phase = "network";
    installTriggers();
    if (realtime) await connect().catch(report);
    else if (options.syncOnLoad !== false || view.replica.syncId === null) await sync().catch(report);
    else ready.resolve();
  }

  async function becomeLeader(restored: boolean) {
    role = "leader";
    if (followerRetryTimer) clearTimeout(followerRetryTimer);
    followerRetryTimer = null;
    // Storage failing (deleted under this tab, full, hung) mustn't keep the tab off the network: it syncs without it.
    await persistAsLeader(restored).catch(report);
    if (signal.aborted) return;
    await startNetwork();
    channel?.postMessage({ t: "leader" } satisfies TabMessage);
    // What this tab asked as a follower: no other leader will answer it now.
    if (followerSyncs.size) {
      const asked = [...followerSyncs.values()];
      followerSyncs.clear();
      void sync()
        .catch(report)
        .finally(() => {
          for (const resolve of asked) resolve();
        });
    }
  }

  async function persistAsLeader(restored: boolean) {
    if (!storage) return;
    if (!restored || multiTab) await storage.writeAll(view.snapshot(), { syncId: view.replica.syncId, tokens: [...view.replica.tokens], plan: view.replica.plan });
    const saving = session.persist(view.session);
    if (saving) await saving;
    ensureOpen();
    cleanups.push(view.onPersist((delta) => void storage.write(delta).catch(report)));
  }

  cleanups.push(view.onOutboxChange(() => void outbox.journal().catch(report)));

  async function startTabs() {
    if (!multiTab?.locks || !multiTab.BroadcastChannel) {
      // No Web Locks or BroadcastChannel (old browsers, tests): run as a single tab.
      role = "leader";
      const restored = await loadData();
      return becomeLeader(restored);
    }
    const { BroadcastChannel: BC, locks, name: tabName } = multiTab;
    channel = new BC(tabName);
    let buffered: SyncPacket[] | null = [];
    channel.onmessage = (event: MessageEvent<TabMessage>) => {
      const message = event.data;
      if (message.t === "packet" && role === "follower") {
        if (buffered) buffered.push(message.packet);
        else view.receive(message.packet);
      } else if (message.t === "reset" && role === "follower") {
        // The leader loads the new viewer's data and announces it.
        view.clear();
        outbox.clear();
      } else if (message.t === "snapshot" && role === "follower") {
        if (!buffered && (message.tab === null || message.tab === tabId)) adopt(message.state);
      } else if (message.t === "resync" && role === "leader") announce(message.tab);
      else if (message.t === "clear") host.clearedElsewhere();
      else if (message.t === "outbox" && role === "leader") void deliver().catch(report);
      else if (message.t === "interest" && role === "leader") addInterest([], message.replays);
      else if (message.t === "replay" && role === "follower") onReplay(message.result);
      else if (message.t === "sync" && role === "leader") {
        void sync()
          .catch(report)
          .finally(() => channel?.postMessage({ t: "synced", id: message.id } satisfies TabMessage));
      } else if (message.t === "synced" && role === "follower") {
        followerSyncs.get(message.id)?.();
        followerSyncs.delete(message.id);
      } else if (message.t === "leader" && role === "follower") {
        for (const id of followerSyncs.keys()) channel?.postMessage({ t: "sync", id } satisfies TabMessage);
      } else if (message.t === "status" && role === "follower") {
        setStatus(message.status);
        if (message.status === "online") ready.resolve();
      }
    };
    const restored = await loadData();
    const packets = buffered;
    buffered = null;
    for (const packet of packets) view.receive(packet);
    // Storage can lag the leader: a packet it posted before this tab listened may not be written yet.
    channel?.postMessage({ t: "resync", tab: tabId } satisfies TabMessage);
    void locks.request(tabName, async () => {
      if (signal.aborted) return;
      await becomeLeader(restored);
      await storageClosed.promise;
    });
  }

  function start() {
    if (phase !== "idle") return;
    phase = "started";
    // Nothing is read or written before a sign-out in progress has cleared storage.
    host.cleared
      .then(() => {
        if (signal.aborted) return;
        // Transactions made before the start are sent once the client is running.
        if (view.unconfirmed().length) onLocalTxs();
        return startTabs();
      })
      .catch((error: Error) => {
        if (signal.aborted) return;
        report(error);
        ready.reject(error);
      });
  }

  return {
    start,
    ready() {
      start();
      return ready.promise;
    },
    get role() {
      return role;
    },
    sync,
    afterSync() {
      if (signal.aborted || stopped) return Promise.resolve();
      return new Promise<void>((resolve) => syncWaiters.add(resolve));
    },
    onLocalTxs,
    interest: onInterest,
    reconnectNow() {
      start();
      offline = false;
      retryAttempt = 0;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearRetry();
      if (live.socket) live.socket.close();
      else if (phase === "network") void resume().catch(report);
    },
    goOffline() {
      offline = true;
      clearRetry();
      if (status === "connecting") setStatus("offline");
      live.socket?.close();
    },
    async close({ discard = false } = {}) {
      requests.abort();
      // Nothing more loads here: `$ready()` waits for the driver that replaces this one, if any.
      ready.resolve();
      for (const cleanup of cleanups.splice(0)) cleanup();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearRetry();
      if (followerRetryTimer) clearTimeout(followerRetryTimer);
      live.socket?.close();
      setStatus("closed");
      channel?.close();
      channel = null;
      for (const resolve of followerSyncs.values()) resolve();
      followerSyncs.clear();
      live.cancelBarriers();
      finishWaiters();
      if (phase !== "idle" && !discard) await outbox.journal().catch(() => {});
      await storage?.close().catch(() => {});
      storageClosed.resolve();
    },
  };
}

/* ------------------------------------------------------------------------------------------------
 * createDatabaseClient
 * ---------------------------------------------------------------------------------------------- */

/** Starts the client on first use in a browser; on the server (SSR) it stays inert. */
const autoStart = typeof window !== "undefined" && typeof document !== "undefined";

/**
 * The local database: your models as live, typed collections (`db.todo`), optimistic writes, undo, and
 * sync with the server. Creating it does no IO: it starts on first use in the browser, or on `$ready()`.
 *
 * ```ts
 * export const db = createDatabaseClient({ schema, storage: indexedDb() });
 * const todos = db.todo.where({ projectId }).all;
 * ```
 *
 * With `readOnly: true` the client has no write methods in its types, and writes throw.
 */
export function createDatabaseClient<S extends AnySchema, const M extends ModelsOption<S> = {}>(
  options: DatabaseClientOptions<S, M> & { readonly readOnly: true } & RegisterCheck<S, M>,
): ReadOnlyClientDb<S, M>;
export function createDatabaseClient<S extends AnySchema, const M extends ModelsOption<S> = {}>(
  options: DatabaseClientOptions<S, M> & { readonly readOnly?: false } & RegisterCheck<S, M>,
): ClientDb<S, M>;
export function createDatabaseClient<S extends AnySchema, const M extends ModelsOption<S> = {}>(options: DatabaseClientOptions<S, M> & RegisterCheck<S, M>): ClientDb<S, M> | ReadOnlyClientDb<S, M> {
  const networked = options.network !== false && !options.transport;
  if (networked && options.multiTab && !options.storage) throw new Error("multiTab needs storage: tabs share the outbox through it");
  const http = networked ? new HttpTransport(options, options.schema) : null;
  let driver: Driver | null = null;
  let status: SyncStatus = "idle";
  let statusAtom: ReactiveAtom | null = null;
  let version: SchemaCompatibility = "current";
  let versionAtom: ReactiveAtom | null = null;
  if (http) {
    http.versionChanged = (next, serverSchema) => {
      if (next === version) return;
      const first = next === "reloadRequired" && version !== "reloadRequired";
      version = next;
      versionAtom?.changed();
      if (!first) return;
      view.refuseWrites(new SchemaOutdatedError(serverSchema, options.schema.id));
      const reload = () => (globalThis as { location?: { reload(): void } }).location?.reload();
      if (options.onReloadRequired) return options.onReloadRequired({ reload });
      const confirm = (globalThis as { confirm?: (message: string) => boolean }).confirm;
      if (typeof confirm === "function" && (globalThis as { location?: unknown }).location) {
        setTimeout(() => {
          if (confirm("This app was updated. Reload now to keep working?")) reload();
        }, 0);
      }
    };
  }
  let storage: ClientStorage | null = null;
  let cleared: Promise<void> = Promise.resolve();

  const custom = options.transport;
  const view: ClientView = new ClientView(options.schema, {
    ...options,
    transport: custom
      ? {
          // A custom transport sends at once: what it sends carries its base (`WireTransaction.baseSyncId`).
          send: (batch) => {
            view.stampOutbox();
            const outbox = new Map(view.unconfirmed().map((tx) => [tx.clientTransactionId, tx]));
            custom.send(batch.map((tx) => outbox.get(tx.clientTransactionId) ?? tx));
          },
        }
      : networked
        ? { send: () => driver?.onLocalTxs() }
        : undefined,
    loader: options.loader ?? (http ? (loads: readonly LoadKey[]) => http.partial(loads) : undefined),
    query: options.query ?? (http ? (request: QueryRequest) => http.query(request) : undefined),
    forceSync: options.forceSync ?? (http ? (request: ForceSyncRequest) => http.forceSync(request) : undefined),
    revalidate: options.revalidate ?? (http ? (request: RevalidateRequest) => http.revalidate(request) : undefined),
    interest: options.interest ?? (http ? (delta: InterestDelta) => current()?.interest(delta) : undefined),
    reach: options.reach ?? (http ? () => void current()?.sync().catch((error: unknown) => host?.report(error)) : undefined),
    sync: async () => {
      await current()
        ?.sync()
        .catch((error: unknown) => host?.report(error));
    },
  } as ClientOptions<AnySchema, ModelsOption<AnySchema>>);
  if (http) {
    http.clientId = () => view.clientId;
    http.planHash = () => view.replica.plan?.hash ?? null;
  }

  const host: DriverHost | null = http
    ? {
        view,
        http,
        get storage() {
          storage ??= options.storage ? options.storage(options.schema, { load: options.load ?? "schema", report: (error) => host?.report(error) }) : null;
          return storage;
        },
        options: options as unknown as DatabaseClientOptions<AnySchema, {}>,
        setStatus(next) {
          status = next;
          statusAtom?.changed();
        },
        report(error) {
          if (error instanceof SchemaOutdatedError) host!.setStatus("outdated");
          options.onError?.(error instanceof Error ? error : new Error(String(error)));
        },
        clearedElsewhere() {
          const previous = driver;
          driver = null;
          const tabs = tabsOf(host!.options, storage);
          // Queued behind the clearing tab's wipe: the next driver loads what is left after it.
          if (tabs?.locks) cleared = Promise.resolve(tabs.locks.request(tabs.name, async () => {})).then(() => {});
          void previous?.close({ discard: true });
          view.clear();
          host!.setStatus("idle");
        },
        get cleared() {
          return cleared;
        },
      }
    : null;

  const current = (): Driver | null => {
    if (!host) return null;
    driver ??= createDriver(host);
    return driver;
  };
  const use = () => {
    if (autoStart) current()?.start();
  };

  const session: ClientSession = {
    get readOnly() {
      return options.readOnly === true || view.session?.readOnly === true;
    },
    claim<Kind extends ClaimKind>(claim: Claim<string, Kind>): ClaimValue<Kind> {
      if (!isClaim(claim)) throw new Error("db.$session.claim takes a claim from declareClaim(name)");
      const held = view.session?.claims[claim.name];
      if (claim.kind === "boolean") return (held === true) as ClaimValue<Kind>;
      return (typeof held === "string" ? held : null) as ClaimValue<Kind>;
    },
  };

  const api: Record<string, unknown> = {
    $schema: options.schema,
    $reactivity: view.reactivity,
    $view: view,
    $transaction: (fn: () => void) => view.tx(fn).handle,
    $computed: <T>(fn: () => T, equals?: (a: T, b: T) => boolean) => view.reactivity.computed(fn, equals),
    $effect: (fn: () => void) => view.reactivity.effect(fn),
    $undo: () => view.undo(),
    $onTransactionError: (listener: (rejection: TransactionRejection) => void) => view.onTransactionError(listener),
    $redo: () => view.redo(),
    $undoGroup: <T>(fn: () => T) => view.undoGroup(fn),
    $receive: (packet: SyncPacket) => view.receive(packet),
    $ingest: (model: string, rows: readonly WireRow[]) => view.ingest(model, rows),
    $markCovered: (model: string, field: string | null, key: unknown) => view.markCovered(model, field, key),
    $flush: () => view.flush(),
    $ready: async () => {
      for (let running = current(); running; ) {
        await running.ready();
        // A sign-out (`$clear()` here or in another tab) replaced the driver meanwhile: wait for the next one.
        const next = current();
        if (next === running) return;
        running = next;
      }
    },
    $sync: async () => {
      await current()?.sync();
      await view.settled();
    },
    $action: async <T>(fn: () => T | Promise<T>, actionOptions: ActionOptions<S, M> = {}): Promise<T> => {
      const { optimistic } = actionOptions;
      const preview = optimistic
        ? view.preview(() => {
            optimistic(api as unknown as ClientDb<S, M>);
          })
        : null;
      let result: T;
      try {
        result = await fn();
      } catch (error) {
        if (preview) view.discardPreview(preview);
        throw error;
      }
      const running = current();
      const synced = running
        ? await running.sync().then(
            () => true,
            (error: unknown) => {
              host?.report(error);
              return false;
            },
          )
        : true;
      if (preview && synced) view.discardPreview(preview);
      else if (preview) {
        void running!.afterSync().then(() => {
          view.discardPreview(preview);
        });
      }
      return result;
    },
    $reconnectNow: () => current()?.reconnectNow(),
    $goOffline: () => current()?.goOffline(),
    $close: async () => {
      await driver?.close();
      if (!driver) await storage?.close();
    },
    $clear: async () => {
      const previous = driver;
      driver = null;
      const store = storage ?? (options.storage ? options.storage(options.schema, { load: options.load ?? "schema", report: (error) => host?.report(error) }) : null);
      storage = null;
      const tabs = host ? tabsOf(host.options, store) : null;
      // A read while this runs starts a new driver (on next use): it loads only after the wipe.
      const wiped = new Deferred();
      cleared = wiped.promise;
      try {
        // Closing stops the driver at once: nothing it still receives reaches the view, cleared right after.
        const closing = previous?.close({ discard: true });
        view.clear();
        host?.setStatus("idle");
        await closing;
        const wipe = async () => {
          await store?.clear();
          await store?.close();
        };
        if (tabs?.BroadcastChannel && tabs.locks) {
          // Queued before the other tabs hear `clear`: they release the lock once they stop writing, and restart after the wipe.
          const done = tabs.locks.request(tabs.name, wipe);
          const channel = new tabs.BroadcastChannel(tabs.name);
          channel.postMessage({ t: "clear" } satisfies TabMessage);
          channel.close();
          await done;
        } else await wipe();
      } finally {
        wiped.resolve();
      }
      if (!driver) host?.setStatus("idle");
    },
  };
  const getters: Record<string, () => unknown> = {
    $clientId: () => view.clientId,
    $tokens: () => view.replica.tokens,
    $canUndo: () => view.canUndo,
    $canRedo: () => view.canRedo,
    $pendingCount: () => view.replica.pendingCount,
    $lastSyncId: () => view.replica.syncId,
    $session: () => session,
    $viewerId: () => view.session?.viewer?.id ?? null,
    $viewer: () => {
      const viewer = view.viewer;
      return viewer ? (view.getEntity(viewer.model, viewer.id) ?? null) : null;
    },
    $version: () => {
      (versionAtom ??= view.reactivity.atom("sync.version")).report();
      return version;
    },
    $status: () => {
      (statusAtom ??= view.reactivity.atom("sync.status")).report();
      return status;
    },
    $role: () => current()?.role ?? "leader",
  };
  for (const [key, get] of Object.entries(getters)) Object.defineProperty(api, key, { get, enumerable: true });

  for (const [name, meta] of Object.entries(options.schema.meta)) {
    if (meta.serverOnly) continue;
    const accessor = {
      get: (id: string) => (use(), view.getEntity(name, id)),
      create: (data: Record<string, unknown>) => view.create(name, data),
      query: (queryOptions: QueryOptions<object>) => (use(), view.serverQuery(name, queryOptions)),
      forceSync: (ids: readonly string[]) => view.forceSync(name, ids),
    } as Record<string, unknown>;
    // Collection members resolve to the (interned) live query of the whole model.
    for (const key of ["all", "first", "last", "count", "isEmpty", "status", "isLoading"]) {
      Object.defineProperty(accessor, key, { get: () => (use(), (view.allQuery(name) as unknown as Record<string, unknown>)[key]) });
    }
    for (const key of ["where", "orderBy", "limit", "includeArchived", "preload"]) {
      accessor[key] = (...args: unknown[]) => (use(), (view.allQuery(name) as unknown as Record<string, (...a: unknown[]) => unknown>)[key]!(...args));
    }
    accessor[Symbol.iterator as unknown as string] = () => (use(), view.allQuery(name)[Symbol.iterator]());
    Object.defineProperty(accessor, "archived", { get: () => (use(), view.allQuery(name, "only")) });
    api[name] = accessor;
  }
  return api as unknown as ClientDb<S, M>;
}

/** In-process `TabLocks` for tests and environments without Web Locks. */
export function createMemoryLocks(): TabLocks {
  const queues = new Map<string, Promise<unknown>>();
  return {
    request(name, callback) {
      const previous = queues.get(name) ?? Promise.resolve();
      const next = previous.then(() => callback()).catch(() => {});
      queues.set(name, next);
      return next;
    },
  };
}
