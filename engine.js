/* Roz ka Idea Engine - selection logic. Pure functions, no DOM, no network.
   Used by app.js in the browser and by daily.mjs in Node. */

export const START_DATE = '2026-12-17';

function hashStr(s) {
  var h = 2166136261;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function dayNumber(dateISO) {
  var a = Date.parse(dateISO + 'T00:00:00Z');
  var b = Date.parse(START_DATE + 'T00:00:00Z');
  return Math.floor((a - b) / 86400000) + 1;
}

/* Strongest hand-picked items first, then a stable per-day shuffle. */
function byScore(list, dateISO) {
  return list.slice().sort(function (x, y) {
    var px = (x.p == null ? 5 : x.p), py = (y.p == null ? 5 : y.p);
    if (px !== py) return px - py;
    var sx = hashStr(x.id + '|' + dateISO), sy = hashStr(y.id + '|' + dateISO);
    return sx - sy || (x.id < y.id ? -1 : 1);
  });
}

function pick(cands, n, usedIds, usedWorks, out) {
  var picked = [];
  for (var i = 0; i < cands.length && picked.length < n; i++) {
    if (usedWorks[cands[i].work]) continue;
    picked.push(cands[i]); usedWorks[cands[i].work] = true;
  }
  for (var j = 0; j < cands.length && picked.length < n; j++) {
    if (picked.indexOf(cands[j]) === -1) picked.push(cands[j]);
  }
  for (var k = 0; k < picked.length; k++) { out.push(picked[k]); usedIds[picked[k].id] = true; }
  return picked;
}

function take(pool, type, n, dateISO, usedIds, usedWorks) {
  var cands = byScore(pool.filter(function (it) { return it.type === type && !usedIds[it.id]; }), dateISO);
  return pick(cands, n, usedIds, usedWorks, []);
}

function takeAny(pool, n, dateISO, usedIds, usedWorks) {
  var cands = byScore(pool.filter(function (it) { return !usedIds[it.id]; }), dateISO);
  return pick(cands, n, usedIds, usedWorks, []);
}

/* Build one day's set. Deterministic for a date given the same data, pool and usedIds. */
export function buildDay(data, pool, dateISO, usedIds) {
  usedIds = usedIds || {};
  var works = {};
  data.works.forEach(function (w) { works[w.id] = w; });

  var usedWorks = {};
  var ideas = take(pool, 'idea', 3, dateISO, usedIds, usedWorks);
  var gaps = take(pool, 'gap', 1, dateISO, usedIds, usedWorks);
  var push = take(pool, 'push', 1, dateISO, usedIds, usedWorks);
  var programs = take(pool, 'program', 1, dateISO, usedIds, {});   // a program may serve a work already used today

  /* A type can run dry before the others; top the day up rather than showing a thin page. */
  var total = ideas.length + gaps.length + push.length + programs.length;
  if (total > 0 && total < 5) {
    ideas = ideas.concat(takeAny(pool, 5 - total, dateISO, usedIds, usedWorks));
  }

  var exhausted = total === 0;
  if (exhausted) {
    /* Nothing unused left: bring back the strongest items rather than inventing filler. */
    ideas = pool.filter(function (it) { return it.p === 1; }).slice(0, 3);
  }

  var remaining = pool.filter(function (it) { return !usedIds[it.id]; }).length;

  var focus = null;
  var problemGap = gaps.filter(function (g) { return works[g.work] && works[g.work].status === 'problem'; })[0];
  if (problemGap) focus = problemGap;
  else if (gaps.length) focus = gaps[0];
  else if (ideas.length) focus = ideas[0];

  return {
    date: dateISO,
    n: dayNumber(dateISO),
    dataAsOf: data.asOf,
    ideas: ideas,
    gaps: gaps,
    push: push,
    programs: programs,
    focus: focus ? { id: focus.id, work: focus.work, title: focus.title, text: focus.do || focus.title } : null,
    remaining: remaining,
    exhausted: exhausted
  };
}

/* The ready-to-paste prompt for any free AI chat. Built from his real project state. */
export function buildPrompt(data, dateISO) {
  var lines = [];
  lines.push('Tu Mohd Zama ka idea engine hai. Wo 18 saal ka hai, Class 10, Android phone 3GB RAM, 1GB/din data, paisa nahi. Uske asli kaam ye hain:');
  data.works.forEach(function (w, i) {
    var p = (w.pending && w.pending[0]) ? (' | khula: ' + w.pending[0]) : '';
    lines.push((i + 1) + '. ' + w.name + ' (' + w.status + ') - ' + w.line + p);
  });
  lines.push('');
  lines.push('Aaj ' + dateISO + ' ke liye ye de:');
  lines.push('1) 3 naye ideas - har ek me: kaam ka naam, kya karna hai, kyun useful hai, kitna time lagega. Aise ideas jo wo aaj ya is hafte kar sake, bina paise ke.');
  lines.push('2) 1 kami - kahan kuch chhoot raha hai aur uska seedha fix.');
  lines.push('3) 1 cheez jo chal rahi hai aur usko zyada push karni chahiye.');
  lines.push('4) 1 naya program ka idea - aur uske teen saath: kis problem ka hal, kharcha kitna (₹0 kaise), is hafte wo use karega ya nahi.');
  lines.push('Rules: Roman Hindi, chhote vakya, generic gyaan nahi, sirf uske upar wale kaam se juda. Jo cheez pehle hi ho chuki hai wo mat likh.');
  return lines.join('\n');
}
