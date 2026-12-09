import fs from 'node:fs';
import path from 'node:path';

const UNI_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated/universities.json'
);

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const WIKI_UA = 'TFUnionsCampusBannerBot/1.0 (https://tfunions.org)';

const REJECT_BANNER_RE =
  /\.svg(?:\?|$)|logo|seal|coat_of_arms|coat-of-arms|coat\.|arms|crest|emblem|flag_of_|commons-logo|wiki_letter|ambox_|placeholder|spacer|1x1|favicon|apple-touch-icon|google\.com\/s2\/favicons|gstatic\.com|map\b|location|locator|icon/i;

function normalizeTitle(name) {
  return String(name || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim();
}

async function resolveCommonsImages(fileTitles) {
  const unique = [...new Set(fileTitles.filter(Boolean))];
  const out = new Map();
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    try {
      const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
        batch.join('|')
      )}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1400&format=json`;
      const r = await fetch(apiUrl, {
        signal: AbortSignal.timeout(15000),
        headers: { 'User-Agent': WIKI_UA },
      });
      if (!r.ok) continue;
      const d = await r.json();
      const normMap = new Map();
      for (const n of d.query?.normalized || []) normMap.set(n.to, n.from);
      for (const p of Object.values(d.query?.pages || {})) {
        const info = p.imageinfo?.[0];
        if (!info?.url) continue;
        if (REJECT_BANNER_RE.test(info.url) || REJECT_BANNER_RE.test(p.title)) continue;
        const w = info.width || 0;
        const h = info.height || 0;
        if (w < 600 || h <= 0 || w < h) continue;
        const directUrl = info.thumburl || info.url;
        out.set(p.title, directUrl);
        if (normMap.has(p.title)) out.set(normMap.get(p.title), directUrl);
      }
    } catch {}
  }
  return out;
}

// 1. Query Wikipedia in batches of 40 titles -> collect pageimage + wikibase QID
const unis = JSON.parse(fs.readFileSync(UNI_PATH, 'utf8'));
const qidByUniId = new Map();
const wikiLeadByUniId = new Map();
const wikiImagesByUniId = new Map();

for (let i = 0; i < unis.length; i += 40) {
  const chunk = unis.slice(i, i + 40);
  const titles = chunk.map((u) => normalizeTitle(u.name));
  const url =
    'https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=pageprops|pageimages|images&ppprop=wikibase_item&piprop=thumbnail|original&pithumbsize=1400&imlimit=10&format=json&titles=' +
    encodeURIComponent(titles.join('|'));
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': WIKI_UA } });
    if (!r.ok) continue;
    const d = await r.json();
    const normMap = new Map();
    for (const n of d.query?.normalized || []) normMap.set(n.from, n.to);
    const redirMap = new Map();
    for (const rd of d.query?.redirects || []) redirMap.set(rd.from, rd.to);

    const byTitle = new Map();
    for (const pg of Object.values(d.query?.pages || {})) {
      byTitle.set(pg.title, pg);
    }

    for (let j = 0; j < chunk.length; j++) {
      const u = chunk[j];
      let t = normMap.get(titles[j]) || titles[j];
      t = redirMap.get(t) || t;
      const pg = byTitle.get(t);
      if (!pg || pg.missing !== undefined) continue;
      const qid = pg.pageprops?.wikibase_item;
      if (qid) qidByUniId.set(u.uniId, qid);

      const lead = pg.thumbnail || pg.original;
      if (lead?.source && !REJECT_BANNER_RE.test(lead.source) && (lead.width || 0) >= 600 && (lead.width || 0) >= (lead.height || 9999)) {
        wikiLeadByUniId.set(u.uniId, lead.source);
      }
      const imgs = (pg.images || [])
        .map((x) => x.title)
        .filter((fn) => fn && /\.(jpe?g|png|webp)$/i.test(fn) && !REJECT_BANNER_RE.test(fn));
      if (imgs.length) wikiImagesByUniId.set(u.uniId, imgs[0]);
    }
  } catch {}
}
console.log('Wiki QIDs found:', qidByUniId.size, '| Lead campus photos:', wikiLeadByUniId.size, '| Alt wiki image files:', wikiImagesByUniId.size);

// 2. Fetch Wikidata claims (P4291 panoramic view, P18 image) via wbgetentities (50 QIDs per call)
const qids = [...new Set(qidByUniId.values())];
const fileByQid = new Map();
for (let i = 0; i < qids.length; i += 50) {
  const batch = qids.slice(i, i + 50);
  try {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch.join('|')}&props=claims&format=json`;
    const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': WIKI_UA } });
    if (!r.ok) continue;
    const d = await r.json();
    for (const [qid, ent] of Object.entries(d.entities || {})) {
      const p4291 = ent.claims?.P4291?.[0]?.mainsnak?.datavalue?.value;
      const p18 = ent.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      const picked = [p4291, p18].find((fn) => fn && /\.(jpe?g|png|webp)$/i.test(fn) && !REJECT_BANNER_RE.test(fn));
      if (picked) fileByQid.set(qid, 'File:' + picked);
    }
  } catch {}
}
console.log('Wikidata entity campus files found:', fileByQid.size);

// 3. Resolve Commons filenames (Wikidata files + fallback Wikipedia article files) to direct CDN URLs
const filesToResolve = [...fileByQid.values(), ...wikiImagesByUniId.values()];
const resolvedUrls = await resolveCommonsImages(filesToResolve);
console.log('Commons CDN URLs resolved:', resolvedUrls.size);

let assignedWiki = 0;
const needOg = [];
for (const u of unis) {
  const qid = qidByUniId.get(u.uniId);
  const wdFile = qid ? fileByQid.get(qid) : null;
  const wdUrl = wdFile ? resolvedUrls.get(wdFile) : null;
  const leadUrl = wikiLeadByUniId.get(u.uniId);
  const altFile = wikiImagesByUniId.get(u.uniId);
  const altUrl = altFile ? resolvedUrls.get(altFile) : null;

  const chosen = wdUrl || leadUrl || altUrl || null;
  if (chosen) {
    u.banner_url = chosen;
    assignedWiki++;
  } else {
    needOg.push(u);
  }
}
console.log('Assigned via Wiki/Wikidata/Commons:', assignedWiki, '| Remaining for og:image:', needOg.length);

// 4. Safe official site og:image fallback for remaining universities
async function fetchOgSafe(siteUrl) {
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
    const m =
      /<meta[^>]+(?:property|name)=["'](?:og|twitter):image["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og|twitter):image["']/i.exec(html);
    if (!m) return null;
    const abs = new URL(m[1].trim(), r.url).href;
    if (!/^https?:\/\//i.test(abs) || REJECT_BANNER_RE.test(abs)) return null;
    return abs;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let idx = 0;
let assignedOg = 0;
async function worker() {
  while (idx < needOg.length) {
    const u = needOg[idx++];
    const og = await fetchOgSafe(u.website);
    if (og) {
      u.banner_url = og;
      assignedOg++;
    }
  }
}
await Promise.all(Array.from({ length: 24 }, () => worker()));
console.log('Assigned via official og:image:', assignedOg);

fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2) + '\n', 'utf8');

const totalHas = unis.filter((u) => Boolean(u.banner_url)).length;
console.log('=== BANNER FETCH COMPLETE ===');
console.log('Total unis:', unis.length, '| Have banner_url:', totalHas, `(${((totalHas / unis.length) * 100).toFixed(1)}%)`);
for (const id of [1, 2, 3, 4, 100]) {
  const u = unis.find((x) => x.uniId === id);
  console.log(id, u?.name, '->', u?.banner_url || 'NONE');
}
