import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DATA_DIR = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data'
);
const FILES = [
  'annual-extracurriculars.json',
  'one-off-active-opportunities.json',
];

const TIMEOUT_MS = 6500;
const CONCURRENCY = 6;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SKIP_HOSTS = new Set([
  'docs.google.com',
  'forms.gle',
  'forms.office.com',
  'drive.google.com',
  'sites.google.com',
  'bit.ly',
  'tinyurl.com',
  'linktr.ee',
  't.me',
  'wa.me',
  'chat.whatsapp.com',
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'instagram.com',
  'www.instagram.com',
  'linkedin.com',
  'www.linkedin.com',
  'x.com',
  'twitter.com',
  'youtube.com',
  'www.youtube.com',
  'airtable.com',
  'typeform.com',
  'notion.so',
]);

const REJECT_URL_RE =
  /hero|banner|photo|team|group|people|student|event|slide|headshot|avatar|testimonial|portrait|cohort|alumni|flag_of_|commons-logo|wiki_letter|ambox_|placeholder|spacer|1x1|google\.com\/s2\/favicons|gstatic\.com/i;

function decodeHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function getRootDomain(rawUrl) {
  if (!rawUrl) return null;
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (SKIP_HOSTS.has(host)) return null;
    const parts = host.split('.').filter(Boolean);
    if (parts.length <= 2) return host;
    const lastTwo = parts.slice(-2).join('.');
    const multi = new Set([
      'co.uk',
      'org.uk',
      'ac.uk',
      'edu.eg',
      'org.eg',
      'gov.eg',
      'com.eg',
      'edu.au',
      'com.au',
      'edu.sa',
      'com.sa',
    ]);
    if (multi.has(lastTwo) && parts.length >= 3) {
      return parts.slice(-3).join('.');
    }
    return lastTwo;
  } catch {
    return null;
  }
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
  return null;
}

function analyzePngPixels(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  let off = 8;
  let w = 0, h = 0, bitDepth = 0, colorType = 0;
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
  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2 && colorType !== 4)) return null;
  if (w * h > 3000 * 3000) return null;
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 2;
  let raw;
  try { raw = zlib.inflateSync(Buffer.concat(idat)); } catch { return null; }
  const stride = w * bpp;
  if (raw.length < h * (stride + 1)) return null;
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
  let minX = w, maxX = -1, minY = h, maxY = -1;
  let visCount = 0, darkCount = 0, lightCount = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * stride + x * bpp;
      let r, g, b, a = 255;
      if (colorType === 6) { r = recon[i]; g = recon[i+1]; b = recon[i+2]; a = recon[i+3]; }
      else if (colorType === 2) { r = recon[i]; g = recon[i+1]; b = recon[i+2]; }
      else { r = g = b = recon[i]; a = recon[i+1]; }
      if (a > 30) {
        if (!(r > 240 && g > 240 && b > 240)) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
        visCount++;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < 210) darkCount++; else lightCount++;
      }
    }
  }
  const hasTransparency = colorType === 6 || colorType === 4;
  const trimW = maxX >= minX ? maxX - minX + 1 : w;
  const trimH = maxY >= minY ? maxY - minY + 1 : h;
  return {
    w,
    h,
    rawRatio: w / Math.max(1, h),
    trimRatio: trimW / Math.max(1, trimH),
    isWhiteOnTransp: hasTransparency && visCount > 0 && darkCount / visCount < 0.05 && lightCount / visCount > 0.7,
  };
}

