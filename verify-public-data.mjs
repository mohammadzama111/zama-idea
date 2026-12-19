import fs from 'node:fs';
const base = new URL('./', import.meta.url);
const today = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
const data = JSON.parse(fs.readFileSync(new URL('data.json', base), 'utf8'));
const status = JSON.parse(fs.readFileSync(new URL('refresh-status.json', base), 'utf8'));
if (!status.complete || status.asOf !== today || data.asOf !== today || !data.works.length ||
    data.works.some(w => !w.sources?.length || w.sources.some(s => s.checkedAt !== today)) ||
    !status.poolCount || status.poolCount < 3) {
  console.error('public snapshot is stale or incomplete; no ideas generated');
  process.exit(1);
}
console.log('Fresh public snapshot verified:', today, 'works', data.works.length, 'facts', data.works.reduce((n,w)=>n+w.facts.length,0), 'pool items', status.poolCount);
