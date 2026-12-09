import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const INFRA_ROOT = path.resolve(__dirname, '..', '..');
const NEWS_DATA = path.join(INFRA_ROOT, '05-web-portals/news-portal/src/data');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const GENERIC_FORM_HOSTS = ['docs.google.com', 'forms.gle', 'typeform.com', 'airtable.com', 'surveymonkey.com'];

function isGenericHost(host) {
  return GENERIC_FORM_HOSTS.some((g) => host === g || host.endsWith('.' + g));
}

function getHostname(urlStr) {
  try {
    return new URL(urlStr).hostname;
  } catch {
    return '';
  }
}

function isLowResUrl(urlStr) {
  const u = urlStr.toLowerCase();
  if (/\.ico(\?|$)/.test(u)) return true;
  if (/lh\d+\.googleusercontent\.com|drive\.google\.com/.test(u)) return true;
  if (/favicon[-_]?16|favicon[-_]?32|16x16|32x32|48x48|64x64|96x96/.test(u)) return true;
  if (/[?&](w|width|size|sz)=(16|24|32|48|64|96)\b/.test(u)) return true;
  return false;
}

function upgradeWpSizeParam(urlStr) {
  // WordPress / Jetpack icons sometimes append ?w=32 — strip tiny width constraints so full original image loads
  return urlStr.replace(/([?&])w=(?:16|24|32|48|64|96)(&|$)/gi, '$1w=512$2');
}

function pickCandidateUrls(item) {
  const raw = [
    item.official_website,
    item.verified_url,
    item.official_apply_or_dates_url,
  ].filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u));

  const nonForm = raw.filter((u) => !isGenericHost(getHostname(u)));
  return nonForm.length ? nonForm : raw;
}

function extractMetaImages(html, baseUrl) {
  const ogList = [];
  const touchIcons = [];
  const pageLogos = [];

  const metaRe = /<meta\s+[^>]*>/gi;
  let m;
  while ((m = metaRe.exec(html)) !== null) {
    const tag = m[0];
    const keyM = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i);
    const valM = tag.match(/content\s*=\s*["']([^"']+)["']/i);
    if (!keyM || !valM) continue;
    const key = keyM[1].toLowerCase();
    const val = valM[1].trim();
    if (key === 'og:image' || key === 'og:image:secure_url' || key === 'twitter:image' || key === 'twitter:image:src') {
      ogList.push({ raw: val, kind: 'og' });
    }
  }

  const linkRe = /<link\s+[^>]*>/gi;
  while ((m = linkRe.exec(html)) !== null) {
    const tag = m[0];
    const relM = tag.match(/rel\s*=\s*["']([^"']+)["']/i);
    const hrefM = tag.match(/href\s*=\s*["']([^"']+)["']/i);
    if (!relM || !hrefM) continue;
    const rel = relM[1].toLowerCase();
    if (rel.includes('apple-touch-icon')) {
      const szM = tag.match(/sizes\s*=\s*["'](\d+)x\d+["']/i);
      const sz = szM ? Number(szM[1]) : 180;
      if (sz >= 120) touchIcons.push({ raw: hrefM[1].trim(), kind: 'logo' });
    } else if (rel === 'icon' || rel === 'shortcut icon') {
      const szM = tag.match(/sizes\s*=\s*["'](\d+)x\d+["']/i);
      const sz = szM ? Number(szM[1]) : 0;
      if (sz >= 128 || hrefM[1].toLowerCase().includes('.svg')) {
        touchIcons.push({ raw: hrefM[1].trim(), kind: 'logo' });
      }
    }
  }

  // Fallback high-res <img ...> containing 'logo' in src, alt, or class
  const imgRe = /<img\s+[^>]*>/gi;
  while ((m = imgRe.exec(html)) !== null) {
    const tag = m[0];
    if (!/logo/i.test(tag)) continue;
    const srcM = tag.match(/src\s*=\s*["']([^"']+)["']/i);
    if (!srcM) continue;
    pageLogos.push({ raw: srcM[1].trim(), kind: 'logo' });
  }

  const combined = [...ogList, ...pageLogos, ...touchIcons];
  const out = [];
  const seen = new Set();
  for (const c of combined) {
    if (!c.raw || c.raw.startsWith('data:')) continue;
    try {
      let abs = new URL(c.raw, baseUrl).href;
      abs = upgradeWpSizeParam(abs);
      if (!/^https?:\/\//i.test(abs)) continue;
      if (isLowResUrl(abs)) continue;
      if (seen.has(abs)) continue;
      seen.add(abs);
      const kind = /logo|icon/i.test(abs) ? 'logo' : c.kind;
      out.push({ url: abs, kind });
    } catch {
      // ignore invalid
    }
  }
  return out;
}

async function checkImageAlive(url) {
  try {
    let resp = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(4500),
    });
    if (resp.status === 405 || resp.status === 403 || !resp.ok) {
      resp = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': UA, Range: 'bytes=0-4096' },
        signal: AbortSignal.timeout(4500),
      });
    }
    if (!resp.ok) return null;
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    if (ct && !ct.startsWith('image/') && !ct.includes('octet-stream')) return null;

    // Reject tiny non-SVG favicons (< 3.5 KB) that look pixelated when enlarged
    if (!ct.includes('svg') && !url.toLowerCase().includes('.svg')) {
      const lenStr = resp.headers.get('content-length');
      if (lenStr) {
        const len = Number(lenStr);
        if (Number.isFinite(len) && len > 0 && len < 3500) return null;
      }
    }
    return resp.url || url;
  } catch {
    return null;
  }
}