function isWhiteOnlySvg(svgText) {
  if (!svgText) return false;
  const hasWhite = /(#fff(?:fff)?\b|white\b|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\))/i.test(svgText);
  if (!hasWhite) return false;
  const stripped = svgText.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?xml[\s\S]*?\?>/gi, '');
  const colorMatches = [
    ...stripped.matchAll(/(?:fill|stroke|stop-color|color)\s*[:=]\s*["']?\s*(#[0-9a-f]{3,8}|rgb\([^)]+\)|[a-z]+)/gi),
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wikiActive = 0;

async function fetchTimeout(url, accept = '*/*') {
  const isWiki = /wikimedia\.org|wikipedia\.org/i.test(url);
  if (isWiki) {
    while (wikiActive >= 2) await sleep(100);
    wikiActive++;
    await sleep(250);
  }
  try {
    let res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'User-Agent': UA,
        Accept: accept,
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (isWiki && res.status === 429) {
      await sleep(1200);
      res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'User-Agent': UA, Accept: accept },
      });
    }
    return res;
  } finally {
    if (isWiki) wikiActive--;
  }
}

async function validateLogoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let u = decodeHtml(rawUrl.trim());
  if (u.startsWith('//')) u = 'https:' + u;
  if (!/^https?:\/\//i.test(u)) return null;
  if (REJECT_URL_RE.test(u)) return null;

  try {
    const res = await fetchTimeout(
      u,
      'image/avif,image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.8,*/*;q=0.5'
    );
    if (!res.ok) return null;
    const corp = (res.headers.get('cross-origin-resource-policy') || '').toLowerCase();
    if (corp === 'same-origin') return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const finalUrl = res.url || u;
    if (REJECT_URL_RE.test(finalUrl)) return null;
    if (!ct.startsWith('image/') && !/\.(svg|png|jpe?g|webp|gif)(\?|$)/i.test(finalUrl)) {
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 400) return null;
    if (!ct.includes('svg') && buf.length < 1000) return null;

    const dims = getImageDimensions(buf, ct || finalUrl);
    if (!dims) return null;
    if (!dims.isSvg && (dims.width < 64 || dims.height < 48)) return null;

    let isDarkBg = false;
    let isLockup = false;
    if (ct.includes('svg') || /\.svg(\?|$)/i.test(finalUrl)) {
      isDarkBg = isWhiteOnlySvg(buf.toString('utf8'));
    } else if (dims.isPng) {
      const px = analyzePngPixels(buf);
      if (px) {
        isDarkBg = px.isWhiteOnTransp;
        if (px.rawRatio >= 1.45 && px.trimRatio < 1.35) isLockup = true;
      }
    }

    return {
      url: finalUrl,
      dims: `${dims.width}x${dims.height}`,
      isDarkBg,
      isLockup,
    };
  } catch {
    return null;
  }
}

function extractLogoOnlyFromHtml(html, baseUrl) {
  const cands = [];
  const push = (raw, priority) => {
    if (!raw || raw.startsWith('data:')) return;
    try {
      const abs = new URL(decodeHtml(raw.trim()), baseUrl).href;
      if (!REJECT_URL_RE.test(abs)) cands.push({ url: abs, priority });
    } catch {}
  };

  // 1. <img> tags matching logo/brand/emblem/wordmark/crest
  let m;
  const imgRe = /<img\s+[^>]*>/gi;
  while ((m = imgRe.exec(html)) !== null) {
    const tag = m[0];
    if (/(?:logo|brand|emblem|wordmark|crest)/i.test(tag)) {
      const src = tag.match(/(?:src|data-src)\s*=\s*["']([^"']+)["']/i)?.[1];
      if (src) push(src, 1);
    }
  }

  // 2. SVG or >=64px link icons / apple-touch-icon
  const linkRe = /<link\s+[^>]*>/gi;
  while ((m = linkRe.exec(html)) !== null) {
    const tag = m[0];
    const rel = tag.match(/rel\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() || '';
    const href = tag.match(/href\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    if (rel.includes('apple-touch-icon')) push(href, 2);
    else if (rel.includes('icon')) {
      const isSvg = /\.svg(\?|$)/i.test(href);
      const sizes = tag.match(/sizes\s*=\s*["'](\d+)x/i)?.[1];
      if (isSvg || (sizes && Number(sizes) >= 64) || !/\.ico(\?|$)/i.test(href)) {
        push(href, 3);
      }
    }
  }

  cands.sort((a, b) => a.priority - b.priority);
  return [...new Set(cands.map((c) => c.url))];
}

async function getSiteLogoCandidates(item) {
  const rawUrls = [
    item.official_website,
    item.official_apply_or_dates_url,
    item.egypt_local_portal_url,
    item.verified_url,
  ].filter(Boolean);

  const pages = [];
  for (const raw of rawUrls) {
    try {
      const host = new URL(raw).hostname.toLowerCase();
      if (!SKIP_HOSTS.has(host)) pages.push(raw);
      const root = getRootDomain(raw);
      if (root) {
        pages.push(`https://${root}/`);
        pages.push(`https://www.${root}/`);
      }
    } catch {}
  }

  const out = [];
  const seen = new Set();
  for (const p of pages) {
    if (seen.has(p)) continue;
    seen.add(p);
    try {
      const r = await fetchTimeout(p, 'text/html,application/xhtml+xml');
      if (!r.ok) continue;
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('text/html')) continue;
      const html = await r.text();
      for (const u of extractLogoOnlyFromHtml(html, r.url || p)) {
        if (!out.includes(u)) out.push(u);
      }
      if (out.length >= 6) break;
    } catch {}
  }
  return out;
}

async function getWikimediaLogoCandidates(item) {
  const name = item.name_en || item.title_en || '';
  const org = item.organizer && !item.organizer.includes('/') ? item.organizer : '';
  const clean = name.replace(/\([^)]*\)/g, '').trim();
  const keywords = [...`${clean} ${org}`.toLowerCase().matchAll(/[a-z]{4,}/g)]
    .map((m) => m[0])
    .filter((w) => !new Set(['program', 'programme', 'competition', 'challenge', 'fellowship', 'summer', 'student', 'egypt', 'global', 'international', 'youth', 'initiative', 'national']).has(w));

  const out = [];
  for (const qBase of [...new Set([clean, org])].filter(Boolean).slice(0, 2)) {
    try {
      const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(qBase + ' logo')}&srlimit=5&format=json`;
      const sr = await fetchTimeout(searchUrl, 'application/json');
      if (!sr.ok) continue;
      const sd = await sr.json();
      const matchingTitles = (sd.query?.search || [])
        .map((s) => s.title)
        .filter((t) => /\.(svg|png)$/i.test(t) && !/flag_of/i.test(t))
        .filter((t) => keywords.length === 0 || keywords.some((kw) => t.toLowerCase().includes(kw)));
      if (matchingTitles.length > 0) {
        const ir = await fetchTimeout(
          `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(matchingTitles.join('|'))}&prop=imageinfo&iiprop=url&format=json`,
          'application/json'
        );
        if (ir.ok) {
          const id = await ir.json();
          for (const p of Object.values(id.query?.pages || {})) {
            const u = p.imageinfo?.[0]?.url;
            if (u && !out.includes(u)) out.push(u);
          }
        }
      }
      if (out.length > 0) break;
    } catch {}
  }
  return out;
}

async function getUnavatarCandidates(item) {
  const rawUrls = [item.official_website, item.official_apply_or_dates_url, item.verified_url].filter(Boolean);
  const domains = new Set();
  for (const raw of rawUrls) {
    try {
      const host = new URL(raw).hostname.toLowerCase();
      if (!SKIP_HOSTS.has(host)) domains.add(host.replace(/^www\./, ''));
      const root = getRootDomain(raw);
      if (root) domains.add(root);
    } catch {}
  }
  return [...domains].map((d) => `https://unavatar.io/${d}?fallback=false`);
}

async function findLogoForOgItem(item) {
  const tried = new Set();
  const tryAll = async (list, tier) => {
    for (const u of list) {
      if (!u || tried.has(u)) continue;
      tried.add(u);
      const valid = await validateLogoUrl(u);
      if (valid) return { ...valid, tier };
    }
    return null;
  };

  const c1 = await getSiteLogoCandidates(item);
  const r1 = await tryAll(c1, 'site-logo');
  if (r1) return r1;

  const c2 = await getWikimediaLogoCandidates(item);
  const r2 = await tryAll(c2, 'wikimedia');
  if (r2) return r2;

  const c3 = await getUnavatarCandidates(item);
  const r3 = await tryAll(c3, 'unavatar');
  if (r3) return r3;

  return null;
}

async function main() {
  const loaded = FILES.map((filename) => {
    const fullPath = path.join(DATA_DIR, filename);
    const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    return { filename, fullPath, data };
  });

  const targets = [];
  for (const f of loaded) {
    for (const item of f.data) {
      if (item.image_kind === 'og') targets.push({ file: f.filename, item });
    }
  }

  console.log(`Found ${targets.length} image_kind='og' items to convert to logos...`);
  let idx = 0;
  let replaced = 0;
  const failed = [];
  const highlights = {};

  async function worker() {
    while (idx < targets.length) {
      const { file, item } = targets[idx++];
      const title = item.name_en || item.title_en || item.id;
      const res = await findLogoForOgItem(item);
      if (res) {
        item.image_url = res.url;
        item.image_kind = 'logo';
        if (res.isDarkBg) item.image_bg = 'dark';
        else delete item.image_bg;
        if (res.isLockup) item.image_lockup = true;
        else delete item.image_lockup;
        replaced++;
        if (/shabab|blue ocean|your big year|moonshot|technovation|launchx|non-trivial/i.test(title)) {
          highlights[item.id] = { title, url: res.url, dims: res.dims, tier: res.tier, dark: res.isDarkBg };
        }
        console.log(`[OK ${replaced}/${targets.length}] (${res.tier}, ${res.dims}${res.isDarkBg ? ', darkBg' : ''}) ${title} -> ${res.url}`);
      } else {
        failed.push({ file, id: item.id, title, url: item.official_website || item.verified_url || '' });
        console.log(`[MISS] ${title} | ${item.image_url}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  for (const f of loaded) {
    fs.writeFileSync(f.fullPath, JSON.stringify(f.data, null, 2) + '\n', 'utf8');
  }

  const remainingOg = loaded.flatMap((f) => f.data).filter((x) => x.image_kind === 'og').length;
  console.log('\n=== SUMMARY ===');
  console.log(`Replaced OG -> logo: ${replaced} / ${targets.length}`);
  console.log(`Remaining OG count: ${remainingOg}`);
  console.log('Highlights:', JSON.stringify(highlights, null, 2));
  if (failed.length > 0) {
    console.log(`Failed (${failed.length}):`);
    for (const f of failed) console.log(` - [${f.file}] ${f.id} (${f.title}) | ${f.url}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
