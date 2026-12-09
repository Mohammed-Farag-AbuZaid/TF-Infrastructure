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
const CONCURRENCY = 8;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function getImageDimensions(buf, contentType) {
  const ct = (contentType || '').toLowerCase();
  if (ct.includes('svg')) {
    const head = buf.slice(0, 1024).toString('utf8');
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
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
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
  const hasWhite = /(#fff(?:fff)?\b|white\b|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\))/i.test(
    svgText
  );
  if (!hasWhite) return false;

  // Strip white tokens and check if any other visible fill/stroke/stop-color remains
  const stripped = svgText
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '');
  const colorMatches = [
    ...stripped.matchAll(
      /(?:fill|stroke|stop-color|color)\s*[:=]\s*["']?\s*(#[0-9a-f]{3,8}|rgb\([^)]+\)|[a-z]+)/gi
    ),
  ].map((m) => m[1].toLowerCase().trim());

  const nonWhiteColors = colorMatches.filter(
    (c) =>
      c !== 'none' &&
      c !== 'transparent' &&
      c !== 'inherit' &&
      c !== '#fff' &&
      c !== '#ffffff' &&
      c !== 'white' &&
      !/^rgb\(\s*255\s*,\s*255\s*,\s*255\s*\)$/.test(c)
  );
  // Also check bare <path without fill (defaults to black in SVG!) unless root svg has fill=#fff
  const rootFill = stripped.match(/<svg[^>]*\sfill=["']([^"']+)["']/i)?.[1]?.toLowerCase();
  if (nonWhiteColors.length === 0) {
    // Only white explicit colors. If paths rely on default black AND root isn't white, it might render black;
    // If rootFill is white/fff or all <path>/<g>/<polygon> specify white, treat as white-only!
    const shapes = [...stripped.matchAll(/<(?:path|circle|rect|polygon|polyline|ellipse|text)\b[^>]*>/gi)].map(m => m[0]);
    const uncoloredShape = shapes.some(s => !/(?:fill|stroke)\s*[:=]/i.test(s));
    if (rootFill && (rootFill === '#fff' || rootFill === '#ffffff' || rootFill === 'white')) return true;
    if (!uncoloredShape && shapes.length > 0) return true;
  }
  return false;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let wikiActive = 0;
async function fetchUrlAudit(url) {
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
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.8,*/*;q=0.5',
      },
    });
    if (isWiki && res.status === 429) {
      await sleep(1200);
      res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'User-Agent': UA },
      });
    }
    const status = res.status;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const corp = (res.headers.get('cross-origin-resource-policy') || '').toLowerCase();
    if (status === 429 && isWiki) {
      return { url, status: 429, ok: true, note: 'wiki-429-transient' };
    }
    if (!res.ok) {
      return { url, ok: false, reason: `HTTP ${status}`, status, corp };
    }
    if (corp === 'same-origin') {
      return { url, ok: false, reason: 'CORP same-origin (ERR_BLOCKED_BY_ORB)', status, corp };
    }
    if (!ct.startsWith('image/') && !/\.(svg|png|jpe?g|webp|gif)(\?|$)/i.test(res.url || url)) {
      return { url, ok: false, reason: `Non-image content-type: ${ct}`, status, ct };
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const dims = getImageDimensions(buf, ct || url);
    let whiteSvg = false;
    if (ct.includes('svg') || /\.svg(\?|$)/i.test(url)) {
      whiteSvg = isWhiteOnlySvg(buf.toString('utf8'));
    }
    if (dims && dims.width < 48) {
      return { url, ok: false, reason: `Too small: ${dims.width}x${dims.height}`, status, dims };
    }
    return {
      url,
      ok: true,
      status,
      ct,
      corp,
      dims,
      whiteSvg,
    };
  } catch (e) {
    return { url, ok: false, reason: `Fetch error: ${e.message}` };
  } finally {
    if (isWiki) wikiActive--;
  }
}

async function main() {
  const loaded = FILES.map((filename) => {
    const fullPath = path.join(DATA_DIR, filename);
    const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    return { filename, fullPath, data };
  });

  const allItems = loaded.flatMap((f) =>
    f.data.map((item) => ({ file: f.filename, item }))
  );

  // 1. OG -> logo checks by URL pattern
  let ogToLogoCount = 0;
  const ogLogoPattern = /(\.svg(\?|$)|logo|wordmark|brand|emblem|icon|crest|seal|badge|enactus)/i;
  for (const { item } of allItems) {
    if (item.image_kind === 'og' && ogLogoPattern.test(item.image_url || '')) {
      item.image_kind = 'logo';
      ogToLogoCount++;
      console.log(`[OG->LOGO] ${item.id}: ${item.image_url}`);
    }
  }

  // 2. Fetch unique image URLs
  const uniqueUrls = [...new Set(allItems.map((x) => x.item.image_url).filter(Boolean))];
  console.log(`\nAuditing ${uniqueUrls.length} unique image URLs across ${allItems.length} items...`);

  const results = new Map();
  let idx = 0;
  async function worker() {
    while (idx < uniqueUrls.length) {
      const u = uniqueUrls[idx++];
      const r = await fetchUrlAudit(u);
      results.set(u, r);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  let whiteSvgFixes = 0;
  let ogSmallToLogo = 0;
  const broken = [];

  for (const { file, item } of allItems) {
    const u = item.image_url;
    if (!u) {
      broken.push({ file, id: item.id, name: item.name_en || item.title_en, url: null, reason: 'Missing image_url' });
      continue;
    }
    const r = results.get(u);
    if (!r || !r.ok) {
      broken.push({
        file,
        id: item.id,
        name: item.name_en || item.title_en,
        url: u,
        reason: r?.reason || 'Unknown failure',
        item,
      });
      continue;
    }
    if (r.whiteSvg) {
      item.image_bg = 'dark';
      whiteSvgFixes++;
      console.log(`[WHITE SVG -> image_bg=dark] ${item.id}: ${u}`);
    }
    // Check if OG has width < 400 or square/tall aspect (< 1.35)
    if (item.image_kind === 'og' && r.dims && !r.dims.isSvg) {
      if (r.dims.width < 400 || r.dims.width / Math.max(1, r.dims.height) < 1.35) {
        item.image_kind = 'logo';
        ogSmallToLogo++;
        console.log(`[OG DIMS (${r.dims.width}x${r.dims.height}) -> LOGO] ${item.id}: ${u}`);
      }
    }
  }

  for (const f of loaded) {
    fs.writeFileSync(f.fullPath, JSON.stringify(f.data, null, 2) + '\n', 'utf8');
  }

  console.log('\n=== FULL 318 AUDIT SUMMARY ===');
  console.log(`OG->LOGO (URL pattern): ${ogToLogoCount}`);
  console.log(`OG->LOGO (Small/square dims): ${ogSmallToLogo}`);
  console.log(`White-only SVG -> image_bg=dark: ${whiteSvgFixes}`);
  console.log(`Broken / ORB / small URLs (${broken.length}):`);
  for (const b of broken) {
    console.log(` - [${b.file}] ${b.id} (${b.name}) | ${b.reason} | ${b.url}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
