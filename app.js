import { buildDay, buildPrompt } from './engine.js';

const LS = { rate: 'ri:rate', seen: 'ri:seen', days: 'ri:days', cached: 'ri:cache' };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function todayISO() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch (e) {
    const d = new Date(Date.now() + 330 * 60000);
    return d.toISOString().slice(0, 10);
  }
}
function niceDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
function read(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
}
function write(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
async function getJSON(path) {
  const r = await fetch(path + '?v=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}

const state = { data: null, pool: [], hist: { days: [] }, day: null, publicStatus: { state: 'current' }, ratings: read(LS.rate, {}), tab: 'today' };
const WORKCOLOR = { 'ahkam-seekho': 'var(--green)', 'islam-ki-tareekh': 'var(--violet)',
  'husaini-library': 'var(--blue)', jarvis: 'var(--violet)', 'zama-os': 'var(--green)',
  'zama-share': 'var(--blue)', 'zama-studio': 'var(--gold)', 'zama-assistant': 'var(--violet)', 'zama-city': 'var(--blue)' };
const workName = (id) => (state.data.works.filter((w) => w.id === id)[0] || { name: id }).name;

function usedIdsFromHistory() {
  const used = {};
  const seen = read(LS.seen, {});
  Object.keys(seen).forEach((k) => { used[k] = true; });
  (state.hist.days || []).forEach((d) => (d.items || []).forEach((id) => { used[id] = true; }));
  const local = read(LS.days, {});
  Object.keys(local).forEach((k) => (local[k].items || []).forEach((id) => { used[id] = true; }));
  return used;
}

/* Drop items from works he keeps marking as useless, if there is anything else to show. */
function filteredPool() {
  const bad = {}, good = {};
  Object.keys(state.ratings).forEach((id) => {
    const it = state.pool.filter((p) => p.id === id)[0];
    if (!it) return;
    if (state.ratings[id] === -1) bad[it.work] = (bad[it.work] || 0) + 1;
    if (state.ratings[id] === 1) good[it.work] = (good[it.work] || 0) + 1;
  });
  return state.pool.filter((it) => !((bad[it.work] || 0) >= 2 && !good[it.work]));
}

function todaysDay() {
  const cached = read(LS.cached, {});
  const key = todayISO();
  if (cached.date === key && cached.day) return cached.day;
  const day = buildDay(state.data, filteredPool(), key, usedIdsFromHistory());
  write(LS.cached, { date: key, day: day });
  rememberToday(day);
  return day;
}

function rememberToday(day) {
  const key = day.date;
  const seen = read(LS.seen, {});
  const all = [].concat(day.ideas, day.gaps, day.push, day.programs);
  all.forEach((it) => { seen[it.id] = 1; });
  write(LS.seen, seen);
  const local = read(LS.days, {});
  local[key] = { date: key, n: day.n, items: all.map((i) => i.id), ideas: day.ideas.map((i) => i.title), gap: (day.gaps[0] || {}).title, program: (day.programs[0] || {}).title };
  const keys = Object.keys(local).sort();
  while (keys.length > 30) delete local[keys.shift()];
  write(LS.days, local);
}

function rateBtns(id) {
  const v = state.ratings[id];
  return '<div class="rate">' +
    '<button data-rate="1" data-id="' + id + '" data-on="' + (v === 1 ? 1 : 0) + '">Kaam aaya</button>' +
    '<button data-rate="-1" data-id="' + id + '" data-on="' + (v === -1 ? -1 : 0) + '">Bekaar</button></div>';
}

function card(it, cls) {
  const c = WORKCOLOR[it.work] || 'var(--gold)';
  let body = '';
  if (it.type === 'program') {
    body = '<div class="p3">' +
      '<div><span class="k b">Kis problem ka hal</span>' + esc(it.problem) + '</div>' +
      '<div><span class="k g">Kharcha</span>' + esc(it.cost) + '</div>' +
      '<div><span class="k">Is hafte use karoge?</span>' + esc(it.use) + '</div></div>';
  } else {
    body = (it.why ? '<p class="why">' + esc(it.why) + '</p>' : '') +
      '<div class="do"><span class="lb">' + (it.type === 'push' ? 'Aage badhao' : 'Karo') + '</span>' + esc(it.do) + '</div>';
  }
  return '<article class="card ' + (cls || '') + '">' +
    '<span class="chip" style="color:' + c + ';border-color:' + c + '33;background:' + c + '1a">' + esc(workName(it.work)) + '</span>' +
    '<h3>' + esc(it.title) + '</h3>' + body +
    '<div class="foot"><span class="time">' + esc(it.time || '') + '</span>' + rateBtns(it.id) + '</div></article>';
}

function sec(title, color, hint, inner) {
  return '<section><div class="sechead"><span class="bar" style="background:' + color + '"></span><h2>' + title + '</h2></div>' +
    (hint ? '<div class="hint">' + hint + '</div>' : '') + inner + '</section>';
}

function renderToday() {
  const d = state.day;
  const ideas = d.ideas.map((i) => card(i)).join('');
  const gaps = d.gaps.filter((i) => !d.focus || i.id !== d.focus.id).map((i) => card(i)).join('');
  const push = d.push.map((i) => card(i)).join('');
  const progs = d.programs.map((i) => card(i)).join('');
  let focus = '';
  if (d.focus) {
    focus = '<article class="card focus"><span class="chip">Aaj ka focus</span><h3>' + esc(d.focus.title) + '</h3>' +
      '<div class="do"><span class="lb">Ek kaam</span>' + esc(d.focus.text) + '</div></article>';
  }
  let low = '';
  if (d.exhausted) {
    low = '<div class="err" style="background:rgba(233,180,76,.1);border-color:rgba(233,180,76,.35);color:#f6e2b8">' +
      'Pool khatam ho gaya. Neeche wahi sabse kaam ke ideas hain jo pehle aaye the. Naya batch ke liye Instinct se kaho ' +
      '"idea pool refresh karo", ya Prompt tab se aaj ke ideas kisi free AI me nikaal lo.</div>';
  } else if (d.remaining < 16) {
    low = '<div class="err" style="background:rgba(233,180,76,.1);border-color:rgba(233,180,76,.35);color:#f6e2b8">' +
      'Pool me sirf ' + d.remaining + ' item bache hain. Naya batch chahiye - Instinct se kaho "idea pool refresh karo", ' +
      'ya Prompt tab se aaj ke ideas kisi free AI me nikaal lo.</div>';
  }
  if (state.publicStatus.state === 'refresh_failed') low = '';
  $('#app').innerHTML = focus + low +
    (d.ideas.length ? sec('Naye ideas', 'var(--blue)', 'Public pages par dikhte kaam se jude ideas.', ideas) : '') +
    (d.gaps.length ? sec('Kami', 'var(--red)', 'Public page par dikhne wali kami.', gaps) : '') +
    (d.push.length ? sec('Chal raha hai', 'var(--green)', 'Public page par dikhne wali cheez ko aage badhao.', push) : '') +
    (d.programs.length ? sec('Naya program', 'var(--violet)', 'Public facts se juda naya tool idea.', progs) : '');
}

function renderHistory() {
  const byDate = {};
  (state.hist.days || []).forEach((d) => { byDate[d.date] = d; });
  const local = read(LS.days, {});
  /* The committed record wins; a local snapshot only fills a day the daily job missed. */
  Object.keys(local).forEach((k) => { if (!byDate[k]) byDate[k] = local[k]; });
  const dates = Object.keys(byDate).sort().reverse().slice(0, 21);
  if (!dates.length) {
    $('#app').innerHTML = '<div class="empty">Abhi koi purana din nahi hai. Kal se yahan dikhega - roz ka record server par bhi save hota hai.</div>';
    return;
  }
  const today = todayISO();
  $('#app').innerHTML = '<div class="hint" style="margin:0 0 10px">Har din ka set yahan rehta hai. Jo kaam aaya usko green karo - agle din wahi kaam zyada aayega.</div>' +
    dates.map((dt) => {
      const d = byDate[dt];
      const list = (d.ideas || []).map((t) => '<li>' + esc(typeof t === 'string' ? t : t.title) + '</li>').join('');
      return '<details' + (dt === today ? ' open' : '') + '><summary>' + niceDate(dt) + (dt === today ? ' · aaj' : '') +
        (d.n ? ' · din ' + d.n : '') + '</summary><ul class="dlist">' + list +
        (d.gap ? '<li><b>Kami:</b> ' + esc(d.gap) + '</li>' : '') +
        (d.program ? '<li><b>Naya program:</b> ' + esc(d.program) + '</li>' : '') + '</ul></details>';
    }).join('');
}

function renderPrompt() {
  if (state.publicStatus.state === 'refresh_failed') {
    $('#app').innerHTML = '<div class="empty">Aaj ke facts verify nahi hue, isliye naya prompt available nahi hai.</div>';
    return;
  }
  const p = buildPrompt(state.data, todayISO());
  $('#app').innerHTML = '<div class="hint" style="margin:0 0 10px">Ye prompt kisi bhi free AI chat (ChatGPT, Gemini, Meta AI) me daal do - tumhare asli kaam ke saath aaj ke naye ideas dega. Copy karke paste karo.</div>' +
    '<textarea id="ptext" readonly>' + esc(p) + '</textarea>' +
    '<button class="btn" id="copy">Copy karo</button>' +
    '<div class="note">Kabhi kabhi naye ideas chahiye to yahi sabse tez rasta hai.</div>';
  $('#copy').onclick = async () => {
    const ta = $('#ptext');
    try { await navigator.clipboard.writeText(ta.value); $('#copy').textContent = 'Copy ho gaya'; }
    catch (e) { ta.focus(); ta.select(); document.execCommand('copy'); $('#copy').textContent = 'Copy ho gaya'; }
    setTimeout(() => { $('#copy').textContent = 'Copy karo'; }, 1600);
  };
}

function render() {
  const d = state.day;
  $('#daychip').innerHTML = niceDate(d.date) + ' · <b>din ' + d.n + '</b>';
  $('#sub').textContent = state.publicStatus.state === 'refresh_failed'
    ? 'Pichhla public report · ' + state.day.date
    : 'Public projects se, roz naye ideas · ' + state.data.works.length + ' projects';
  if (state.tab === 'today') renderToday();
  else if (state.tab === 'hist') renderHistory();
  else renderPrompt();
  if (state.publicStatus.state === 'refresh_failed') {
    const note = document.createElement('div');
    note.className = 'err';
    note.textContent = state.publicStatus.previousReportDate
      ? 'Aaj ka refresh fail hua, neeche pichhla report ' + state.publicStatus.previousReportDate + ' ka hai.'
      : 'Aaj ka refresh fail hua, abhi pichhla report available nahi hai.';
    if (state.publicStatus.reason) {
      note.textContent += ' Wajah: ' + state.publicStatus.reason + '.';
    }
    const notChecked = state.publicStatus.notChecked || [];
    if (notChecked.length) {
      const names = { 'husaini-library':'Husaini Library', 'ahkam-seekho':'Ahkam Seekho', 'islam-ki-tareekh':'Islam Ki Tareekh', jarvis:'JARVIS AI', 'zama-os':'Zama OS', 'zama-share':'Zama Share', 'zama-assistant':'Zama Assistant', 'zama-studio':'Zama Studio', 'zama-city':'Zama City', 'street-empire':'Street Empire' };
      note.textContent += ' Check nahi hue: ' + notChecked.map(function (x) { return names[x.work] || x.work; }).join(', ') + '.';
    }
    $('#app').prepend(note);
  }
  $('#foot').innerHTML = (state.publicStatus.state === 'refresh_failed'
    ? 'Pichhle verified snapshot ka data: ' + esc(state.data.asOf) + '.'
    : 'Public pages ka snapshot: ' + esc(state.data.asOf) + '. Ideas checked public facts se jude hain.') + ' Yahan koi AI live nahi chalta.' + (state.publicStatus.state === 'refresh_failed' ? '' : ' Pool me ' + d.remaining + ' item baaki hain.');
}

function setTab(t) {
  state.tab = t;
  ['today', 'hist', 'prompt'].forEach((k) => {
    const b = $('#t-' + (k === 'today' ? 'today' : k === 'hist' ? 'hist' : 'prompt'));
    b.setAttribute('aria-selected', k === t ? 'true' : 'false');
  });
  render();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-rate]');
  if (!b) return;
  const id = b.getAttribute('data-id');
  const v = Number(b.getAttribute('data-rate'));
  state.ratings[id] = state.ratings[id] === v ? 0 : v;
  if (!state.ratings[id]) delete state.ratings[id];
  write(LS.rate, state.ratings);
  const box = b.parentNode;
  box.querySelectorAll('button').forEach((x) => { x.setAttribute('data-on', '0'); });
  if (state.ratings[id]) b.setAttribute('data-on', String(v));
});

async function boot() {
  try {
    const [data, pool, hist, publicStatus] = await Promise.all([
      getJSON('./data.json'),
      getJSON('./pool.json'),
      getJSON('./history.json').catch(() => ({ days: [] })),
      getJSON('./public-status.json').catch(() => ({ state: 'current' }))
    ]);
    const snapshotDate = todayISO();
    state.publicStatus = publicStatus || { state: 'current' };
    if (state.publicStatus.state !== 'refresh_failed' &&
        (data.asOf !== snapshotDate || data.works.some((w) => (w.sources || []).some((src) => src.checkedAt !== snapshotDate)))) {
      throw new Error('Aaj ke public facts verify nahi hue, isliye ideas nahi dikhaye gaye.');
    }
    state.data = data;
    state.pool = pool.items;
    state.hist = hist && hist.days ? hist : { days: [] };
    if (state.publicStatus.state === 'refresh_failed') {
      const previous = await getJSON('./today.json').catch(() => null);
      state.day = (previous && previous.day) || { date: state.publicStatus.previousReportDate || snapshotDate, n: 0, ideas: [], gaps: [], push: [], programs: [], focus: null, remaining: 0, exhausted: false };
    } else {
      /* If the daily job already wrote today's set, show exactly that - the same set the
         morning report carries. Otherwise compute it only from today's verified facts. */
      let committed = null;
      for (let attempt = 0; attempt < 2 && !committed; attempt++) {
        try {
          const tj = await getJSON('./today.json');
          if (tj && tj.day && tj.day.date === todayISO()) committed = tj.day;
        } catch (e) {
          if (attempt === 0) await new Promise((r) => setTimeout(r, 900));
        }
      }
      state.day = committed || todaysDay();
      if (committed) { write(LS.cached, { date: committed.date, day: committed }); rememberToday(committed); }
    }
    $('#t-today').onclick = () => setTab('today');
    $('#t-hist').onclick = () => setTab('hist');
    $('#t-prompt').onclick = () => setTab('prompt');
    render();
  } catch (e) {
    $('#app').innerHTML = '<div class="err">Data load nahi hua (' + esc(e.message) + ').<br><br>' +
      '<button class="btn" onclick="location.reload()">Dobara try karo</button></div>';
  }
}
boot();
