# User guide

[Documentation index](../DOCUMENTATION.md) | [Setup guide](SETUP.md) | [Security and privacy](../SECURITY.md)

BookmarkOS gives one X (Twitter) owner a private space to turn saved posts into actionable tracking—without noisy feeds, shared accounts, or manual copy-pasting.

## Everyday workflow

```mermaid
flowchart LR
  SignIn[1. Connect X Account] --> Sync[2. Sync from X]
  Sync --> Review[3. Check Needs Review]
  Review --> Track[4. Track Roles & Deadlines]
  Track --> SearchExport[5. Search, Export & Clean Up]
```

---

## 1. Signing in safely

- On the welcome screen, click **Connect your X account** to sign in via X.
- BookmarkOS checks that the signed-in account matches the configured owner account ID and granted all required bookmark permissions (`tweet.read`, `users.read`, `bookmark.read`, `offline.access`).
- Anyone signing in with a different X account or unchecking bookmark permissions is turned away before any session is created.
- Your signed-in session lasts 30 days in your browser cookie unless you click **Sign out** in **Connection & settings**.

---

## 2. Importing and organizing your bookmarks

Once signed in, open the **Overview** (`/dashboard`):

- **Sync from X** runs a fast incremental import. After your first completed sync, it automatically stops early once it reaches unchanged bookmarks you already saved.
- **Full re-sync** walks through all bookmark pages exposed by X—useful if you edited old X posts or want to re-verify your entire history.
- **Process pending** / **Continue processing** finishes organizing or indexing saved posts that have not been classified yet (for example after changing AI keys or retrying failed items).

### What happens behind the scenes

1. BookmarkOS imports bookmarks, expanded long notes (`note_tweet`), media links, and any quoted post text/author (`referenced_tweets`).
2. Deleted or unavailable posts on an X page are skipped safely (shown in the `skipped` count) so one removed post never blocks the rest of your library.
3. Work runs in **5-item micro-batches** (`sync` -> `classify` -> `embed` -> `complete`) so progress saves continuously.
4. If X or your AI provider pauses requests due to rate limits, BookmarkOS saves where it stopped and shows a live countdown timer in your timezone before continuing.

---

## 3. Reading your workspace

### Overview (`/dashboard`)

- **Interactive Bento cards**: Four elevated summary tiles (**Total Saved** with completion bar, **Organized** with progress ring, coral-highlighted **Needs Review** when items need attention, and **Archive**).
- **Rolling 7-day summary**: Shows how many bookmarks were imported and organized over the last week.
- **Upcoming 7-day deadlines**: Lists active Roles and Hackathons with deadlines in the next week, sorted chronologically.
- **Recent saves**: Quick jump back to your newest imported bookmarks with pointer-reactive hover cards.

### Categories

| Section | What belongs here | Key details tracked |
| --- | --- | --- |
| **Roles** (`/dashboard/roles`) | Job openings, internships, fellowships | Company, title, location, remote flag, stipend, eligibility, apply link, deadline, poster handle, and status (`saved`, `applied`, `interviewing`, `closed`) |
| **Hackathons** (`/dashboard/hackathons`) | Coding competitions and build events | Event name, mode (`online`, `offline`, `hybrid`), registration deadline, event dates, prize, team size, link |
| **Tools** (`/dashboard/tools`) | Software, libraries, AI tools, utilities | Tool name, pricing (`free`, `freemium`, `paid`, `open_source`, `trial`), URL, one-line summary |
| **Resources** (`/dashboard/resources`) | Threads, guides, repos, videos, articles | Topic tags, content type (`thread`, `article`, `repo`, `video`, `other`), skill level (`beginner`, `intermediate`, `advanced`) |
| **Needs Review** (`/dashboard/review`) | Unsorted items, `< 0.7` confidence guesses, or failures | Toggle **Failed only** (`?failed=1`) to isolate items whose AI classification or search indexing failed |
| **Archive** (`/dashboard/archive`) | Manually archived, closed, or past-deadline items | Retained safely so nothing is lost until you permanently delete it |

### Tracking Role applications

Open **Roles** and switch between **Table** view (dense scan) and **Board** view (4 status columns). On **Board** view, drag role cards directly between columns or use the status dropdown:

