# Roz ka Idea Engine

A small static page that turns checked public project-page facts into a daily set of ideas.

- Live page: https://mohammadzama111.github.io/zama-idea/
- No account, login or paid API is needed to open the page.

## Files

- `index.html` - page shell and styles.
- `app.js` - loads the public snapshot and idea pool, shows daily ideas and keeps ratings in local storage.
- `engine.js` - pure selection logic shared by the page and daily job. It filters every item against a fact and source listed in `data.json`.
- `data.json` - project names and facts checked on the listed public pages, with source URLs and snapshot date. No private work-state fields.
- `pool.json` - ideas tied to those public facts.
- `daily.mjs` and `.github/workflows/daily.yml` - scheduled generation of `history.json`, `today.json` and `report.md`.
- `history.json` - public daily records only.
- `today.json` - today's public ideas in machine-readable form.
- `report.md` - today's ideas in ready-to-read Roman Hindi.

The page has no live AI call. It reads only its static files, so opening it does not send project details to an AI service. The Prompt tab contains only facts from the public snapshot.
