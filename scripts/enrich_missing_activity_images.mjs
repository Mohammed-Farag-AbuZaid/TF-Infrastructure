import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data'
);
const FILES = [
  'annual-extracurriculars.json',
  'one-off-active-opportunities.json',
];

const TIMEOUT_MS = 6000;
const CONCURRENCY = 6;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SKIP_SCRAPE_HOSTS = new Set([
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

const REJECT_IMAGE_PATTERNS = [
  /google\.com\/s2\/favicons/i,
  /gstatic\.com/i,
  /shutterstock\.com/i,
  /istockphoto\.com/i,
  /alamy\.com/i,
  /gettyimages\.com/i,
  /dreamstime\.com/i,
  /123rf\.com/i,
  /depositphotos\.com/i,
  /Flag_of_/i,
  /Commons-logo/i,
  /Wiki_letter/i,
  /Ambox_/i,
  /placeholder/i,
  /spacer\.(gif|png)/i,
  /1x1\.(gif|png)/i,
];

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\\u002f/gi, '/')
    .replace(/\\\//g, '/');
}

function getRootDomain(rawUrl) {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    if (SKIP_SCRAPE_HOSTS.has(host)) return null;
    const parts = host.split('.').filter(Boolean);
    if (parts.length <= 2) return host;
    const lastTwo = parts.slice(-2).join('.');
    const multiTlds = new Set([
      'co.uk',
      'org.uk',
      'ac.uk',
      'edu.eg',
      'org.eg',
      'gov.eg',
      'com.eg',
      'edu.au',
      'com.au',
      'co.jp',
      'ac.jp',
      'edu.sa',
      'com.sa',
    ]);
    if (multiTlds.has(lastTwo) && parts.length >= 3) {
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
    const head = buf.slice(0, 1024).toString('utf8');
    if (head.includes('<svg')) {
      return { width: 256, height: 256, isSvg: true };
    }
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A, IHDR width at 16..19, height at 20..23
  if (
    buf.length >= 24 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }

  // GIF: GIF87a / GIF89a
  if (
    buf.length >= 10 &&
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46
  ) {
    return {
      width: buf.readUInt16LE(6),
      height: buf.readUInt16LE(8),
    };
  }

  // WEBP: RIFF....WEBP
  if (
    buf.length >= 30 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X' && buf.length >= 30) {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { width: w, height: h };
    }
    if (chunk === 'VP8 ' && buf.length >= 30) {
      const w = buf.readUInt16LE(26) & 0x3fff;
      const h = buf.readUInt16LE(28) & 0x3fff;
      return { width: w, height: h };
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const b = buf.readUInt32LE(21);
      const w = (b & 0x3fff) + 1;
      const h = ((b >> 14) & 0x3fff) + 1;
      return { width: w, height: h };
    }
  }

  // JPEG: FF D8 ... SOF0..SOF3 (FF C0..C3)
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

  // ICO: 00 00 01 00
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

async function fetchWithTimeout(url, accept = '*/*') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': UA,
        Accept: accept,
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function validateImageCandidate(candidateUrl) {
  if (!candidateUrl || typeof candidateUrl !== 'string') return null;
  let cleanUrl = decodeHtmlEntities(candidateUrl.trim());
  if (cleanUrl.startsWith('//')) cleanUrl = 'https:' + cleanUrl;
  if (!/^https?:\/\//i.test(cleanUrl)) return null;
  if (REJECT_IMAGE_PATTERNS.some((re) => re.test(cleanUrl))) return null;

  try {
    const res = await fetchWithTimeout(
      cleanUrl,
      'image/avif,image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.8,*/*;q=0.5'
    );
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const finalUrl = res.url || cleanUrl;
    if (REJECT_IMAGE_PATTERNS.some((re) => re.test(finalUrl))) return null;

    if (!ct.startsWith('image/')) {
      // Sometimes servers omit image/* for .svg or .png
      if (!/\.(png|jpe?g|webp|svg|gif)(\?|$)/i.test(finalUrl)) return null;
    }

    const ab = await res.arrayBuffer();
    const buf = Buffer.from(ab);
    if (buf.length < 1200) {
      // Allow compact SVGs above 400 bytes
      if (!(ct.includes('svg') && buf.length >= 400)) return null;
    }

    const dims = getImageDimensions(buf, ct || finalUrl);
    if (dims) {
      if (dims.width < 64 || dims.height < 48) return null;
      const isOg = dims.width >= 500 && dims.width / dims.height >= 1.5;
      return {
        url: finalUrl,
        kind: isOg ? 'og' : 'logo',
        width: dims.width,
        height: dims.height,
        source: 'validated',
      };
    }

    // If image/* and large enough but unknown format header, still skip unless standard extension
    return null;
  } catch {
    return null;
  }
}

function extractCandidatesFromHtml(html, baseUrl) {
  const candidates = [];
  const add = (raw, priority) => {
    if (!raw) return;
    try {
      const abs = new URL(decodeHtmlEntities(raw.trim()), baseUrl).href;
      candidates.push({ url: abs, priority });
    } catch {
      // ignore invalid URL
    }
  };

  // meta tags: og:image, twitter:image
  const metaRegex = /<meta\s+[^>]*>/gi;
  let m;
  while ((m = metaRegex.exec(html)) !== null) {
    const tag = m[0];
    const prop =
      tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() ||
      '';
    const content = tag.match(/content\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!content) continue;
    if (prop === 'og:image' || prop === 'og:image:secure_url') add(content, 1);
    else if (prop === 'twitter:image' || prop === 'twitter:image:src')
      add(content, 2);
  }

  // link tags: apple-touch-icon, icon
  const linkRegex = /<link\s+[^>]*>/gi;
  while ((m = linkRegex.exec(html)) !== null) {
    const tag = m[0];
    const rel = tag.match(/rel\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() || '';
    const href = tag.match(/href\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    if (rel.includes('apple-touch-icon')) add(href, 3);
    else if (rel.includes('icon')) add(href, 5);
  }

  // header / logo <img>
  const imgRegex = /<img\s+[^>]*>/gi;
  while ((m = imgRegex.exec(html)) !== null) {
    const tag = m[0];
    if (/logo|brand|emblem|header-img|navbar/i.test(tag)) {
      const src =
        tag.match(/(?:src|data-src)\s*=\s*["']([^"']+)["']/i)?.[1];
      if (src && !src.startsWith('data:')) add(src, 4);
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  return [...new Set(candidates.map((c) => c.url))];
}

async function scrapeWebsiteCandidates(item) {
  const urlsToTry = [];
  const rawUrls = [
    item.official_website,
    item.official_apply_or_dates_url,
    item.egypt_local_portal_url,
    item.verified_url,
  ].filter(Boolean);

  for (const raw of rawUrls) {
    try {
      const u = new URL(raw);
      if (!SKIP_SCRAPE_HOSTS.has(u.hostname.toLowerCase())) {
        urlsToTry.push(raw);
      }
      const root = getRootDomain(raw);
      if (root) {
        urlsToTry.push(`https://${root}/`);
        urlsToTry.push(`https://www.${root}/`);
      }
    } catch {
      // ignore
    }
  }

  const seenPages = new Set();
  const imageCandidates = [];
  for (const pageUrl of urlsToTry) {
    if (seenPages.has(pageUrl)) continue;
    seenPages.add(pageUrl);
    try {
      const res = await fetchWithTimeout(
        pageUrl,
        'text/html,application/xhtml+xml'
      );
      if (!res.ok) continue;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('text/html')) continue;
      const html = await res.text();
      const extracted = extractCandidatesFromHtml(html, res.url || pageUrl);
      for (const c of extracted) {
        if (!imageCandidates.includes(c)) imageCandidates.push(c);
      }
      if (imageCandidates.length >= 6) break;
    } catch {
      // ignore failed scrape
    }
  }
  return imageCandidates;
}

function cleanSearchName(rawName) {
  return String(rawName || '')
    .replace(/\(Egypt\)/gi, '')
    .replace(/Egypt$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function wikipediaCandidates(item) {
  const rawName = item.name_en || item.title_en || '';
  const parenInner = rawName.match(/\(([^)]{4,})\)/)?.[1];
  const queries = [
    rawName,
    parenInner,
    cleanSearchName(rawName),
  ].filter(Boolean);

  const urls = [];
  for (const q of [...new Set(queries)].slice(0, 2)) {
    try {
      const apiUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        q
      )}&gsrlimit=3&prop=pageimages&pithumbsize=600&format=json&origin=*`;
      const res = await fetchWithTimeout(apiUrl, 'application/json');
      if (!res.ok) continue;
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      pages.sort((a, b) => (a.index || 99) - (b.index || 99));
      for (const p of pages) {
        const src = p?.thumbnail?.source;
        if (src && !urls.includes(src)) urls.push(src);
      }
      if (urls.length > 0) break;
    } catch {
      // ignore
    }
  }
  return urls;
}

async function clearbitUnavatarCandidates(item) {
  const rawUrls = [
    item.official_website,
    item.official_apply_or_dates_url,
    item.verified_url,
  ].filter(Boolean);

  const domains = new Set();
  for (const raw of rawUrls) {
    try {
      const u = new URL(raw);
      const h = u.hostname.toLowerCase();
      if (!SKIP_SCRAPE_HOSTS.has(h)) {
        domains.add(h.replace(/^www\./, ''));
      }
      const root = getRootDomain(raw);
      if (root) domains.add(root);
    } catch {
      // ignore
    }
  }

  const urls = [];
  for (const d of domains) {
    urls.push(`https://logo.clearbit.com/${d}?size=256`);
    urls.push(`https://unavatar.io/${d}?fallback=false`);
  }
  return urls;
}

async function bingImageCandidates(item) {
  const name = item.name_en || item.title_en || '';
  const org = item.organizer && !item.organizer.includes('/') ? item.organizer : '';
  const query = `${name}${org && !name.toLowerCase().includes(org.toLowerCase().slice(0, 8)) ? ' ' + org : ''} logo`;
  const searchUrl = `https://www.bing.com/images/search?q=${encodeURIComponent(
    query
  )}&first=1`;

  try {
    const res = await fetchWithTimeout(searchUrl, 'text/html');
    if (!res.ok) return [];
    const html = await res.text();
    const found = [];
    const regex = /murl(?:&quot;|"):\s*(?:&quot;|")(https?:\/\/[^"&]+)(?:&quot;|")/gi;
    let m;
    while ((m = regex.exec(html)) !== null) {
      const u = decodeHtmlEntities(m[1]);
      if (!found.includes(u) && !REJECT_IMAGE_PATTERNS.some((re) => re.test(u))) {
        found.push(u);
      }
      if (found.length >= 6) break;
    }
    return found;
  } catch {
    return [];
  }
}

async function findBestImageForItem(item) {
  const seen = new Set();

  async function tryList(list, tierName) {
    for (const u of list) {
      if (!u || seen.has(u)) continue;
      seen.add(u);
      const valid = await validateImageCandidate(u);
      if (valid) return { ...valid, tier: tierName };
    }
    return null;
  }

  // 1. HTML scrape on official & root domain
  const siteCands = await scrapeWebsiteCandidates(item);
  const r1 = await tryList(siteCands, 'site-scrape');
  if (r1) return r1;

  // 2. Wikipedia / Wikimedia API
  const wikiCands = await wikipediaCandidates(item);
  const r2 = await tryList(wikiCands, 'wikipedia');
  if (r2) return r2;

  // 3. Clearbit / Unavatar
  const brandCands = await clearbitUnavatarCandidates(item);
  const r3 = await tryList(brandCands, 'clearbit-unavatar');
  if (r3) return r3;

  // 4. Bing Image Search
  const bingCands = await bingImageCandidates(item);
  const r4 = await tryList(bingCands, 'bing');
  if (r4) return r4;

  // Fallback Bing without word "logo" if nothing worked
  const name = item.name_en || item.title_en || '';
  if (name) {
    try {
      const res = await fetchWithTimeout(
        `https://www.bing.com/images/search?q=${encodeURIComponent(name)}&first=1`,
        'text/html'
      );
      if (res.ok) {
        const html = await res.text();
        const found = [];
        const regex = /murl(?:&quot;|"):\s*(?:&quot;|")(https?:\/\/[^"&]+)(?:&quot;|")/gi;
        let m;
        while ((m = regex.exec(html)) !== null) {
          const u = decodeHtmlEntities(m[1]);
          if (!found.includes(u)) found.push(u);
          if (found.length >= 5) break;
        }
        const r5 = await tryList(found, 'bing-broad');
        if (r5) return r5;
      }
    } catch {
      // ignore
    }
  }

  return null;
}

async function main() {
  const loaded = FILES.map((filename) => {
    const fullPath = path.join(DATA_DIR, filename);
    const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    return { filename, fullPath, data };
  });

  const targets = [];
  for (const fileObj of loaded) {
    for (const item of fileObj.data) {
      if (
        !item.image_url ||
        item.image_url.includes('google.com/s2/favicons')
      ) {
        targets.push({ file: fileObj.filename, item });
      }
    }
  }

  console.log(`Targeting ${targets.length} items lacking crisp images...`);

  let idx = 0;
  let upgraded = 0;
  const byTier = {};
  const failed = [];
  const highlights = [];

  async function worker() {
    while (idx < targets.length) {
      const current = targets[idx++];
      const title = current.item.name_en || current.item.title_en || current.item.id;
      const result = await findBestImageForItem(current.item);
      if (result) {
        current.item.image_url = result.url;
        current.item.image_kind = result.kind;
        upgraded++;
        byTier[result.tier] = (byTier[result.tier] || 0) + 1;
        if (
          /kangaroo math|nafscure|isef|nasa space apps/i.test(title)
        ) {
          highlights.push({
            title,
            image_url: result.url,
            image_kind: result.kind,
            dims: `${result.width}x${result.height}`,
            tier: result.tier,
          });
        }
        console.log(
          `[OK ${upgraded}/${targets.length}] (${result.tier}, ${result.kind} ${result.width}x${result.height}) ${title} -> ${result.url}`
        );
      } else {
        failed.push({ file: current.file, id: current.item.id, title });
        console.log(`[MISS] ${title}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  for (const fileObj of loaded) {
    fs.writeFileSync(
      fileObj.fullPath,
      JSON.stringify(fileObj.data, null, 2) + '\n',
      'utf8'
    );
  }

  console.log('\n=== SUMMARY ===');
  console.log(`Upgraded: ${upgraded} / ${targets.length}`);
  console.log('By tier:', byTier);
  console.log('Highlights:', JSON.stringify(highlights, null, 2));
  if (failed.length > 0) {
    console.log(`Failed (${failed.length}):`);
    for (const f of failed) console.log(` - [${f.file}] ${f.id}: ${f.title}`);
  } else {
    console.log('Failed: 0');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
