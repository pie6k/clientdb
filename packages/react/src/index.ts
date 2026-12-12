import * as React from "react";
import { createContext, createElement, Fragment, memo, useContext, useEffect, useReducer, useRef, useState, type FunctionComponent, type NamedExoticComponent, type ReactNode } from "react";
import { onUntrackedRead, signals, type Reactivity, type TransactionRejection } from "@clientdb/client";

/** The parts of a database client the React bindings use. */
interface DatabaseLike {
  readonly $reactivity: Reactivity;
  $ready(): Promise<void>;
}

const DatabaseContext = createContext<DatabaseLike | null>(null);
const ReactivityContext = createContext<Reactivity>(signals);

export interface DatabaseProviderProps<D extends DatabaseLike> {
  readonly db: D;
  /** Render `fallback` until the eager models are usable. Without it, children render at once. */
  readonly ready?: boolean;
  readonly fallback?: ReactNode;
  readonly children?: ReactNode;
}

/**
 * Makes `db` available to `useDatabase()`, `useLive()` and `live()` (with its reactivity, signals or MobX),
 * starts it, and optionally waits until it is ready.
 *
 * ```tsx
 * <DatabaseProvider db={db} ready fallback={<Spinner />}>{children}</DatabaseProvider>
 * ```
 */
export function DatabaseProvider<D extends DatabaseLike>({ db, ready, fallback = null, children }: DatabaseProviderProps<D>) {
  const [state, setState] = useState<{ db: D; done: boolean; error: unknown }>({ db, done: false, error: null });
  const current = state.db === db ? state : { db, done: false, error: null };
  useEffect(() => {
    let active = true;
    db.$ready().then(
      () => active && setState({ db, done: true, error: null }),
      (error: unknown) => active && setState({ db, done: false, error }),
    );
    return () => {
      active = false;
    };
  }, [db]);
  if (ready && current.error) throw current.error;
  const content = ready && !current.done ? fallback : children;
  return createElement(DatabaseContext.Provider, { value: db }, createElement(ReactivityContext.Provider, { value: db.$reactivity }, createElement(Fragment, null, content)));
}

interface RejectionSource {
  $onTransactionError(listener: (rejection: TransactionRejection) => void): () => void;
}

/**
 * Calls `listener` for every transaction the server rejects (their optimistic changes are already undone),
 * for example to show a toast. Uses the client of the nearest `DatabaseProvider`, or `db`.
 */
export function useTransactionErrors(listener: (rejection: TransactionRejection) => void, db?: RejectionSource): void {
  const provided = useContext(DatabaseContext) as unknown as RejectionSource | null;
  const target = db ?? provided;
  if (!target) throw new Error("useTransactionErrors() needs a <DatabaseProvider db={db}> above this component, or the db as its second argument");
  const latest = useRef(listener);
  latest.current = listener;
  useEffect(() => target.$onTransactionError((rejection) => latest.current(rejection)), [target]);
}

/** The database client from the nearest `DatabaseProvider`. */
export function useDatabase<D extends DatabaseLike>(): D {
  const db = useContext(DatabaseContext);
  if (!db) throw new Error("useDatabase() needs a <DatabaseProvider db={db}> above this component");
  return db as D;
}

/**
 * Subscribes a component to whatever `fn` reads (entities, relations, collections) and re-renders only when
 * the result changes. `fn` runs on every render, so it always sees the current props: no dependency array.
 * Entities in the result are live objects, but reading their fields later in render is not tracked: read
 * what you render inside `fn`, or render the entity in a `live()` component. With MobX use `observer()`.
 *
 * ```tsx
 * const todos = useLive(() => db.todo.where({ projectId }).all);
 * ```
 *
 * The second argument is ignored (dependencies are no longer needed) and will be removed.
 */
export function useLive<T>(fn: () => T, _deps?: readonly unknown[]): T {
  return useTracked(fn, "selector");
}

const useCommitEffect = typeof window === "undefined" ? useEffect : React.useLayoutEffect;

function useTracked<T>(read: () => T, mode: "selector" | "component"): T {
  const reactivity = useContext(ReactivityContext);
  if (mode === "selector" && reactivity.name === "mobx") {
    throw new Error("useLive is not used with MobX reactivity: wrap the component in observer() and read data directly");
  }
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  // Only selectors can be re-evaluated for equality outside render. Components can call hooks.
  const computed = mode === "selector" ? reactivity.computed(read) : null;
  let committed = false;
  let stale = false;
  const reaction = reactivity.reaction(() => {
    if (committed) rerender();
    else stale = true;
  });
  function dispose() {
    stale = true;
    reaction.dispose();
    computed?.dispose();
  }

  // Each render owns its reads. React cleans up the visible subscription only on commit,
  // after the replacement has subscribed, so shared queries stay observed.
  useCommitEffect(() => {
    if (stale) {
      // A pre-commit change, a delayed commit after disposal, or a StrictMode remount.
      rerender();
      return;
    }
    committed = true;
    return dispose;
  });
  try {
    const value = reaction.track(computed ? () => computed.get() : read);
    // Abandoned renders never run effects. Expire speculative reads if React yields.
    queueMicrotask(() => {
      if (!committed) dispose();
    });
    return value;
  } catch (error) {
    dispose();
    throw error;
  }
}

/**
 * Wraps a function component so every entity field, relation and collection it reads while rendering
 * is tracked, and it re-renders when any of them changes (like MobX `observer`). Props are compared
 * shallowly, as with `memo`.
 *
 * ```tsx
 * const UploadRow = live(({ upload }: { upload: Upload }) => <li>{upload.status} · {upload.files.count} files</li>);
 * ```
 */
export function live<P extends object>(component: (props: P) => ReactNode): NamedExoticComponent<P> {
  function Live(props: P): ReactNode {
    return useTracked(() => component(props), "component");
  }
  const name = (component as FunctionComponent).displayName || component.name || "Component";
  Live.displayName = `live(${name})`;
  return memo(Live);
}

/* ------------------------------------------------------------------------------------------------
 * Development warning: entity reads during render that nothing tracks
 * ---------------------------------------------------------------------------------------------- */

type Dispatcher = { useState?: unknown; useCallback?: unknown } | null;
type ReactInternals = { H?: Dispatcher; ReactCurrentDispatcher?: { current: Dispatcher } };
const internals = ((React as unknown as Record<string, ReactInternals | undefined>).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ??
  (React as unknown as Record<string, ReactInternals | undefined>).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED) as ReactInternals | undefined;

/**
 * A working hooks dispatcher is installed only while React renders a function component. Between renders
 * React leaves either none or its context-only dispatcher, whose hooks all share one throwing function.
 */
function isRendering(): boolean {
  const dispatcher = internals?.H ?? internals?.ReactCurrentDispatcher?.current ?? null;
  return dispatcher !== null && typeof dispatcher.useState === "function" && dispatcher.useState !== dispatcher.useCallback;
}

const warned = new Set<string>();

const production = typeof process !== "undefined" && process.env.NODE_ENV === "production";
if (!production && internals) {
  onUntrackedRead((model, property) => {
    if (!isRendering()) return;
    const key = `${model}.${property}`;
    if (warned.has(key)) return;
    warned.add(key);
    console.warn(
      `clientdb: ${key} read during render outside useLive()/live(); this component won't update when it changes. ` +
        `Read it inside useLive(() => …), or wrap the component in live() (observer() with MobX).`,
    );
  });
}
