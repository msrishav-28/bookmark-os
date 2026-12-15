# Using BookmarkOS

[Documentation index](../DOCUMENTATION.md)

## Connect and collect

Select **Connect your X account** and authorize the configured owner account. Other X identities and reduced-scope authorizations are rejected. Select **Sync from X** on the overview for a fast incremental sync (stops early once reaching already-saved bookmarks after your first completed sync), or **Full re-sync** to walk all available pages. Re-imports update edited posts without duplicating records or deleting anything from X.

Processing runs in 5-item micro-batches (`sync` -> `classify` -> `embed` -> `complete`). Keep the page open while processing runs, or pause and use **Continue processing** / **Process pending** later. If a provider rate limit pauses work, a live countdown displays in your configured timezone. Deleted/unavailable X posts on a page are skipped safely without blocking the rest of that page.

The overview shows active counts, chronologically ordered 7-day deadlines, recent saves, and an in-app rolling 7-day summary. Press `Cmd+K` / `Ctrl+K` (or click **Quick jump**) anywhere in the workspace to jump between pages, trigger a search, or download exports.

## Review and track

Open any bookmark to inspect the original post, quoted post, media links, and extracted fields side-by-side. Correct the category or fields and click **Save reviewed details**; your manual edits survive future imports, and switching categories clears old subtype data cleanly. Unsaved edits warn before discarding.

Use **Roles** to track `saved`, `applied`, `interviewing`, and `closed` states across Table and Board views. `closed` roles and expired `saved` roles/hackathons move out of active views automatically; `applied` and `interviewing` roles stay active. Date-only deadlines expire after that day in your selected timezone, while timestamp deadlines show the exact hour and timezone.

## Find, archive, export, and delete

**Search bookmarks** stores your query and mode in the URL so reloads keep results. Choose **Meaning** (hybrid semantic vector search when embeddings are enabled) or **Exact words** (free PostgreSQL full-text search across text, quoted posts, handles, and extracted details). If meaning search fails, **Switch to exact words and search again** immediately re-runs your query.

**Archive bookmark** tucks an item away while keeping it searchable when *Include archive* is checked. Select **Keep active** to restore an archived or expired item. To remove a record permanently from BookmarkOS (without deleting anything on X), open it and select **Delete bookmark** -> **Confirm permanent delete**.

## Preferences and export

Open **Connection & settings** to update graduation year and timezone, see your active AI provider/models, inspect the last 20 processing runs (including `mode` and `skipped` counts), download your full library as **JSON** or **CSV**, or reconnect X. Select **Sign out** to invalidate your database session.
