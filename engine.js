/* Public-only idea selection. Every item must point to a fact and source in data.json. */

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

function byScore(list, dateISO) {
  return list.slice().sort(function (x, y) {
    var px = (x.p == null ? 5 : x.p), py = (y.p == null ? 5 : y.p);
    if (px !== py) return px - py;
    var sx = hashStr(x.id + '|' + dateISO), sy = hashStr(y.id + '|' + dateISO);
    return sx - sy || (x.id < y.id ? -1 : 1);
  });
}

/* A work and item must both resolve to a checked public source fact. */
export function publicPool(data, pool) {
  var works = {};
  (data.works || []).forEach(function (w) { works[w.id] = w; });
  return (pool || []).filter(function (it) {
    if (!it || it.type !== 'idea' || !it.id || !it.title || !it.do) return false;
    var work = works[it.work];
    if (!work || !Array.isArray(work.facts)) return false;
    return work.facts.some(function (fact) {
      return fact.id === it.factId && fact.source === it.source &&
        (work.sources || []).some(function (source) { return source.url === fact.source; });
    });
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

function take(pool, n, dateISO, usedIds, usedWorks) {
  var cands = byScore(pool.filter(function (it) { return !usedIds[it.id]; }), dateISO);
  return pick(cands, n, usedIds, usedWorks, []);
}

export function buildDay(data, pool, dateISO, usedIds) {
  usedIds = usedIds || {};
  pool = publicPool(data, pool);
  var usedWorks = {};
  var ideas = take(pool, 3, dateISO, usedIds, usedWorks);
  var remaining = pool.filter(function (it) { return !usedIds[it.id]; }).length;
  var focus = ideas[0] || null;
  return {
    date: dateISO, n: dayNumber(dateISO), dataAsOf: data.asOf, ideas: ideas,
    gaps: [], push: [], programs: [],
    focus: focus ? { id: focus.id, work: focus.work, title: focus.title, text: focus.do } : null,
    remaining: remaining, exhausted: pool.length === 0 || remaining === 0
  };
}

/* The copyable prompt receives only checked public facts, never profile or private status. */
export function buildPrompt(data, dateISO) {
  var lines = [];
  lines.push('In public projects ke liye Roman Hindi me seedhe, naye ideas do. Sirf neeche ke public facts par adharit raho.');
  lines.push('In facts ke bahar ki personal details, progress ya status mat jodo. Har idea ko neeche ke fact se jodo.');
  data.works.forEach(function (w, i) {
    lines.push((i + 1) + '. ' + w.name + ': ' + w.facts.map(function (f) { return f.text; }).join(' '));
  });
  lines.push('');
  lines.push('Aaj ' + dateISO + ' ke liye 3 alag ideas do: har ek me kya karna hai, kyun public fact se juda hai, aur andazi time.');
  lines.push('Koi kami, progress, personal preference, ya private haal assume mat karo.');
  return lines.join('\n');
}
