/* Runs once a day from GitHub Actions and writes the day's set into history/.
   The page itself computes the same set from engine.js, so a missed run never leaves it blank. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { buildDay } from './engine.js';

const here = new URL('./', import.meta.url);
const data = JSON.parse(readFileSync(new URL('data.json', here), 'utf8'));
const pool = JSON.parse(readFileSync(new URL('pool.json', here), 'utf8')).items;
const histPath = new URL('history/index.json', here);
const hist = existsSync(histPath) ? JSON.parse(readFileSync(histPath, 'utf8')) : { days: [] };

function istToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

const date = istToday();
if (hist.days.some((d) => d.date === date)) {
  console.log('already written for', date);
  process.exit(0);
}

const used = {};
hist.days.forEach((d) => (d.items || []).forEach((id) => { used[id] = true; }));
const day = buildDay(data, pool, date, used);
const slim = (it) => (it ? { id: it.id, work: it.work, title: it.title } : null);

const rec = {
  date: date,
  n: day.n,
  items: [].concat(day.ideas, day.gaps, day.push, day.programs).map((i) => i.id),
  ideas: day.ideas.map(slim),
  gap: slim(day.gaps[0]),
  program: slim(day.programs[0])
};

hist.days.push(rec);
hist.days.sort((a, b) => (a.date < b.date ? -1 : 1));
writeFileSync(histPath, JSON.stringify(hist, null, 1));
writeFileSync(new URL('history/' + date + '.json', here), JSON.stringify(day, null, 1));
console.log('wrote', date, 'din', rec.n, 'items', rec.items.length, 'remaining', day.remaining);