async function resolveItemImage(item) {
  const urls = pickCandidateUrls(item);
  let fallbackHost = '';
  for (const u of urls) {
    const h = getHostname(u);
    if (h && !fallbackHost) fallbackHost = h;
    try {
      const resp = await fetch(u, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(5500),
      });
      if (!resp.ok) continue;
      const finalPageUrl = resp.url || u;
      const fh = getHostname(finalPageUrl);
      if (fh && !isGenericHost(fh)) fallbackHost = fh;
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('text/html')) continue;
      const html = (await resp.text()).slice(0, 80000);
      const metas = extractMetaImages(html, finalPageUrl);
      for (const cand of metas.slice(0, 6)) {
        const aliveUrl = await checkImageAlive(cand.url);
        if (aliveUrl) {
          return { image_url: aliveUrl, image_kind: cand.kind };
        }
      }
    } catch {
      // try next
    }
  }

  const host = fallbackHost || getHostname(item.official_website || item.verified_url || item.official_apply_or_dates_url || '');
  if (host) {
    return {
      image_url: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=256`,
      image_kind: 'logo',
    };
  }
  return { image_url: '', image_kind: 'logo' };
}

async function mapPool(items, concurrency, fn) {
  const out = new Array(items.length);
  let idx = 0;
  let done = 0;
  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= items.length) break;
      out[i] = await fn(items[i], i);
      done += 1;
      if (done % 50 === 0 || done === items.length) {
        console.log(`  Progress: ${done}/${items.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return out;
}

const ecsPath = path.join(NEWS_DATA, 'annual-extracurriculars.json');
const oneOffPath = path.join(NEWS_DATA, 'one-off-active-opportunities.json');

const ecs = JSON.parse(fs.readFileSync(ecsPath, 'utf8'));
const oneOffs = JSON.parse(fs.readFileSync(oneOffPath, 'utf8'));

console.log(`Fetching high-res images for ${ecs.length} annual activities + ${oneOffs.length} one-off opportunities...`);

process.on('uncaughtException', (e) => console.error('UNCAUGHT:', e));
process.on('unhandledRejection', (e) => console.error('UNHANDLED:', e));

try {
  const ecImgs = await mapPool(ecs, 28, (item) => resolveItemImage(item));
  const oneOffImgs = await mapPool(oneOffs, 5, (item) => resolveItemImage(item));

  let ogCnt = 0;
  let siteLogoCnt = 0;
  let faviconCnt = 0;
  let missingCnt = 0;

  for (let i = 0; i < ecs.length; i++) {
    ecs[i].image_url = ecImgs[i].image_url;
    ecs[i].image_kind = ecImgs[i].image_kind;
    if (!ecImgs[i].image_url) missingCnt++;
    else if (ecImgs[i].image_url.includes('google.com/s2/favicons')) faviconCnt++;
    else if (ecImgs[i].image_kind === 'og') ogCnt++;
    else siteLogoCnt++;
  }

  for (let i = 0; i < oneOffs.length; i++) {
    oneOffs[i].image_url = oneOffImgs[i].image_url;
    oneOffs[i].image_kind = oneOffImgs[i].image_kind;
    if (!oneOffImgs[i].image_url) missingCnt++;
    else if (oneOffImgs[i].image_url.includes('google.com/s2/favicons')) faviconCnt++;
    else if (oneOffImgs[i].image_kind === 'og') ogCnt++;
    else siteLogoCnt++;
  }

  fs.writeFileSync(ecsPath, JSON.stringify(ecs, null, 2), 'utf8');
  fs.writeFileSync(oneOffPath, JSON.stringify(oneOffs, null, 2), 'utf8');

  console.table({
    total_items: ecs.length + oneOffs.length,
    site_og_images: ogCnt,
    site_hd_logos: siteLogoCnt,
    google_256_favicons: faviconCnt,
    missing: missingCnt,
  });
} catch (err) {
  console.error('MAIN ERROR:', err);
  process.exit(1);
}
