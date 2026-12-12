# clientdb for Swift

clientdb gives SwiftUI a local copy of the rows a viewer can read. A tap can update the screen without a round trip. The client syncs changes with your server, rolls back rejected writes and updates the same observable objects when another device edits a row.

## Install

Add `https://github.com/pie6k/clientdb` in Xcode or Swift Package Manager. Use the published `0.9.2` tag for a pinned build. The package uses Swift tools 6.0 and targets iOS 17 and macOS 14 or later.

- Add `ClientDB` and `ClientDBCore` to your target. Add `ClientDBSQLite` if edits should survive a restart.
- Export the server's [schema](https://clientdb.com/docs/schema) with `exportSchema` from `@clientdb/schema`. Save `JSON.stringify(exportSchema(schema))` as `clientdb.schema.json` among the target's inputs.
- Attach `ClientDBPlugin` as a build tool and build the target. Alternatively, run `swift run clientdb-codegen clientdb.schema.json ClientDBModels.swift` from a package checkout and compile the generated file yourself.

The generator creates `Schema.generated`, model classes, typed inserts and updates, and collections like `db.todos`. Re-export after a schema change. Put your own methods in extensions.

## Try a project checklist

For a `Project` with a `todos` relation and a `Todo` with a Boolean `done` field, this function returns a live list of outstanding work. Keep the query and read its `rows` in a SwiftUI view.

```swift
import ClientDB

@MainActor
func remainingTodos(for project: Project) -> LiveQuery<Todo> {
    return project.todos
        .where(\.done == false)
        .sorted(by: \.title)
}

@MainActor
func completeTodo(_ todo: Todo) throws -> Mutation {
    return try todo.update { changes in
        changes.done = true
    }
}
```

The completed todo leaves the list immediately. In a synced app, use `try await mutation.confirmed()` if you need to know whether the server accepted the edit. For previews or tests, create `ClientDB(schema: .generated)` without a server and skip the wait.

## Keep edits across launches

Open the database once per account. Give each account its own SQLite filename. Pass the URL where the server mounts sync, not a specific endpoint, and return the current bearer token from the closure.

```swift
import ClientDB
import ClientDBCore
import ClientDBSQLite
import Foundation

@MainActor
func openDatabase(
    syncURL: URL,
    filename: String,
    token: @escaping @Sendable () async throws -> String?
) async throws -> ClientDB {
    let storage = try SQLiteStorage(applicationSupport: filename)
    return try await ClientDB.open(
        schema: .generated,
        storage: storage,
        sync: SyncOptions(url: syncURL, token: token)
    )
}
```

The app can use cached rows and pending writes as soon as `open` returns. `try await db.ready()` waits for initial data if needed. Lazy lists fetch on read; `try await project.todos.preload()` waits for one project's todos. Use `await db.close()` to stop sync and preserve pending work. `await db.clear()` discards it and restarts configured sync.

The [Swift guide](https://clientdb.com/docs/swift) walks through the checklist from an in-memory test to a SwiftUI screen. The [Swift API reference](https://clientdb.com/docs/reference/swift) covers query limits by version, pagination, transactions, undo, storage and sync errors.
