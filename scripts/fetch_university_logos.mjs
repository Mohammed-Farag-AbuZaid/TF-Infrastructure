import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const UNI_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated/universities.json'
);

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const WIKI_UA = 'TFUnionsUniversityLogoBot/1.0 (https://tfunions.org)';

const REJECT_IMG_RE =
  /hero|banner|photo|campus|student|people|slide|headshot|avatar|building|quad|library|flag_of_|commons-logo|wiki_letter|ambox_|placeholder|spacer|1x1|google\.com\/s2\/favicons|gstatic\.com/i;

function normalizeHost(rawUrl) {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function normalizeName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|of|and|for|in|at)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function getImageDimensions(buf, contentType) {
  const ct = (contentType || '').toLowerCase();
  if (ct.includes('svg')) {
    const head = buf.subarray(0, 1024).toString('utf8');
    if (head.includes('<svg')) return { width: 256, height: 256, isSvg: true };
    return null;
  }
  if (
    buf.length >= 24 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), isPng: true };
  }
  if (
    buf.length >= 10 &&
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46
  ) {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  if (
    buf.length >= 30 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X' && buf.length >= 30) {
      return {
        width: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
        height: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
      };
    }
    if (chunk === 'VP8 ' && buf.length >= 30) {
      return {
        width: buf.readUInt16LE(26) & 0x3fff,
        height: buf.readUInt16LE(28) & 0x3fff,
      };
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const b = buf.readUInt32LE(21);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        return {
          height: buf.readUInt16BE(i + 5),
          width: buf.readUInt16BE(i + 7),
        };
      }
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      const segLen = buf.readUInt16BE(i + 2);
      if (segLen < 2) break;
      i += 2 + segLen;
    }
  }
  if (
    buf.length >= 14 &&
    buf[0] === 0 &&
    buf[1] === 0 &&
    buf[2] === 1 &&
    buf[3] === 0
  ) {
    const count = buf.readUInt16LE(4);
    let maxW = 0;
    let maxH = 0;
    for (let k = 0; k < Math.min(count, 10); k++) {
      const off = 6 + k * 16;
      if (off + 4 >= buf.length) break;
      const w = buf[off] === 0 ? 256 : buf[off];
      const h = buf[off + 1] === 0 ? 256 : buf[off + 1];
      if (w >= maxW) {
        maxW = w;
        maxH = h;
      }
    }
    if (maxW > 0) return { width: maxW, height: maxH };
  }
  return null;
}

function isWhiteOnlySvg(svgText) {
  if (!svgText) return false;
  const hasWhite = /(#fff(?:fff)?\b|white\b|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\))/i.test(svgText);
  if (!hasWhite) return false;
  const stripped = svgText.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?xml[\s\S]*?\?>/gi, '');
  const colorMatches = [
    ...stripped.matchAll(/(?:fill|stroke|stop-color)\s*[:=]\s*["']?\s*(#[0-9a-f]{3,8}|rgb\([^)]+\)|[a-z]+)/gi),
  ].map((m) => m[1].toLowerCase().trim());
  const nonWhite = colorMatches.filter(
    (c) =>
      c !== 'none' &&
      c !== 'transparent' &&
      c !== 'inherit' &&
      c !== '#fff' &&
      c !== '#ffffff' &&
      c !== 'white' &&
      !/^rgb\(\s*255\s*,\s*255\s*,\s*255\s*\)$/.test(c)
  );
  const rootFill = stripped.match(/<svg[^>]*\sfill=["']([^"']+)["']/i)?.[1]?.toLowerCase();
  if (nonWhite.length === 0) {
    const shapes = [...stripped.matchAll(/<(?:path|circle|rect|polygon|polyline|ellipse|text)\b[^>]*>/gi)].map((m) => m[0]);
    const uncolored = shapes.some((s) => !/(?:fill|stroke)\s*[:=]/i.test(s));
    if (rootFill && (rootFill === '#fff' || rootFill === '#ffffff' || rootFill === 'white')) return true;
    if (!uncolored && shapes.length > 0) return true;
  }
  return false;
}

function isWhiteOnlyPng(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return false;
  let off = 8, w = 0, h = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      bitDepth = data[8]; colorType = data[9];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 4) || w * h > 2500 * 2500) return false;
  const bpp = colorType === 6 ? 4 : 2;
  let raw;
  try { raw = zlib.inflateSync(Buffer.concat(idat)); } catch { return false; }
  const stride = w * bpp;
  if (raw.length < h * (stride + 1)) return false;
  const recon = Buffer.alloc(h * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  let pos = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[pos++];
    for (let x = 0; x < stride; x++) {
      const v = raw[pos++];
      const a = x >= bpp ? recon[y * stride + x - bpp] : 0;
      const b = y > 0 ? recon[(y - 1) * stride + x] : 0;
      const c = (x >= bpp && y > 0) ? recon[(y - 1) * stride + x - bpp] : 0;
      let out = v;
      if (f === 1) out = (v + a) & 0xff;
      else if (f === 2) out = (v + b) & 0xff;
      else if (f === 3) out = (v + ((a + b) >> 1)) & 0xff;
      else if (f === 4) out = (v + paeth(a, b, c)) & 0xff;
      recon[y * stride + x] = out;
    }
  }
  let vis = 0, dark = 0, light = 0;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const i = y * stride + x * bpp;
      const r = recon[i], g = colorType === 6 ? recon[i + 1] : r, b = colorType === 6 ? recon[i + 2] : r;
      const a = colorType === 6 ? recon[i + 3] : recon[i + 1];
      if (a > 30) {
        vis++;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < 210) dark++; else light++;
      }
    }
  }
  return vis > 0 && dark / vis < 0.05 && light / vis > 0.75;
}

