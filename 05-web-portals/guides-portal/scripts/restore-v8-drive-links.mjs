/**
 * Restore the V8 Drive/Dropbox libraries into the portal guide JSON.
 *
 * Source of truth: tf_master_db/.../08_student_voice_final_guides/guides/<pillar>/<slug>_GUIDE.json
 * (IELTS only ships a Markdown guide, so its Tier 2 / Tier 5 lists are parsed from the .md).
 *
 * Adds resources.tier2 and resources.tier5, removes tier2Notice/tier5Notice.
 * Titles/notes come from the V8 `resource_notes` map, never invented.
 *
 * Usage: node scripts/restore-v8-drive-links.mjs [--dry]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const portalRoot = path.resolve(__dirname, '..');
const guidesDir = path.join(portalRoot, 'src/content/guides');
const v8Root = path.resolve(portalRoot, '../../../tf_master_db/verticals/08_student_voice_final_guides/guides');
const dry = process.argv.includes('--dry');

const v8JsonBySlug = new Map();
for (const pillar of fs.readdirSync(v8Root)) {
  const dir = path.join(v8Root, pillar);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const file of fs.readdirSync(dir)) {
    if (file.endsWith('_GUIDE.json')) {
      v8JsonBySlug.set(file.slice(0, -'_GUIDE.json'.length), path.join(dir, file));
    }
  }
}

function isDrive(url) {
  return /^https?:\/\/(drive|docs)\.google\.com\//.test(url) || /^https?:\/\/(www\.)?dropbox\.com\//.test(url);
}

function badgeFor(url) {
  return /dropbox\.com/.test(url) ? 'Dropbox' : 'Google Drive';
}

function fromV8(slug) {
  const file = v8JsonBySlug.get(slug);
  if (!file) return null;
  const guide = JSON.parse(fs.readFileSync(file, 'utf8'));
  const res = guide.resources || {};
  const notes = guide.resource_notes || {};
  const map = (items) =>
    (items || [])
      .filter((item) => item.url && isDrive(item.url))
      .map((item) => {
        const note = notes[item.url] || {};
        return {
          title: note.clean_title || item.title || 'Google Drive library',
          url: item.url,
          badge: badgeFor(item.url),
          desc: note.note || item.raw_hint || '',
        };
      });
  return {
    tier2: map(res.tier2_primary_drives),
    tier5: map(res.tier5_supplementary_drives),
  };
}

function fromIeltsMarkdown() {
  const file = path.join(v8Root, '01_standardized_tests/ielts_GUIDE.md');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const lineRe = /^-\s+\*\*\[Weight:[^\]]+\]\*\*\s+\*\*(.+?)\*\*\s*(.*?)\s+—\s+(https?:\/\/\S+)\s*$/;
  const parse = (from, to) => {
    const out = [];
    let inSection = false;
    for (const line of lines) {
      if (line.startsWith(from)) {
        inSection = true;
        continue;
      }
      if (inSection && to && line.startsWith(to)) break;
      if (!inSection) continue;
      const m = line.match(lineRe);
      if (!m) continue;
      const url = m[3];
      if (!isDrive(url)) continue;
      const desc = m[2].replace(/^\([^)]*\)\s*—\s*/, '').trim();
      out.push({ title: m[1].trim(), url, badge: badgeFor(url), desc });
    }
    return out;
  };
  return {
    tier2: parse('### 2.', '### 3.'),
    tier5: parse('### 5.', null),
  };
}

let updated = 0;
let tier2Total = 0;
let tier5Total = 0;
const missing = [];

for (const file of fs.readdirSync(guidesDir).filter((f) => f.endsWith('.json'))) {
  const slug = file.slice(0, -'.json'.length);
  const full = path.join(guidesDir, file);
  const guide = JSON.parse(fs.readFileSync(full, 'utf8'));
  const restored = slug === 'ielts' ? fromIeltsMarkdown() : fromV8(slug);

  if (!restored) {
    missing.push(slug);
    continue;
  }

  const res = guide.resources || {};
  const nextResources = {
    tier1: res.tier1 || [],
    tier2: restored.tier2,
    tier3: res.tier3 || [],
    tier4: res.tier4 || [],
  };
  if (res.tier4Notice) nextResources.tier4Notice = res.tier4Notice;
  nextResources.tier5 = restored.tier5;
  guide.resources = nextResources;

  tier2Total += restored.tier2.length;
  tier5Total += restored.tier5.length;
  updated++;

  if (dry) {
    console.log(slug, `t2=${restored.tier2.length}`, `t5=${restored.tier5.length}`);
  } else {
    fs.writeFileSync(full, `${JSON.stringify(guide, null, 2)}\n`, 'utf8');
  }
}

console.log(
  `${dry ? 'DRY RUN' : 'UPDATED'}: ${updated} guides · ${tier2Total} primary Drive links · ${tier5Total} supplementary Drive links · ${tier2Total + tier5Total} total`
);
if (missing.length) console.log('MISSING V8 SOURCE:', missing.join(', '));
