import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const today = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
let previousReportDate = null;
if (fs.existsSync(new URL('./.git', import.meta.url))) {
  try {
    const committed = execFileSync('git', ['show', 'HEAD:today.json'], { encoding:'utf8', stdio:['ignore','pipe','ignore'] });
    previousReportDate = JSON.parse(committed).day?.date || null;
  } catch {}
}
if (!previousReportDate) {
  try { previousReportDate = JSON.parse(fs.readFileSync(new URL('./today.json', import.meta.url), 'utf8')).day?.date || null; } catch {}
}
const notChecked = [];
try {
  const rs = JSON.parse(fs.readFileSync(new URL('./refresh-status.json', import.meta.url), 'utf8'));
  const seen = {};
  [].concat(rs.failures || [], rs.gated || [], rs.skipped || []).forEach((x) => {
    if (x && x.work && !seen[x.work]) { seen[x.work] = 1; notChecked.push({ work:x.work, reason:x.reason || 'check nahi hua' }); }
  });
} catch {}
const status = { state:'refresh_failed', failedAt:today, previousReportDate, notChecked };
fs.writeFileSync(new URL('./public-status.json', import.meta.url), JSON.stringify(status, null, 1) + '\n');
console.log(JSON.stringify(status));