async function fetchWikidataMap() {
  const q = `SELECT ?item ?itemLabel ?site ?logo ?seal ?arms WHERE {
    VALUES ?inst { wd:Q3918 wd:Q875538 wd:Q902104 wd:Q38723 wd:Q1371037 wd:Q15936437 wd:Q2385804 wd:Q189004 wd:Q494230 wd:Q1365560 wd:Q62078547 wd:Q4671277 wd:Q1321960 wd:Q23002054 wd:Q23002039 wd:Q1774898 wd:Q2467461 wd:Q31855 wd:Q3354859 }
    ?item wdt:P31 ?inst .
    ?item wdt:P856 ?site .
    { ?item wdt:P154 ?logo } UNION { ?item wdt:P158 ?seal } UNION { ?item wdt:P94 ?arms }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  } LIMIT 40000`;
  const u = 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q);
  const r = await fetch(u, {
    signal: AbortSignal.timeout(45000),
    headers: { 'User-Agent': WIKI_UA, Accept: 'application/sparql-results+json' },
  });
  if (!r.ok) throw new Error(`Wikidata SPARQL HTTP ${r.status}`);
  const data = await r.json();
  const byHost = new Map();
  const byName = new Map();

  const extractFileTitle = (specialUri) => {
    if (!specialUri) return null;
    try {
      const m = specialUri.match(/Special:FilePath\/(.+)$/i);
      if (!m) return null;
      return 'File:' + decodeURIComponent(m[1]).replace(/_/g, ' ');
    } catch {
      return null;
    }
  };

  const scoreTitle = (t, prio) => {
    if (!t) return -1;
    const isSvg = /\.svg$/i.test(t) ? 10 : 0;
    const isGoodRaster = /\.(png|webp)$/i.test(t) ? 5 : /\.(jpe?g)$/i.test(t) ? 2 : 0;
    if (isSvg + isGoodRaster === 0) return -1;
    return prio * 20 + isSvg + isGoodRaster;
  };

  for (const b of data.results?.bindings || []) {
    const logoT = extractFileTitle(b.logo?.value);
    const sealT = extractFileTitle(b.seal?.value);
    const armsT = extractFileTitle(b.arms?.value);
    const cands = [
      { title: logoT, score: scoreTitle(logoT, 3) },
      { title: sealT, score: scoreTitle(sealT, 2) },
      { title: armsT, score: scoreTitle(armsT, 1) },
    ].filter((c) => c.score > 0);
    if (!cands.length) continue;
    cands.sort((a, b2) => b2.score - a.score);
    const best = cands[0];

    const host = normalizeHost(b.site?.value);
    if (host) {
      const prev = byHost.get(host);
      if (!prev || best.score > prev.score) byHost.set(host, best);
    }
    const nm = normalizeName(b.itemLabel?.value);
    if (nm) {
      const prev = byName.get(nm);
      if (!prev || best.score > prev.score) byName.set(nm, best);
    }
  }
  return { byHost, byName };
}