- **`saved`** -> **`applied`** -> **`interviewing`** -> **`closed`**
- Setting a role to **`closed`** automatically moves it to **Archive**.
- **Applied** and **Interviewing** roles stay active even after their application deadline passes, so active interviews never disappear unexpectedly.
- **Saved** roles and **Hackathons** move to **Archive** automatically after their deadline expires (date-only deadlines like `2026-12-20` expire after the end of that day in your selected timezone; timestamp deadlines like `2026-12-20T18:00+05:30` display exact `HH:MM` + timezone and expire at that exact instant).

---

## 4. Quick Jump (`Cmd+K` / `Ctrl+K`)

Press **`Cmd+K`** (Mac) or **`Ctrl+K`** (Windows/Linux)—or click the **Quick jump** trigger in the top bar—from any page to:

- Jump directly to Overview, Roles, Hackathons, Tools, Resources, Needs Review, Archive, Search, or Settings.
- Type a query and jump straight to **Search**.
- Trigger **JSON** or **CSV** export downloads.

---

## 5. Reviewing and editing details safely

Click any bookmark card to open the side-by-side detail editor (`/dashboard/bookmarks/[id]`):

- Left side shows the original X post, author, quoted post (if any), and attached media links.
- Right side lets you edit the category and structured fields.
- **Manual edit protection**: Saving reviewed details marks the item as manually edited. Future syncs will still update the X post text if edited on X, **without overwriting your curated category or fields**. Even image-only bookmarks with empty text keep your manual category!
- **Switching categories cleans stale data**: Changing a bookmark from Role to Tool automatically clears old Role details so nothing leaks across categories.
- **Unsaved changes guard**: Navigating away with unsaved edits prompts for confirmation so work is not lost accidentally.

---

## 6. Searching your library

Open **Search bookmarks** (`/dashboard/search`). Your query, search mode, and archive toggle stay stored in the browser address bar so page reloads keep your results:

- **Meaning search**: Uses AI semantic vectors (`pgvector`) to find related ideas even when exact words differ. Requires embeddings to be enabled.
- **Exact words search**: Uses free built-in PostgreSQL full-text and substring search across post text, quoted posts, handles, and extracted fields—works anytime with zero AI calls.
- **Instant fallback**: If Meaning search returns an error or embeddings are disabled, click **Switch to exact words and search again** right inside the notice banner.
- **Include archive**: Check this box when you also want archived, closed, or past-deadline saves included in results.

---

## 7. Archiving, exporting, and deleting

- **Archive bookmark**: Keeps the record searchable (when *Include archive* is checked) while hiding it from active views.
- **Keep active**: Restores an archived or expired item back to active collections.
- **Export library** (**Connection & settings** -> **Export**): Downloads your entire saved library anytime as structured **JSON** (`bookmark-os-export.json`) or spreadsheet-ready **CSV** (`bookmark-os-export.csv`, automatically protecting against Excel formula injection).
- **Delete bookmark**: Open a bookmark and select **Delete bookmark** -> **Confirm permanent delete**. This removes the bookmark permanently from BookmarkOS **without changing or deleting anything on your X account**.

---

## 8. Connection & settings (`/dashboard/settings`)

- **Graduation year** (`2000`–`2100`): Used to judge role eligibility badges (*Fits your year*, *Different year*, *Check eligibility*).
- **Timezone**: Controls how dates, deadline expiries, and cooldown timers are displayed and evaluated.
- **AI status panel**: Shows the active `LLM_PROVIDER`, classification model, embedding model, and whether semantic Meaning search is enabled.
- **Recent runs**: Lists the last 20 sync/processing runs with mode (`incremental` / `full`), phase, state, `imported`, `processed`, and `skipped` counts.
- **Reconnect X / Sign out**: Re-authorize X permissions or end your current browser session cleanly.

---

## Common questions

**Why did a bookmark land in Needs Review?**
Either the AI was less than `0.7` confident (or could not extract valid details for a specific category), or a temporary provider error paused processing. Open it once, fill in the category details, and click **Save reviewed details**.

**Why did a bookmark disappear from Roles or Hackathons?**
Either its status was changed to `closed`, or its `saved` role / hackathon deadline passed in your configured timezone. Check **Archive**—you can always click **Keep active** if you still want it visible.

**Why did my X sync finish with skipped items?**
X still returns bookmark slots for deleted, suspended, or protected posts alongside `errors[]`. BookmarkOS logs them in the run's `skipped` counter instead of crashing the whole page.
