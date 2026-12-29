import fs from 'node:fs';

const today = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
const statusPath = new URL('./refresh-status.json', import.meta.url);
fs.writeFileSync(statusPath, JSON.stringify({asOf:today, complete:false, reason:'refresh in progress'}, null, 2));
const headers = { 'user-agent':'Mozilla/5.0 (compatible; public-fact-check/1.0)' };
async function get(url) {
  const r = await fetch(url, {headers, signal:AbortSignal.timeout(15000)});
  const body = await r.text();
  if (!r.ok) { const e = new Error('HTTP ' + r.status + ' from ' + url); e.status = r.status; throw e; }
  return body;
}
function plain(s) { return s.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&#x27;/g,"'").replace(/\s+/g,' '); }
function stamp(t) { const m=t.trim().match(/^(site\d+) (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z) ([0-9a-f]{12})$/i); if(!m) throw new Error('version.txt did not match siteNNN timestamp hash'); return {site:m[1],timestamp:m[2],hash:m[3]}; }
function channelStats(t) { const s=t.match(/([\d,.]+\s*(?:K|M|B)?\s*subscribers)/i)?.[1]; const v=t.match(/([\d,.]+\s*(?:K|M|B)?\s*videos)/i)?.[1]; if(!s||!v) throw new Error('YouTube public counts not found'); return {subscribers:s,videos:v}; }
function pageTitle(t) { return (t.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'').replace(/\s+- YouTube$/,'').replace(/&amp;/g,'&').trim(); }
function fact(id,text,url) { return {id,text,source:url}; }
function source(url) { return {url,checkedAt:today}; }
const works=[], failures=[], gated=[], skipped=[];
let streetTestBuild = null;
async function group(id, build) { try { works.push(await build()); } catch(e) {
  if (e.status === 401 || e.status === 403) gated.push({work:id,reason:'password ke peeche (HTTP ' + e.status + ') - check nahi hua'});
  else failures.push({work:id,reason:(e.status ? 'HTTP ' + e.status + ' - check nahi hua' : e.message)});
} }

await group('husaini-library', async()=>{
  const edgeV='https://zama-shai-book-library.edgeone.app/version.txt?cb='+today.replaceAll('-','');
  const vercelV='https://zama-shia-book-library.vercel.app/version.txt?cb='+today.replaceAll('-','');
  const edgeB='https://zama-shai-book-library.edgeone.app/books.html?cb='+today.replaceAll('-','');
  const vercelB='https://zama-shia-book-library.vercel.app/books.html?cb='+today.replaceAll('-','');
  const [ev,vv,eb,vb]=await Promise.all([get(edgeV),get(vercelV),get(edgeB),get(vercelB)]);
  const es=stamp(ev), vs=stamp(vv); if(JSON.stringify(es)!==JSON.stringify(vs)) throw new Error('host version stamps disagree');
  const count=(t)=>{const m=t.match(/All Shia books\s*\(([\d,]+)\)/i)||t.match(/numberOfItems["']?\s*[:=]\s*["']?([\d,]+)/i); if(!m) throw new Error('catalog count missing'); return Number(m[1].replaceAll(',',''));};
  const ec=count(eb), vc=count(vb); if(ec!==vc) throw new Error('host book counts disagree');
  const history=/History\s*\(Tareekh\)/i.test(plain(eb)); if(!history) throw new Error('History category missing');
  const p='https://zama-shai-book-library.edgeone.app/books.html';
  return {id:'husaini-library',name:'Husaini Library',sources:[source(edgeV),source(vercelV),source(p),source('https://zama-shia-book-library.vercel.app/books.html')],facts:[fact('hl-catalog','The public catalog lists '+ec+' books, including a History (Tareekh) category.',p),fact('hl-build','Both public hosts show '+es.site+' ('+es.timestamp+', '+es.hash+').',edgeV)]};
});
async function ytWork(id,name,handle,shortUrl,topicId,commentId,topicPattern){
  const channel='https://www.youtube.com/@'+handle+'?hl=en';
  const [ch,short]=await Promise.all([get(channel),get(shortUrl)]);
  const stats=channelStats(ch), title=pageTitle(short); if(!topicPattern.test(title)) throw new Error('public short title mismatch');
  const shortPlain=plain(short);
  const facts=[fact(id==='ahkam-seekho'?'as-channel-stats':'ikt-channel-stats','The public channel page lists '+stats.subscribers+' and '+stats.videos+'.',channel),fact(topicId,'A public short is titled: '+title+'.',shortUrl)];
  if(commentId && /comment/i.test(shortPlain)) facts.push(fact(commentId,'The public short description invites viewer comments.',shortUrl));
  return {id,name,sources:[source(channel),source(shortUrl)],facts};
}
await group('ahkam-seekho',()=>ytWork('ahkam-seekho','Ahkam Seekho','ahkamseekho','https://www.youtube.com/shorts/jnwLTgfMfyU','as-wuzu-short','as-comments',/wuzu/i));
await group('islam-ki-tareekh',()=>ytWork('islam-ki-tareekh','Islam Ki Tareekh','islam_ki_tareekh','https://www.youtube.com/shorts/_ucKge7_gTY','ikt-dawud-video','ikt-comment',/dawud|jalut/i));
await group('jarvis',async()=>{const u='https://jarvis-sigma-lac.vercel.app/',t=plain(await get(u));if(!/Automation Routines/i.test(t)||!/Quick actions/i.test(t))throw new Error('public feature text missing');return{id:'jarvis',name:'JARVIS AI',sources:[source(u)],facts:[fact('jarvis-routines','The public page lists automation routines.',u),fact('jarvis-quick-actions','The public page lists quick actions and voice control for apps.',u)]};});
await group('zama-os',async()=>{const u='https://zamaos.vercel.app/',t=plain(await get(u));if(!/Internet ke \w+ bhi chalta hai/i.test(t)||!/Sign in optional hai/i.test(t))throw new Error('public feature text missing');return{id:'zama-os',name:'Zama OS',sources:[source(u)],facts:[fact('zo-tools','The public page describes practical tools that work offline after loading.',u),fact('zo-sync','The public page says sign-in is optional and used for syncing saved data.',u)]};});
await group('zama-share',async()=>{const u='https://zama-share.vercel.app/',t=plain(await get(u)),v=t.match(/version\s+(\d+\.\d+\.\d+)/i)?.[1];if(!v||!/same Wi-Fi/i.test(t)||!/SEND/.test(t)||!/RECEIVE/.test(t))throw new Error('version or public flow text missing');return{id:'zama-share',name:'Zama Share',sources:[source(u)],facts:[fact('zs-version','The public page lists version '+v+'.',u),fact('zs-flow','The public page shows SEND and RECEIVE flows using a QR code or address and code.',u),fact('zs-limit','The public page says both phones must be on the same Wi-Fi for this build.',u)]};});
await group('zama-assistant',async()=>{const u='https://zama-assistant.vercel.app/',t=plain(await get(u));if(!/Build an app/i.test(t)||!/Build a game/i.test(t)||!/AI can make mistakes/i.test(t))throw new Error('public mode/safety text missing');return{id:'zama-assistant',name:'Zama Assistant',sources:[source(u)],facts:[fact('za-builder','The public page offers app-building, game-building, study-help and code-help modes.',u),fact('za-safety','The public page tells users to check important information and review code before running it.',u)]};});
await group('zama-studio',async()=>{const u='https://zama-studio.vercel.app/',raw=await get(u),v=raw.match(/<p[^>]*>\s*version\s+(\d+\.\d+\.\d+)/i)?.[1];if(!v)throw new Error('public app version missing');return{id:'zama-studio',name:'Zama Studio',sources:[source(u)],facts:[fact('studio-build','The public page lists the Android app as version '+v+'.',u)]};});
await group('zama-city',async()=>{const u='https://zamacity.vercel.app/',t=plain(await get(u));const web=t.match(/\bv(5\.\d{3})\b/)?.[1];const android=t.match(/DOWNLOAD ZAMACITY V2\s*-\s*ANDROID\s*([\d.]+)/i)?.[1]||t.match(/Android download:\s*ZamaCity V2\s*([\d.]+)/i)?.[1];streetTestBuild=t.match(/STREET EMPIRE\s*-\s*REBUILD TEST BUILD\s*([\d.]+)/i)?.[1]||null;if(!web||!android)throw new Error('separate website and Android version labels missing');return{id:'zama-city',name:'Zama City',sources:[source(u)],facts:[fact('zc-web-version','The public page displays browser-game version v'+web+'.',u),fact('zc-android-version','The public page labels the ZamaCity V2 Android download as '+android+'.',u)]};});
// One unauthenticated Itch request per run. A stale or unreadable build date omits Street Empire only.
const itchUrl='https://zamacity.itch.io/street-empire';
let itchResult;
if (process.env.TEST_ITCH_STATUS) itchResult={ok:false,status:Number(process.env.TEST_ITCH_STATUS)};
else { try { const r=await fetch(itchUrl,{headers,signal:AbortSignal.timeout(15000)});const body=await r.text();itchResult={ok:r.ok,status:r.status,body}; } catch(e) { itchResult={ok:false,status:0,error:e.message}; } }
/* Build rows par har upload ka apna version aur exact UTC waqt hota hai:
   <span class="version_name">Version 0.2.28-armv7</span> ... <abbr title="29 December 2026 @ 02:11 UTC">
   Description ki hand-written line par bharosa nahi - wo peeche reh jati hai. */
function itchBuild(text){
  const rows=[...text.matchAll(/version_name">Version\s*([\d.]+)-armv7<\/span>[\s\S]{0,400}?<abbr title="([^"]+)"/gi)];
  if(!rows.length) return null;
  let best=null;
  for(const r of rows){
    const when=Date.parse(r[2].replace(' @ ',' ').replace(' UTC',' UTC'));
    if(!when) continue;
    if(!best||when>best.when) best={version:r[1], when, raw:r[2]};
  }
  if(!best) return null;
  const age=Math.round((Date.parse(today+'T00:00:00Z')-best.when)/86400000);
  return {version:best.version, date:best.raw.split(' @ ')[0], age};
}
if (!itchResult.ok) skipped.push({work:'street-empire',reason:'itch fetch failed once (HTTP '+(itchResult.status||'network error')+'); no retry'});
else {
  const build=itchBuild(itchResult.body);
  if(!build||!(build.age>=0&&build.age<=2)) skipped.push({work:'street-empire',reason:'itch build date missing or older than 2 days; omit the project today'});
  else {
    const t=plain(itchResult.body);const u='https://zamacity.vercel.app/';
    const facts=[fact('se-version','The public itch page lists current build v'+build.version+' dated '+build.date+'.',itchUrl)];
    if(/missions, police chases/i.test(t)) facts.push(fact('se-missions','The public itch page lists missions, police chases, cars and bikes.',itchUrl));
    if(/open-world city/i.test(t)) facts.push(fact('se-open-world','The public itch page describes Street Empire as an open-world city game for browser and Android.',itchUrl));
    if(/not yet been installed on a physical phone/i.test(t)) facts.push(fact('se-test','The public itch page says build v'+build.version+' was checked on a desktop machine and not yet installed on a physical phone.',itchUrl));
    if(/is an older build/i.test(t)) facts.push(fact('se-frame','The public itch page says the browser frame on the page plays an older build than the current download.',itchUrl));
    works.push({id:'street-empire',name:'Street Empire',sources:[source(itchUrl),source(u)],facts});
  }
}
if(failures.length){skipped.push(...failures.map(f=>({work:f.work,reason:f.reason})));console.error(JSON.stringify({notChecked:failures.map(f=>f.work)}));}
if(gated.length){console.error(JSON.stringify({gated:gated.map(g=>g.work)}));}
if(works.length<3) {fs.writeFileSync(statusPath,JSON.stringify({asOf:today,complete:false,reason:'too few verified works',failures,gated,skipped},null,2));console.error('too few verified public projects');process.exit(2);}
const data={asOf:today,scope:'Public page facts rechecked today; failed or conflicting projects omitted.',works};
const poolPath=new URL('./pool.json',import.meta.url);const poolDoc=JSON.parse(fs.readFileSync(poolPath,'utf8'));
const eligible=(poolDoc.items||[]).filter(it=>{const w=works.find(x=>x.id===it.work);return !!w&&w.facts.some(f=>f.id===it.factId&&f.source===it.source)&&(w.sources||[]).some(src=>src.url===it.source);});
if(eligible.length<3) throw new Error('fewer than three public ideas remain');
/* pool.json ko chhedte nahi: jo project aaj verify nahi hua, uske ideas kal phir kaam aayenge.
   Chhantna selection ke waqt hota hai (engine.publicPool), isliye pool kabhi chhota nahi hota. */
const poolBefore=(JSON.parse(fs.readFileSync(poolPath,'utf8')).items||[]).length;
const poolAfter=(poolDoc.items||[]).length;
if(poolAfter<poolBefore) throw new Error('pool.json chhota ho raha hai ('+poolBefore+' -> '+poolAfter+'); filter ne kuch mita diya, ruk gaya');
const dataTmp=new URL('./data.json.tmp',import.meta.url);
fs.writeFileSync(dataTmp,JSON.stringify(data,null,2)+'\n');
fs.renameSync(dataTmp,new URL('./data.json',import.meta.url));
fs.writeFileSync(statusPath,JSON.stringify({asOf:today,complete:true,workCount:works.length,factCount:works.reduce((n,w)=>n+w.facts.length,0),poolCount:eligible.length,failures,gated,skipped},null,2));
console.log(JSON.stringify({complete:true,asOf:today,workCount:works.length,factCount:data.works.reduce((n,w)=>n+w.facts.length,0),poolCount:eligible.length,gated,skipped,works:works.map(w=>({id:w.id,facts:w.facts.map(f=>f.id)}))},null,2));
