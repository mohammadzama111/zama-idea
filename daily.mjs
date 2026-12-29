/* Runs once a day from GitHub Actions. Writes three files the rest of the system reads:
   - history.json  : every day so far (the page shows this as "pichhle din")
   - today.json    : today's full set, for anything that wants to carry it (morning report, Zama OS)
   - report.md     : today's set as ready-to-paste Roman Hindi lines for the morning report
   The page computes the same set itself from engine.js, so a missed run never leaves it blank. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { buildDay } from './engine.js';

const here = new URL('./', import.meta.url);
const data = JSON.parse(readFileSync(new URL('data.json', here), 'utf8'));
const pool = JSON.parse(readFileSync(new URL('pool.json', here), 'utf8')).items;
const histPath = new URL('history.json', here);
const hist = existsSync(histPath) ? JSON.parse(readFileSync(histPath, 'utf8')) : { days: [] };

function istToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

const date = istToday();

/* Ek din ka set ek baar publish hone ke baad lock hai. Usi din dobara chala to kuch nahi badalta -
   na tarteeb, na ideas - chahe public snapshot fail ho ya pool me naye item aaye.
   Naye item agle din ke set me jayenge. */
const lockedRecord = hist.days.find((d) => d.date === date && d.items && d.items.length);
let lockedToday = null;
try { lockedToday = JSON.parse(readFileSync(new URL('today.json', here), 'utf8')); } catch {}
if (lockedRecord && lockedToday && lockedToday.day && lockedToday.day.date === date) {
  console.log('Aaj ka set pehle publish ho chuka hai (din ' + lockedRecord.n + ') - lock, kuch nahi badla.');
  process.exit(0);
}

const refreshStatusPath = new URL('refresh-status.json', here);
if (!existsSync(refreshStatusPath)) throw new Error('public refresh status is missing; no ideas generated');
const refreshStatus = JSON.parse(readFileSync(refreshStatusPath, 'utf8'));
if (!refreshStatus.complete || refreshStatus.asOf !== date || data.asOf !== date ||
    data.works.some((w) => !w.sources || !w.sources.length || w.sources.some((src) => src.checkedAt !== date)) ||
    !refreshStatus.poolCount || refreshStatus.poolCount < 3) {
  throw new Error('public snapshot is stale or incomplete; no ideas generated');
}
const daysBefore = hist.days.length;
const used = {};
/* Regenerating an existing day must not count that day's own items as used. */
hist.days.forEach((d) => { if (d.date !== date) (d.items || []).forEach((id) => { used[id] = true; }); });

const day = buildDay(data, pool, date, used);
/* Guard: khaali ya ghati hui cheez kabhi publish na ho. */
if (!day.ideas || !day.ideas.length) throw new Error('aaj ke ideas khaali hain; publish nahi kiya');
if (hist.days.length < daysBefore) throw new Error('history.json chhota ho raha hai (' + daysBefore + ' -> ' + hist.days.length + '); ruk gaya');
const slim = (it) => (it ? { id: it.id, work: it.work, title: it.title } : null);

const rec = {
  date: date,
  n: day.n,
  items: [].concat(day.ideas, day.gaps, day.push, day.programs).map((i) => i.id),
  ideas: day.ideas.map(slim),
  gap: slim(day.gaps[0]),
  program: slim(day.programs[0])
};

const i = hist.days.findIndex((d) => d.date === date);
if (i === -1) hist.days.push(rec); else hist.days[i] = rec;
hist.days.sort((a, b) => (a.date < b.date ? -1 : 1));
writeFileSync(histPath, JSON.stringify(hist, null, 1));

writeFileSync(new URL('today.json', here), JSON.stringify({ generatedFor: date, day: day }, null, 1));

const L = [];
L.push('ROZ KA IDEA ENGINE - ' + date + ' (din ' + day.n + ')');
L.push('Page: https://mohammadzama111.github.io/zama-idea/');
L.push('');
day.ideas.forEach((it, k) => {
  L.push((k + 1) + '. ' + it.title + ' - ' + it.work);
  L.push('   Kyun: ' + it.why);
  L.push('   Karo: ' + it.do + ' (' + it.time + ')');
});
if (day.gaps[0]) { L.push(''); L.push('KAMI: ' + day.gaps[0].title + ' - ' + day.gaps[0].work); L.push('   Fix: ' + day.gaps[0].do); }
if (day.push[0]) { L.push(''); L.push('CHAL RAHA HAI: ' + day.push[0].title + ' - ' + day.push[0].work); L.push('   ' + day.push[0].do); }
if (day.programs[0]) {
  const p = day.programs[0];
  L.push(''); L.push('NAYA PROGRAM: ' + p.title);
  L.push('   Problem: ' + p.problem); L.push('   Kharcha: ' + p.cost); L.push('   Is hafte: ' + p.use);
}
writeFileSync(new URL('report.md', here), L.join('\n') + '\n');
writeFileSync(new URL('public-status.json', here), JSON.stringify({ state:'current', asOf:date, lastReportDate:date }, null, 1) + '\n');

console.log('wrote', date, 'din', day.n, 'items', rec.items.length, 'remaining', day.remaining);
