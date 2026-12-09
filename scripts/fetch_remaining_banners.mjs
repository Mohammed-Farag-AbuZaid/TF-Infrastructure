import fs from 'node:fs';
import path from 'node:path';

const UNI_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated/universities.json'
);
const WIKI_UA = 'TFUnionsCampusBannerBot/1.0 (https://tfunions.org)';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const REJECT_BANNER_RE =
  /\.svg(?:\?|$)|logo|seal|coat_of_arms|coat-of-arms|coat\.|arms|crest|emblem|flag_of_|commons-logo|wiki_letter|ambox_|placeholder|spacer|1x1|favicon|apple-touch-icon|google\.com\/s2\/favicons|gstatic\.com|\bmap\b|location|locator|portrait|headshot/i;

async function fetchJsonRetry(url, timeoutMs = 12000) {
  for (let a = 0; a < 2; a++) {
    try {
      const r = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'User-Agent': WIKI_UA },
      });
      if (r.ok) return await r.json();
    } catch {}
  }
  return null;
}

function getTitleCandidates(name) {
  const out = [];
  const raw = String(name || '').trim();
  const paren = /\(([^)]+)\)/.exec(raw)?.[1]?.trim();
  if (paren && paren.length >= 10 && !/merged/i.test(paren)) {
    out.push(paren);
  }
  const stripped = raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (stripped) out.push(stripped);
  if (/^the\s+/i.test(stripped)) out.push(stripped.replace(/^the\s+/i, '').trim());
  const beforeComma = stripped.split(',')[0].trim();
  if (beforeComma && beforeComma !== stripped) out.push(beforeComma);
  return [...new Set(out)];
}

async function resolveCommonsFiles(fileTitles) {
  const unique = [...new Set(fileTitles.filter(Boolean))];
  const resolved = new Map();
  for (let i = 0; i < unique.length; i += 25) {
    const batch = unique.slice(i, i + 25);
    const d = await fetchJsonRetry(
      `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
        batch.join('|')
      )}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1400&format=json`
    );
    if (!d) continue;
    const normMap = new Map();
    for (const n of d.query?.normalized || []) normMap.set(n.to, n.from);
    for (const p of Object.values(d.query?.pages || {})) {
      const info = p.imageinfo?.[0];
      if (!info?.url) continue;
      if (REJECT_BANNER_RE.test(info.url) || REJECT_BANNER_RE.test(p.title)) continue;
      if ((info.width || 0) < 500 || (info.height || 0) <= 0 || info.width < info.height) continue;
      const uOut = info.thumburl || info.url;
      resolved.set(p.title, uOut);
      if (normMap.has(p.title)) resolved.set(normMap.get(p.title), uOut);
    }
  }
  return resolved;
}

const unis = JSON.parse(fs.readFileSync(UNI_PATH, 'utf8'));
const missing = unis.filter((u) => !u.banner_url);
console.log('Missing banners to fetch:', missing.length);

// Pass A: Wikipedia exact/search lookup -> QID & lead/article images
const qidByUniId = new Map();
const directLeadByUniId = new Map();
const wikiAltFileByUniId = new Map();

let idxA = 0;
async function workerA() {
  while (idxA < missing.length) {
    const u = missing[idxA++];
    const cands = getTitleCandidates(u.name);
    let foundTitle = null;

    // 1. Try exact titles match first
    const exactUrl =
      'https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=pageprops|pageimages|images&ppprop=wikibase_item&piprop=thumbnail|original&pithumbsize=1400&imlimit=12&format=json&titles=' +
      encodeURIComponent(cands.join('|'));
    const d1 = await fetchJsonRetry(exactUrl);
    if (d1?.query?.pages) {
      for (const pg of Object.values(d1.query.pages)) {
        if (pg.missing !== undefined) continue;
        // Guard against sports leagues etc. matching short acronyms
        if (/league|championship|cup\b/i.test(pg.title) && !/college|university/i.test(pg.title)) continue;
        foundTitle = pg;
        break;
      }
    }

    // 2. Fallback: Wikipedia search API
    if (!foundTitle) {
      const q = `${cands[0]} university`;
      const sUrl =
        'https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=3&format=json&srsearch=' +
        encodeURIComponent(q);
      const ds = await fetchJsonRetry(sUrl);
      const topTitle = ds?.query?.search?.[0]?.title;
      if (topTitle) {
        const d2 = await fetchJsonRetry(
          'https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=pageprops|pageimages|images&ppprop=wikibase_item&piprop=thumbnail|original&pithumbsize=1400&imlimit=12&format=json&titles=' +
            encodeURIComponent(topTitle)
        );
        const pg2 = d2?.query?.pages ? Object.values(d2.query.pages)[0] : null;
        if (pg2 && pg2.missing === undefined) foundTitle = pg2;
      }
    }

    if (!foundTitle) continue;
    const qid = foundTitle.pageprops?.wikibase_item;
    if (qid) qidByUniId.set(u.uniId, qid);
    const lead = foundTitle.thumbnail || foundTitle.original;
    if (lead?.source && !REJECT_BANNER_RE.test(lead.source) && (lead.width || 0) >= 500 && (lead.width || 0) >= (lead.height || 9999)) {
      directLeadByUniId.set(u.uniId, lead.source);
    }
    const imgs = (foundTitle.images || [])
      .map((x) => x.title)
      .filter((fn) => fn && /\.(jpe?g|png|webp)$/i.test(fn) && !REJECT_BANNER_RE.test(fn));
    if (imgs.length) wikiAltFileByUniId.set(u.uniId, imgs[0]);
  }
}
await Promise.all(Array.from({ length: 12 }, () => workerA()));

