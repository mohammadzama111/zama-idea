# Roz ka Idea Engine

Roz ek set: naye ideas, kami, kya chal raha hai, aur ek naya program ka idea - sab Mohd ke asli kaam par.

- Live: https://mohammadzama111.github.io/zama-idea/
- Koi account nahi, koi login nahi, koi paid API nahi. Sab kuch static files hain.

## Files

- `index.html` - page shell (inline CSS, no framework, no CDN).
- `app.js` - browser side: loads the JSON, renders, keeps ratings in localStorage.
- `engine.js` - pure selection logic, shared by the page and the daily job.
- `data.json` - his works and their real state (source: Zama Work Hub). Update this when the Hub changes.
- `pool.json` - the idea pool: `idea`, `gap`, `push`, `program` items. Every program carries the three lines: problem, cost (₹0), would he use it this week.
- `daily.mjs` + `.github/workflows/daily.yml` - the daily run. Writes `history/<date>.json` and appends to `history/index.json` at 07:15 IST.
- `history/` - the record of what was suggested on which day. Never edit by hand.

## Rules that must not regress

- No repeats: `engine.js` never shows an id that already appears in `history/` or in the browser's `seen` list.
- Every item is tied to a real work in `data.json`, and to something actually true about it. If the Hub says a thing is fixed, the item that says it is broken must go.
- The page must open instantly: it is three small JSON files and two small JS files. No AI call on load, no model key, no network beyond its own files.
- Roman Hindi, short sentences, his register. No English-only advice, no generic startup talk.
- A program idea ships only with all three: which problem of his it solves, what it costs to run (free, and how), and whether he would use it this week.
- When the pool runs low (under 16 items) the page says so instead of padding with repeats.

## Refreshing the pool

Read the Work Hub (zama-work-hub.vercel.app, login in the vault) for the current state of every work, then add new items to `pool.json` with fresh ids, and remove items whose claim is no longer true. About 115 items = 19 days at 3 ideas/day.
