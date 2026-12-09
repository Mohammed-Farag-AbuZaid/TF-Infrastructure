import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const UNI_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated/universities.json'
);

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const WIKI_UA = 'TFUnionsUniversityLogoBot/1.0 (https://tfunions.org)';

const REJECT_IMG_RE =
  /hero|banner|photo|campus|student|people|slide|headshot|avatar|building|quad|library|flag_of_|commons-logo|wiki_letter|ambox_|placeholder|spacer|1x1|google\.com\/s2\/favicons|gstatic\.com/i;

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function fetchBuf(url, timeoutMs = 8000, headers = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': UA, ...headers },
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const buf = Buffer.from(await res.arrayBuffer());
    return { buf, ct, finalUrl: res.url };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function fetchText(url, timeoutMs = 8000, headers = {}) {
  const r = await fetchBuf(url, timeoutMs, headers);
  if (!r) return null;
  return { text: r.buf.toString('utf8'), ct: r.ct, finalUrl: r.finalUrl };
}

function isValidImage(res) {
  if (!res || !res.buf || res.buf.length < 150) return false;
  const ct = res.ct;
  if (ct.includes('text/html') || ct.includes('application/json')) return false;
  const b = res.buf;
  const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const isJpg = b[0] === 0xff && b[1] === 0xd8;
  const isGif = b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46;
  const isWebp = b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  const isIco = b[0] === 0x00 && b[1] === 0x00 && b[2] === 0x01 && b[3] === 0x00;
  const isSvg = ct.includes('svg') || b.subarray(0, 512).toString('utf8').includes('<svg');
  return isPng || isJpg || isGif || isWebp || isIco || isSvg;
}

async function findWikipediaLogo(name) {
  const q = encodeURIComponent(name);
  const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&srlimit=3&format=json`;
  const sr = await fetchText(searchUrl, 8000, { 'User-Agent': WIKI_UA });
  if (!sr) return null;
  let data;
  try {
    data = JSON.parse(sr.text);
  } catch {
    return null;
  }
  const hits = data?.query?.search || [];
  for (const hit of hits) {
    const title = hit.title;
    const propsUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageprops|images&imlimit=25&format=json`;
    const pr = await fetchText(propsUrl, 8000, { 'User-Agent': WIKI_UA });
    if (!pr) continue;
    let pd;
    try {
      pd = JSON.parse(pr.text);
    } catch {
      continue;
    }
    const pages = Object.values(pd?.query?.pages || {});
    const page = pages[0];
    if (!page) continue;

    // 1. Check Wikidata P154 (logo image)
    const qid = page.pageprops?.wikibase_item;
    if (qid) {
      const wdUrl = `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`;
      const wd = await fetchText(wdUrl, 8000, { 'User-Agent': WIKI_UA });
      if (wd) {
        try {
          const wdj = JSON.parse(wd.text);
          const claims = wdj?.entities?.[qid]?.claims;
          const p154 = claims?.P154?.[0]?.mainsnak?.datavalue?.value;
          const p94 = claims?.P94?.[0]?.mainsnak?.datavalue?.value;
          const fileTitle = p154 || p94;
          if (fileTitle) {
            const imgUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileTitle)}?width=400`;
            const check = await fetchBuf(imgUrl, 8000, { 'User-Agent': WIKI_UA });
            if (isValidImage(check)) return check.finalUrl || imgUrl;
          }
        } catch {}
      }
    }

    // 2. Fallback: look for File:...logo... in Wikipedia page images
    const imgs = (page.images || []).map((x) => x.title).filter((t) => /logo|seal|crest|emblem|arms/i.test(t) && !REJECT_IMG_RE.test(t));
    for (const imgTitle of imgs.slice(0, 3)) {
      const bare = imgTitle.replace(/^File:/i, '');
      const imgUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(bare)}?width=400`;
      const check = await fetchBuf(imgUrl, 8000, { 'User-Agent': WIKI_UA });
      if (isValidImage(check)) return check.finalUrl || imgUrl;
    }
  }
  return null;
}

async function findWebsiteLogo(website) {
  if (!website) return null;
  let base;
  try {
    base = new URL(website);
  } catch {
    return null;
  }

  const page = await fetchText(base.href, 7000);
  const candidates = [];

  if (page && page.text) {
    const html = page.text;
    const baseFinal = page.finalUrl || base.href;
    // Match <link rel="apple-touch-icon"...> or <link rel="icon"...>
    const linkRe = /<link\b[^>]*>/gi;
    let m;
    while ((m = linkRe.exec(html)) !== null) {
      const tag = m[0];
      const rel = /rel=["']([^"']+)["']/i.exec(tag)?.[1] || '';
      const href = /href=["']([^"']+)["']/i.exec(tag)?.[1] || '';
      if (!href) continue;
      if (/apple-touch-icon/i.test(rel)) candidates.push({ url: href, score: 100 });
      else if (/\bicon\b/i.test(rel)) candidates.push({ url: href, score: /\.svg/i.test(href) ? 95 : 70 });
    }
    // Match <img ...> with logo in src/alt/class/id
    const imgRe = /<img\b[^>]*>/gi;
    while ((m = imgRe.exec(html)) !== null) {
      const tag = m[0];
      const src = /(?:data-src|src)=["']([^"']+)["']/i.exec(tag)?.[1] || '';
      if (!src || src.startsWith('data:')) continue;
      const meta = `${src} ${/alt=["']([^"']+)["']/i.exec(tag)?.[1] || ''} ${/class=["']([^"']+)["']/i.exec(tag)?.[1] || ''} ${/id=["']([^"']+)["']/i.exec(tag)?.[1] || ''}`;
      if (/logo|brand|crest/i.test(meta) && !REJECT_IMG_RE.test(src)) {
        candidates.push({ url: src, score: 85 });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    for (const c of candidates.slice(0, 8)) {
      let abs;
      try {
        abs = new URL(c.url, baseFinal).href;
      } catch {
        continue;
      }
      if (REJECT_IMG_RE.test(abs)) continue;
      const check = await fetchBuf(abs, 6000);
      if (isValidImage(check) && check.buf.length >= 600) {
        return abs;
      }
    }
  }
  return null;
}

async function main() {
  const unis = JSON.parse(fs.readFileSync(UNI_PATH, 'utf8'));

  // Measure Google S2 generic globe hashes (both default & 256px)
  const dummyHashes = new Set();
  for (const sz of [16, 64, 128, 256]) {
    const r = await fetchBuf(`https://www.google.com/s2/favicons?domain=nonexistent-tf-check-99999.invalid&sz=${sz}`, 8000);
    if (r) dummyHashes.add(sha256(r.buf));
  }
  console.log('Google S2 generic globe hashes:', dummyHashes.size);

  const targets = unis.filter((u) => !u.logo_url || u.logo_url.includes('google.com/s2/favicons'));
  console.log('Target universities to inspect/upgrade:', targets.length);

  let upgraded = 0;
  let clearedGlobes = 0;
  let keptRealFavicons = 0;

  const CONCURRENCY = 12;
  let idx = 0;

  async function worker() {
    while (idx < targets.length) {
      const i = idx++;
      const u = targets[i];

      // Check if existing s2 favicon is a real icon or the generic globe
      let isGlobe = !u.logo_url;
      if (u.logo_url && u.logo_url.includes('google.com/s2/favicons')) {
        const cur = await fetchBuf(u.logo_url, 6000);
        if (!cur || !isValidImage(cur) || dummyHashes.has(sha256(cur.buf))) {
          isGlobe = true;
        }
      }

      // Try to find a real logo if it's a globe OR even if it's an s2 favicon (always better to have a real logo)
      let realLogo = await findWikipediaLogo(u.name);
      if (!realLogo) {
        realLogo = await findWebsiteLogo(u.website);
      }

      if (realLogo) {
        u.logo_url = realLogo;
        upgraded++;
      } else if (isGlobe) {
        u.logo_url = '';
        clearedGlobes++;
      } else {
        keptRealFavicons++;
      }

      if ((i + 1) % 30 === 0 || i + 1 === targets.length) {
        console.log(`Progress: ${i + 1}/${targets.length} | upgraded=${upgraded} clearedGlobes=${clearedGlobes} keptRealFavicons=${keptRealFavicons}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2) + '\n', 'utf8');
  console.log('DONE:', { upgraded, clearedGlobes, keptRealFavicons });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
