import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const UNI_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated/universities.json'
);

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const WIKI_UA = 'TFUnionsUniversityLogoBot/1.0 (https://tfunions.org)';

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function fetchRaw(url, timeoutMs = 8000, allowErrorStatus = false) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  const isWiki = /wikimedia\.org|wikipedia\.org/i.test(url);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': isWiki ? WIKI_UA : UA },
    });
    if (!allowErrorStatus && !res.ok) return { status: res.status, ct: '', buf: Buffer.alloc(0), failed: true };
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, ct, buf, failed: false };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// Decode simple RGBA/RGB/Indexed PNG to inspect opaque pixel luminance
function inspectPngLightness(buf) {
  try {
    if (buf.length < 33 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
      return null;
    }
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    const bitDepth = buf[24];
    const colorType = buf[25];
    const interlace = buf[28];
    if (interlace !== 0 || width > 4000 || height > 4000 || bitDepth !== 8 || (colorType !== 6 && colorType !== 2 && colorType !== 4)) {
      return { width, height, isLightOnTransparent: false };
    }

  const idatChunks = [];
  let pos = 8;
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    if (pos + 12 + len > buf.length) break;
    if (type === 'IDAT') idatChunks.push(buf.subarray(pos + 8, pos + 8 + len));
    if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (idatChunks.length === 0) return { width, height, isLightOnTransparent: false };

  let raw;
  try {
    raw = zlib.inflateSync(Buffer.concat(idatChunks));
  } catch {
    return { width, height, isLightOnTransparent: false };
  }

  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 2;
  const stride = width * bpp;
  if (raw.length < height * (stride + 1)) return { width, height, isLightOnTransparent: false };

  const prev = Buffer.alloc(stride);
  const curr = Buffer.alloc(stride);

  let transparentCount = 0;
  let opaqueCount = 0;
  let lightOpaqueCount = 0;

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + 1 + x];
      const a = x >= bpp ? curr[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let out = val;
      if (filter === 1) out = (val + a) & 0xff;
      else if (filter === 2) out = (val + b) & 0xff;
      else if (filter === 3) out = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        out = (val + pr) & 0xff;
      }
      curr[x] = out;
    }
    curr.copy(prev);

    for (let px = 0; px < width; px++) {
      const idx = px * bpp;
      if (colorType === 6) {
        const alpha = curr[idx + 3];
        if (alpha < 40) {
          transparentCount++;
        } else {
          opaqueCount++;
          const lum = 0.299 * curr[idx] + 0.587 * curr[idx + 1] + 0.114 * curr[idx + 2];
          if (lum > 205) lightOpaqueCount++;
        }
      } else if (colorType === 4) {
        const alpha = curr[idx + 1];
        if (alpha < 40) transparentCount++;
        else {
          opaqueCount++;
          if (curr[idx] > 205) lightOpaqueCount++;
        }
      }
    }
  }

  const hasTransparency = transparentCount > width * height * 0.1;
  const isLightOnTransparent =
    hasTransparency && opaqueCount > 20 && lightOpaqueCount / opaqueCount > 0.65;
  return { width, height, isLightOnTransparent };
  } catch {
    return null;
  }
}

async function main() {
  const unis = JSON.parse(fs.readFileSync(UNI_PATH, 'utf8'));

  // Capture Google S2 generic globe hashes even when HTTP status is 404
  const globeHashes = new Set();
  for (const sz of [16, 64, 128, 256]) {
    const r = await fetchRaw(
      `https://www.google.com/s2/favicons?domain=nonexistent-tf-check-99999.invalid&sz=${sz}`,
      8000,
      true
    );
    if (r && r.buf.length > 50) globeHashes.add(sha256(r.buf));
  }
  console.log('Captured Google globe hashes:', globeHashes.size);

  let clearedBroken = 0;
  let clearedS2 = 0;
  let markedDarkBg = 0;
  let checked = 0;

  const CONCURRENCY = 16;
  let idx = 0;

  async function worker() {
    while (idx < unis.length) {
      const u = unis[idx++];
      if (!u.logo_url) continue;

      const isS2 = u.logo_url.includes('google.com/s2/favicons');
      const isWiki = /wikimedia\.org|wikipedia\.org/i.test(u.logo_url);
      if (isWiki) {
        checked++;
        continue;
      }

      const r = await fetchRaw(u.logo_url, 8000, false);

      if (isS2) {
        if (!r || r.failed || r.ct.includes('text/html') || r.buf.length < 150 || globeHashes.has(sha256(r.buf))) {
          u.logo_url = '';
          clearedS2++;
        } else {
          const info = inspectPngLightness(r.buf);
          if (info && (info.width < 32 || info.height < 32)) {
            u.logo_url = '';
            clearedS2++;
          }
        }
      } else if (r && !r.failed) {
        if (r.ct.includes('text/html') || r.buf.length < 150) {
          u.logo_url = '';
          clearedBroken++;
        } else {
          const info = inspectPngLightness(r.buf);
          if (info?.isLightOnTransparent) {
            u.logo_bg = 'dark';
            markedDarkBg++;
          }
        }
      } else if (r && r.failed && (r.status === 404 || r.status === 410)) {
        u.logo_url = '';
        clearedBroken++;
      }

      checked++;
      if (checked % 150 === 0 || checked === unis.length) {
        console.log(
          `Progress: ${checked} | clearedS2=${clearedS2} clearedBroken=${clearedBroken} markedDarkBg=${markedDarkBg}`
        );
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2) + '\n', 'utf8');
  console.log('DONE:', { checked, clearedS2, clearedBroken, markedDarkBg });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
