import fs from 'node:fs';
import path from 'node:path';

const UNI_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated/universities.json'
);

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const WIKI_UA = 'TFUnionsUniversityBannerBot/1.0 (https://tfunions.org)';

const REJECT_RE = /logo|seal|crest|emblem|arms|flag_of_|map|blank|placeholder|favicon|icon/i;

async function fetchJson(url, headers = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function fetchWikiBanner(name) {
  const sr = await fetchJson(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(name)}&srlimit=2&format=json`,
    { 'User-Agent': WIKI_UA }
  );
  const hits = sr?.query?.search || [];
  for (const h of hits) {
    const pr = await fetchJson(
      `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(h.title)}&prop=pageimages&piprop=original|thumbnail&pithumbsize=1400&format=json`,
      { 'User-Agent': WIKI_UA }
    );
    const page = Object.values(pr?.query?.pages || {})[0];
    const src = page?.thumbnail?.source || page?.original?.source;
    const w = page?.thumbnail?.width || page?.original?.width || 0;
    const hPx = page?.thumbnail?.height || page?.original?.height || 0;
    if (src && w >= 600 && w >= hPx * 0.9 && !REJECT_RE.test(src)) {
      return src;
    }
  }
  return null;
}

async function fetchOgBanner(website) {
  if (!website) return null;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(website, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': UA } });
    if (!res.ok) return null;
    const html = await res.text();
    const m =
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i.exec(html);
    if (!m?.[1]) return null;
    const abs = new URL(m[1], res.url).href;
    if (REJECT_RE.test(abs)) return null;
    const imgRes = await fetch(abs, { method: 'HEAD', headers: { 'User-Agent': UA } });
    if (!imgRes.ok) return null;
    const len = Number(imgRes.headers.get('content-length') || 0);
    if (len > 0 && len < 15000) return null;
    return abs;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  const unis = JSON.parse(fs.readFileSync(UNI_PATH, 'utf8'));
  const targets = unis.filter((u) => !u.banner_url);
  console.log('Missing banners:', targets.length);

  let found = 0;
  let idx = 0;
  const CONCURRENCY = 10;

  async function worker() {
    while (idx < targets.length) {
      const i = idx++;
      const u = targets[i];
      let b = await fetchWikiBanner(u.name);
      if (!b) b = await fetchOgBanner(u.website);
      if (b) {
        u.banner_url = b;
        found++;
      }
      if ((i + 1) % 30 === 0 || i + 1 === targets.length) {
        console.log(`Progress: ${i + 1}/${targets.length} | found=${found}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2) + '\n', 'utf8');
  console.log('DONE:', { totalMissing: targets.length, found });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