// Fetch Wikidata claims (P4291 / P18) for all QIDs found
const qids = [...new Set(qidByUniId.values())];
const wdFileByQid = new Map();
for (let i = 0; i < qids.length; i += 40) {
  const batch = qids.slice(i, i + 40);
  const d = await fetchJsonRetry(
    `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch.join('|')}&props=claims&format=json`
  );
  if (!d?.entities) continue;
  for (const [qid, ent] of Object.entries(d.entities)) {
    const cands = [
      ...(ent.claims?.P4291 || []),
      ...(ent.claims?.P18 || []),
    ]
      .map((c) => c.mainsnak?.datavalue?.value)
      .filter((fn) => fn && /\.(jpe?g|png|webp)$/i.test(fn) && !REJECT_BANNER_RE.test(fn));
    if (cands.length) wdFileByQid.set(qid, 'File:' + cands[0]);
  }
}

const resolvedA = await resolveCommonsFiles([...wdFileByQid.values(), ...wikiAltFileByUniId.values()]);
let passACount = 0;
const stillMissingA = [];
for (const u of missing) {
  const qid = qidByUniId.get(u.uniId);
  const wdF = qid ? wdFileByQid.get(qid) : null;
  const hit = (wdF && resolvedA.get(wdF)) || directLeadByUniId.get(u.uniId) || resolvedA.get(wikiAltFileByUniId.get(u.uniId)) || null;
  if (hit) {
    u.banner_url = hit;
    passACount++;
  } else {
    stillMissingA.push(u);
  }
}
console.log('Pass A (Wiki Search + Wikidata):', passACount, '| Remaining:', stillMissingA.length);

// Pass B: Wikimedia Commons direct search for remaining
let passBCount = 0;
const stillMissingB = [];
let idxB = 0;
async function workerB() {
  while (idxB < stillMissingA.length) {
    const u = stillMissingA[idxB++];
    const q = getTitleCandidates(u.name)[0] || u.name;
    const url =
      'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1400&format=json&gsrsearch=' +
      encodeURIComponent(q);
    const d = await fetchJsonRetry(url);
    let chosen = null;
    if (d?.query?.pages) {
      for (const p of Object.values(d.query.pages)) {
        const info = p.imageinfo?.[0];
        if (!info?.url) continue;
        if (REJECT_BANNER_RE.test(info.url) || REJECT_BANNER_RE.test(p.title)) continue;
        if ((info.width || 0) < 500 || (info.height || 0) <= 0 || info.width < info.height) continue;
        chosen = info.thumburl || info.url;
        break;
      }
    }
    if (chosen) {
      u.banner_url = chosen;
      passBCount++;
    } else {
      stillMissingB.push(u);
    }
  }
}
await Promise.all(Array.from({ length: 10 }, () => workerB()));
console.log('Pass B (Commons Search):', passBCount, '| Remaining:', stillMissingB.length);

// Pass C: Official site og:image / hero fallback
async function fetchSiteBanner(siteUrl) {
  if (!siteUrl) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5500);
  try {
    const r = await fetch(siteUrl, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
    });
    if (!r.ok) return null;
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('text/html')) return null;
    const html = await r.text();
    const metaMatch =
      /<meta[^>]+(?:property|name)=["'](?:og|twitter):image["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og|twitter):image["']/i.exec(html);
    if (metaMatch) {
      const abs = new URL(metaMatch[1].trim(), r.url).href;
      if (/^https?:\/\//i.test(abs) && !REJECT_BANNER_RE.test(abs)) return abs;
    }
    const imgMatch = /<img[^>]+src=["']([^"']+(?:campus|hero|slider|banner|header|main|quad|university)[^"']*\.(?:jpg|jpeg|webp|png))["']/i.exec(html);
    if (imgMatch) {
      const abs = new URL(imgMatch[1].trim(), r.url).href;
      if (/^https?:\/\//i.test(abs) && !REJECT_BANNER_RE.test(abs)) return abs;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let passCCount = 0;
let idxC = 0;
async function workerC() {
  while (idxC < stillMissingB.length) {
    const u = stillMissingB[idxC++];
    const siteImg = await fetchSiteBanner(u.website);
    if (siteImg) {
      u.banner_url = siteImg;
      passCCount++;
    }
  }
}
await Promise.all(Array.from({ length: 16 }, () => workerC()));
console.log('Pass C (Site fallback):', passCCount);

fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2) + '\n', 'utf8');
const totalHas = unis.filter((u) => Boolean(u.banner_url)).length;
console.log('=== REMAINING BANNERS COMPLETE ===');
console.log('Total unis:', unis.length, '| Have banner_url:', totalHas, `(${((totalHas / unis.length) * 100).toFixed(1)}%)`);
for (const id of [9, 13, 17, 19, 25, 30, 31, 32, 52, 73]) {
  const u = unis.find((x) => x.uniId === id);
  console.log(id, u?.name, '->', u?.banner_url || 'NONE');
}
