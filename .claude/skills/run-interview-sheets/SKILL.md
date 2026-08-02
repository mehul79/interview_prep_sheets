---
name: run-interview-sheets
description: Scrape a theboringeducation.com interview-prep sheet URL into structured JSON, generate a formatted PDF, and serve/preview the multi-sheet browsing site (sidebar + question list + answer pane). Use when the user shares a theboringeducation.com interview-prep link and wants it added as a new sheet, wants a PDF built, or wants to run/preview/deploy the site.
---

Paths below are relative to `interview-sheets/` (this skill's unit root),
i.e. two levels up from this file.

## What this is

A static site (`public/`) that lets you pick an interview sheet from a
dropdown and browse its questions from a sidebar, with the answer
rendered in the main pane. No framework, no build step — plain
HTML/CSS/JS, deployable to Vercel as-is. Content comes from
theboringeducation.com sheet pages, which embed the full question/answer
set as JSON inside a `<script id="__NEXT_DATA__">` tag even though the
rendered HTML only shows one expanded answer — the scraper reads that
JSON directly rather than parsing rendered text.

UI features: a light/dark theme toggle (top-right, persisted in
`localStorage`, respects `prefers-color-scheme` by default), a sidebar
that both collapses (chevron button) and drag-resizes (handle on its
right edge, width persisted), and a centered reading column for the
answer pane.

## Add a new sheet (the main workflow)

```bash
node scripts/scrape.mjs "https://www.theboringeducation.com/interview-prep/<some-sheet>"
node scripts/build-pdf.mjs <slug>
```

`scrape.mjs` prints the slug it derived (last URL segment, slugified).
Use that exact slug for `build-pdf.mjs`. Verified working example, run
in this container:

```bash
$ node scripts/scrape.mjs "https://www.theboringeducation.com/interview-prep/javascript-interview-questions"
Wrote 41 questions to public/data/javascript-interview-questions.json
Updated public/data/sheets.json (1 sheet(s) total)

$ node scripts/build-pdf.mjs javascript-interview-questions
Wrote .../interview-sheets/pdf/javascript-interview-questions.pdf
```

Both scripts are additive/idempotent: `scrape.mjs` overwrites just that
sheet's JSON entry in `public/data/sheets.json` (by `id`), so re-running
it on the same URL refreshes the sheet, and running it on a new URL adds
another entry to the sidebar dropdown automatically — no site code
changes needed.

## Run (agent path) — preview the site

Static files, so any static server works. Verified:

```bash
cd public
python -m http.server 4173
```

Then drive it with the `chrome-devtools` MCP tools (this is what verified
the build in this skill's authoring session — no separate driver script
needed since the site is plain DOM):

```
navigate_page  -> url: http://localhost:4173/index.html
take_snapshot  -> confirms sidebar has "Q1.", "Q2." ... buttons and a
                  <select> with sheet names
click          -> uid of a "Q<n>." button
take_screenshot -> confirms the answer pane updated and the clicked
                  question is highlighted
```

Sanity checks that passed in this session: 41 questions loaded from
`data/sheets.json` + `data/javascript-interview-questions.json`, clicking
a sidebar question re-renders `#qa-answer` with the right content, and
the URL hash updates to `#sheet=<id>&q=<index>` (shareable/bookmarkable
deep link to one question).

## Run (human path)

Open `public/index.html` via any static server (`python -m http.server`,
`npx serve public`, VS Code Live Server) — opening the file directly with
`file://` will NOT work because `app.js` fetches `data/*.json` and browsers
block `fetch()` on `file://` origins.

## Deploy to Vercel

`public/` is the entire deployable unit — no `vercel.json` needed for a
plain static folder.

```bash
cd public
vercel deploy        # first run prompts to link/create a project
vercel deploy --prod # promote to production URL
```

(Not run in this session — no Vercel account available in-container —
but there is nothing framework-specific here; Vercel's static-file
detection serves the folder as-is once linked.)

## Files

- `scripts/scrape.mjs` — URL → `public/data/<slug>.json` + updates
  `public/data/sheets.json` index. Fails loudly (exit 1) if the page
  has no `__NEXT_DATA__` or no `sheet.questions` — that means the site
  changed its page structure or the URL isn't a sheet page.
- `scripts/build-pdf.mjs` — `<slug>` → `pdf/<slug>.pdf`. Shells out to
  headless Microsoft Edge (`--headless --print-to-pdf`) — hardcoded to
  the two standard Windows install paths at the top of the file. On
  another OS, swap in headless Chrome/Chromium the same way (same flags
  work) and adjust the path list.
- `public/markdown.mjs` — tiny markdown→HTML renderer (headings, bold/
  italic/inline code, fenced code blocks, lists). Shared verbatim
  between the browser (`app.js` imports it as an ES module) and the PDF
  builder (`build-pdf.mjs` imports the same file from Node) — one
  implementation, no drift between what the site shows and what the PDF
  prints.
- `public/index.html` / `style.css` / `app.js` — the site. `app.js`
  reads `?`-free hash routing (`#sheet=<id>&q=<index>`) so a specific
  question is linkable; on sheet change it clears the hash back to just
  the sheet. Also owns: theme toggle (`data-theme` attribute on
  `<html>`, set inline in `index.html`'s `<head>` before paint to avoid
  a flash of the wrong theme), and sidebar drag-resize (`mousedown` on
  `#sidebar-resizer` → `mousemove` on `window` sets the `--sidebar-w`
  CSS variable directly, clamped to `SIDEBAR_MIN`/`SIDEBAR_MAX` in
  `app.js` — both the sidebar width and the toggle button's position
  read that one variable, so they never drift out of sync).
  All colors are CSS variables re-pointed under `[data-theme="dark"]`
  and `@media (prefers-color-scheme: dark)` in `style.css` — add a new
  themed element by consuming an existing `--text`/`--bg`/`--border`/
  `--accent` variable, never a literal color.

## Gotchas

- **`file:///` path construction on Windows from a bash-style shell**:
  `$(pwd)` inside the Bash tool can return a POSIX-mangled path
  (`/tmp/...`) instead of the real Windows path depending on shell
  state — this broke `msedge.exe --print-to-pdf` silently (it rendered
  Edge's own "File not found" page as a valid-looking small PDF, no
  error exit code). Always build the `file:///` URL from an explicit
  `C:/...` string, not `$(pwd)`, when shelling out to a native Windows
  .exe from this environment. `build-pdf.mjs` avoids this entirely by
  using Node's own `join()`/`fileURLToPath` instead of shell path
  expansion.
- **Slugs with slashes**: `theboringeducation.com`'s `pageProps.slug`
  can be a full path segment like `interview-prep/javascript-interview-
  questions`, not just the last segment — using it verbatim as a
  filename throws `ENOENT` (tries to write into a subdirectory that
  doesn't exist). `scrape.mjs` takes only the last `/`-separated segment
  before slugifying.
- **`fetch()` needs a server**: opening `index.html` directly by double
  clicking (`file://`) loads the page but the sidebar stays empty
  forever with no visible error — `fetch('data/sheets.json')` silently
  fails under `file://` CORS rules. Always serve over http(s).
- **A `max-width: <N>ch` on a block with no `margin: auto` breaks
  centering, even if its parent IS centered.** The answer pane once had
  `.answer p`/`ul`/`ol` capped at `70ch` for readability, sitting inside
  an already-centered `.content-inner`. Because the `p`/`ul` elements
  themselves had no `margin: 0 auto`, they hugged the left edge of that
  centered container instead of centering within it — the page looked
  like it had a huge unused gap only on the right, which read as "the
  layout isn't using the page width" even though the outer column
  genuinely was centered. Lesson: any inner `max-width` constraint needs
  its own `margin: 0 auto` (or shouldn't exist if the outer container
  already bounds width — that's what was actually needed here; the fix
  was deleting the inner cap, not centering it).
- **Verifying with the `chrome-devtools-mcp` skill**: `navigate_page`
  followed immediately by `take_screenshot`/`take_snapshot` can return
  a stale render if the dev server was just restarted — reload with
  `navigate_page {type: "reload", ignoreCache: true}` after any CSS/JS
  edit before screenshotting, or you're looking at cached-CSS output
  and will misdiagnose a fixed bug as still broken.
