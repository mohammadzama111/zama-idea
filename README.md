# Roz ka Idea Engine

A small static page that turns checked public project-page facts into a daily set of ideas.

- Live page: https://mohammadzama111.github.io/zama-idea/
- No account, login or paid API is needed to open the page.

## Files

- `index.html` - page shell and styles.
- `app.js` - loads the public snapshot and idea pool, shows daily ideas and keeps ratings in local storage. It hides ideas when the snapshot is not dated today.
- `engine.js` - pure selection logic shared by the page and daily job. It filters every item against a fact and source listed in `data.json`.
- `refresh-public-data.mjs` - fetches public pages without login, rechecks the current facts and writes the dated snapshot. It makes one request per source. Conflicting Street Empire versions or an unavailable Itch page omit that project for the day; required-source failures stop the refresh.
- `verify-public-data.mjs` - checks that the snapshot, all source dates and the refresh status match today's Asia/Kolkata date.
- `mark-refresh-failed.mjs` - records a failed refresh and the last published report date without changing the report files.
- `data.json` - project names and facts checked on the listed public pages, with source URLs and snapshot date. No private work-state fields.
- `pool.json` - ideas tied to the currently verified public facts.
- `daily.mjs` and `.github/workflows/daily.yml` - refresh, verify, generate and publish. If refresh or generation fails, the report stays unchanged and only `public-status.json` changes. The page shows the date of the previous report; it does not generate ideas from stale facts.
- `history.json` - public daily records only.
- `today.json` - today's public ideas in machine-readable form.
- `public-status.json` - whether today's refresh succeeded and the date of the last report.
- `report.md` - today's ideas in ready-to-read Roman Hindi.

The page has no live AI call. It reads only its static files, so opening it does not send project details to an AI service. The Prompt tab contains only facts from the public snapshot.