async function resolveCommonsUrls(fileTitles) {
  const unique = [...new Set(fileTitles.filter(Boolean))];
  const resolved = new Map();
  const BATCH = 50;
  for (let i = 0; i < unique.length; i += BATCH) {
    const batch = unique.slice(i, i + BATCH);
    try {
      const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
        batch.join('|')
      )}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=256&format=json`;
      const r = await fetch(apiUrl, {
        signal: AbortSignal.timeout(15000),
        headers: { 'User-Agent': WIKI_UA },
      });
      if (!r.ok) continue;
      const d = await r.json();
      const normMap = new Map();
      for (const n of d.query?.normalized || []) {
        normMap.set(n.to, n.from);
      }
      for (const p of Object.values(d.query?.pages || {})) {
        const info = p.imageinfo?.[0];
        if (!info?.url) continue;
        const isSvg = /\.svg(\?|$)/i.test(info.url) || (info.mime || '').includes('svg');
        const directUrl = isSvg ? info.url : info.thumburl || info.url;
        resolved.set(p.title, directUrl);
        if (normMap.has(p.title)) resolved.set(normMap.get(p.title), directUrl);
      }
    } catch {}
  }
  return resolved;
}

async function resolveEnwikiBatchLogos(unisList) {
  const BATCH = 40;
  const imgTitleByUniId = new Map();
  for (let i = 0; i < unisList.length; i += BATCH) {
    const chunk = unisList.slice(i, i + BATCH);
    const titleToUni = new Map();
    const titles = [];
    for (const u of chunk) {
      const clean = u.name.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
      titleToUni.set(clean.toLowerCase(), u);
      titles.push(clean);
    }
    try {
      const apiUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
        titles.join('|')
      )}&redirects=1&prop=images&imlimit=20&format=json`;
      const r = await fetch(apiUrl, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': WIKI_UA } });
      if (!r.ok) continue;
      const d = await r.json();
      const aliasMap = new Map();
      for (const n of d.query?.normalized || []) aliasMap.set(n.to.toLowerCase(), n.from.toLowerCase());
      for (const rd of d.query?.redirects || []) aliasMap.set(rd.to.toLowerCase(), rd.from.toLowerCase());
      for (const p of Object.values(d.query?.pages || {})) {
        if (p.missing !== undefined || !p.images?.length) continue;
        const tLow = (p.title || '').toLowerCase();
        const uni = titleToUni.get(tLow) || titleToUni.get(aliasMap.get(tLow) || '') || null;
        if (!uni) continue;
        const logoImg = p.images
          .map((x) => x.title)
          .filter((t) => /\.(svg|png|webp)$/i.test(t) && !/commons-logo|wiki|ambox|oojs|edit-|question_book|flag_of|location|locator|map|crystal_clear/i.test(t))
          .sort((a, b) => {
            const sa = (/logo|seal|wordmark|crest|arms|emblem/i.test(a) ? 20 : 0) + (/\.svg$/i.test(a) ? 10 : 0);
            const sb = (/logo|seal|wordmark|crest|arms|emblem/i.test(b) ? 20 : 0) + (/\.svg$/i.test(b) ? 10 : 0);
            return sb - sa;
          })[0];
        if (logoImg && /logo|seal|wordmark|crest|arms|emblem/i.test(logoImg)) {
          imgTitleByUniId.set(uni.uniId, logoImg);
        }
      }
    } catch {}
  }
  const uniqueImgTitles = [...new Set(imgTitleByUniId.values())];
  const resolved = new Map();
  const IMG_BATCH = 50;
  for (let i = 0; i < uniqueImgTitles.length; i += IMG_BATCH) {
    const batch = uniqueImgTitles.slice(i, i + IMG_BATCH);
    for (const host of ['en.wikipedia.org', 'commons.wikimedia.org']) {
      try {
        const apiUrl = `https://${host}/w/api.php?action=query&titles=${encodeURIComponent(
          batch.join('|')
        )}&prop=imageinfo&iiprop=url|mime&iiurlwidth=256&format=json`;
        const r = await fetch(apiUrl, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': WIKI_UA } });
        if (!r.ok) continue;
        const d = await r.json();
        const normMap = new Map();
        for (const n of d.query?.normalized || []) normMap.set(n.to, n.from);
        for (const p of Object.values(d.query?.pages || {})) {
          const info = p.imageinfo?.[0];
          if (!info?.url) continue;
          const isSvg = /\.svg(\?|$)/i.test(info.url) || (info.mime || '').includes('svg');
          const directUrl = isSvg ? info.url : info.thumburl || info.url;
          resolved.set(p.title, directUrl);
          if (normMap.has(p.title)) resolved.set(normMap.get(p.title), directUrl);
        }
      } catch {}
    }
  }
  const out = new Map();
  for (const [uniId, imgTitle] of imgTitleByUniId.entries()) {
    if (resolved.has(imgTitle)) out.set(uniId, resolved.get(imgTitle));
  }
  return out;
}

async function scrapeUniversityLogo(siteUrl) {
  if (!siteUrl) return null;
  let res, html;
  try {
    res = await fetch(siteUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('text/html')) return null;
    html = await res.text();
  } catch {
    return null;
  }
  const base = res.url;
  const cands = [];
  const push = (raw, priority) => {
    if (!raw || raw.startsWith('data:')) return;
    try {
      const abs = new URL(decodeHtml(raw.trim()), base).href;
      if (!REJECT_IMG_RE.test(abs)) cands.push({ url: abs, priority });
    } catch {}
  };

  let m;
  const linkRe = /<link\s+[^>]*>/gi;
  while ((m = linkRe.exec(html)) !== null) {
    const tag = m[0];
    const rel = tag.match(/rel\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() || '';
    const href = tag.match(/href\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    if (rel.includes('apple-touch-icon')) push(href, 1);
    else if (rel.includes('icon')) {
      const isSvg = /\.svg(\?|$)/i.test(href);
      const sz = Number(tag.match(/sizes\s*=\s*["'](\d+)x/i)?.[1] || 0);
      if (isSvg || sz >= 64) push(href, isSvg ? 1 : 2);
      else if (!/\.ico(\?|$)/i.test(href)) push(href, 4);
    }
  }

  const imgRe = /<img\s+[^>]*>/gi;
  while ((m = imgRe.exec(html)) !== null) {
    const tag = m[0];
    if (/(?:logo|crest|seal|emblem|brand|wordmark)/i.test(tag)) {
      const src = tag.match(/(?:src|data-src)\s*=\s*["']([^"']+)["']/i)?.[1];
      if (src) push(src, 3);
    }
  }

  cands.sort((a, b) => a.priority - b.priority);
  const seen = new Set();
  const topCands = [];
  for (const c of cands) {
    if (!seen.has(c.url)) {
      seen.add(c.url);
      topCands.push(c);
      if (topCands.length >= 3) break;
    }
  }
  for (const c of topCands) {
    try {
      const ir = await fetch(c.url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(4000),
        headers: { 'User-Agent': UA },
      });
      if (!ir.ok) continue;
      const corp = (ir.headers.get('cross-origin-resource-policy') || '').toLowerCase();
      if (corp === 'same-origin') continue;
      const ict = (ir.headers.get('content-type') || '').toLowerCase();
      if (!ict.startsWith('image/') && !/\.(svg|png|webp|jpe?g)(\?|$)/i.test(ir.url)) continue;
      const buf = Buffer.from(await ir.arrayBuffer());
      if (buf.length < 300) continue;
      const dims = getImageDimensions(buf, ict || ir.url);
      if (!dims) continue;
      if (!dims.isSvg && (dims.width < 48 || dims.height < 48)) continue;
      let darkBg = false;
      if (dims.isSvg) darkBg = isWhiteOnlySvg(buf.toString('utf8'));
      else if (dims.isPng) darkBg = isWhiteOnlyPng(buf);
      return { url: ir.url, darkBg };
    } catch {}
  }
  return null;
}

function scrapeWithDeadline(siteUrl) {
  return Promise.race([
    scrapeUniversityLogo(siteUrl).catch(() => null),
    new Promise((r) => setTimeout(() => r(null), 8500)),
  ]);
}

async function main() {
  const unis = JSON.parse(fs.readFileSync(UNI_PATH, 'utf8'));
  console.log(`Loaded ${unis.length} universities. Querying Wikidata SPARQL...`);

  const { byHost, byName } = await fetchWikidataMap();
  console.log(`Wikidata matched ${byHost.size} hosts and ${byName.size} names.`);

  const matchedTitleByUniId = new Map();
  const unmatched = [];
  for (const u of unis) {
    const h = normalizeHost(u.website);
    const hNoEdu = h;
    let hit = (h && byHost.get(h)) || null;
    if (!hit) {
      // Also try root domain (e.g. admissions.stanford.edu -> stanford.edu)
      const parts = h.split('.');
      if (parts.length > 2) {
        hit = byHost.get(parts.slice(-2).join('.')) || byHost.get(parts.slice(-3).join('.')) || null;
      }
    }
    if (!hit) {
      hit = byName.get(normalizeName(u.name)) || null;
    }
    if (hit) matchedTitleByUniId.set(u.uniId, hit.title);
    else unmatched.push(u);
  }

  console.log(`Tier 1 Wikidata matched: ${matchedTitleByUniId.size} / ${unis.length}; Unmatched: ${unmatched.length}`);
  const commonsUrlByTitle = await resolveCommonsUrls([...matchedTitleByUniId.values()]);
  console.log(`Resolved Commons direct URLs: ${commonsUrlByTitle.size}`);

  let tier1Count = 0;
  let tier15Count = 0;
  const needWikiOrScrape = [];
  for (const u of unis) {
    const title = matchedTitleByUniId.get(u.uniId);
    const resolved = title ? commonsUrlByTitle.get(title) : null;
    if (resolved) {
      u.logo_url = resolved;
      delete u.logo_bg;
      tier1Count++;
    } else {
      needWikiOrScrape.push(u);
    }
  }

  console.log(`Tier 1 applied: ${tier1Count}. Querying Wikipedia infobox logos for ${needWikiOrScrape.length} remaining...`);
  const enwikiMap = await resolveEnwikiBatchLogos(needWikiOrScrape);
  const needScrape = [];
  for (const u of needWikiOrScrape) {
    const wikiUrl = enwikiMap.get(u.uniId);
    if (wikiUrl) {
      u.logo_url = wikiUrl;
      delete u.logo_bg;
      tier15Count++;
    } else {
      needScrape.push(u);
    }
  }

  console.log(`Tier 1.5 Wikipedia applied: ${tier15Count}. Running Tier 2 website scrape on ${needScrape.length} universities...`);
  let idx = 0;
  let tier2Count = 0;
  let tier3Count = 0;
  let darkBgCount = 0;

  async function worker() {
    while (idx < needScrape.length) {
      const u = needScrape[idx++];
      try {
        const scraped = await scrapeWithDeadline(u.website);
        if (scraped) {
          u.logo_url = scraped.url;
          if (scraped.darkBg) {
            u.logo_bg = 'dark';
            darkBgCount++;
          } else {
            delete u.logo_bg;
          }
          tier2Count++;
        } else {
          const host = normalizeHost(u.website);
          u.logo_url = host
            ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=256`
            : '';
          delete u.logo_bg;
          tier3Count++;
        }
      } catch {
        const host = normalizeHost(u.website);
        u.logo_url = host
          ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=256`
          : '';
        delete u.logo_bg;
        tier3Count++;
      }
      if ((tier2Count + tier3Count) % 100 === 0) {
        console.log(`Progress: ${tier2Count + tier3Count}/${needScrape.length} (scraped OK: ${tier2Count}, fallback: ${tier3Count})`);
      }
    }
  }

  await Promise.all(Array.from({ length: 35 }, worker));

  fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2) + '\n', 'utf8');

  console.log('\n=== UNIVERSITY LOGOS SUMMARY ===');
  console.log({ total: unis.length, tier1_wikidata: tier1Count, tier15_wikipedia: tier15Count, tier2_site_scrape: tier2Count, tier3_favicon_fallback: tier3Count, darkBgCount });
  for (const sampleName of ['Massachusetts Institute of Technology', 'Imperial College London', 'University of Oxford', 'Harvard University', 'Stanford University', 'University of Cambridge', 'ETH Zurich']) {
    const m = unis.find((u) => u.name.includes(sampleName));
    if (m) console.log(`Sample [${m.name}] => ${m.logo_url}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
