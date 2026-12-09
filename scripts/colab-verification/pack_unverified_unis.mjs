import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BASE = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated');
const VERIFIED_DIR = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/uni-batches-verified');
const OUT_FILE = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/scripts/colab-verification/unverified_unis_bundle.json.gz');

const doneIds = new Set();
if (fs.existsSync(VERIFIED_DIR)) {
  for (const f of fs.readdirSync(VERIFIED_DIR)) {
    if (!f.endsWith('.json')) continue;
    const arr = JSON.parse(fs.readFileSync(path.join(VERIFIED_DIR, f), 'utf8'));
    if (Array.isArray(arr)) {
      for (const u of arr) {
        if (u && u.uniId != null) doneIds.add(u.uniId);
      }
    }
  }
}

const unis = JSON.parse(fs.readFileSync(path.join(BASE, 'universities.json'), 'utf8'));
const ways = JSON.parse(fs.readFileSync(path.join(BASE, 'ways.json'), 'utf8'));
const adm = JSON.parse(fs.readFileSync(path.join(BASE, 'university-admissions.json'), 'utf8'));
const win = JSON.parse(fs.readFileSync(path.join(BASE, 'universities-verified-windows.json'), 'utf8'));

const lvRe = /\*\*Level & Coverage\*\*\s*\|\s*`([^`]+)`/i;
const eligRe = /\*\*Egypt Eligibility\*\*\s*\|\s*`([^`]+)`/i;
const portalRe = /\*\*Apply Portal\*\*\s*\|\s*(https?:\/\/[^\s|]+)/i;

function section(md, name) {
  const m = new RegExp(`^## ${name}\\s*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'im').exec(md || '');
  return m ? m[1].trim() : null;
}

const waysByUni = new Map();
for (const w of ways) {
  if (!waysByUni.has(w.uniId)) waysByUni.set(w.uniId, []);
  waysByUni.get(w.uniId).push(w);
}

const records = unis
  .filter((u) => !doneIds.has(u.uniId))
  .map((u) => {
    const a = adm[String(u.uniId)] || {};
    const wn = win[String(u.uniId)] || {};
    return {
      uniId: u.uniId,
      name: u.name,
      country: u.country,
      qs_rank: u.qsRankText || u.qsRank,
      website: u.website,
      admissions_portal_url: a.admissions_portal_url || null,
      logo_url: u.logo_url || null,
      banner_url: u.banner_url || null,
      current_intake_windows: {
        ug_months: wn.ugMonths || [],
        pg_months: wn.pgMonths || [],
        portal: wn.portal || null,
      },
      current_levels: a.levels || null,
      current_general: {
        english_requirements_md: a.english_requirements_md || null,
        standardized_tests_md: a.standardized_tests_md || null,
        gpa_and_academics_md: a.gpa_and_academics_md || null,
        deadlines_md: a.deadlines_md || null,
      },
      ways: (waysByUni.get(u.uniId) || []).map((w) => ({
        uniId: w.uniId,
        wayNo: w.wayNo,
        title: w.title,
        provider: w.provider,
        scope: w.scope,
        coverage: w.coverage,
        level: (lvRe.exec(w.markdown) || [])[1] || null,
        egypt_eligibility: (eligRe.exec(w.markdown) || [])[1] || null,
        apply_url: (portalRe.exec(w.markdown) || [])[1] || null,
        what_it_covers: section(w.markdown, 'What It Covers'),
        who_can_apply: section(w.markdown, 'Who Can Apply'),
        requirements: section(w.markdown, 'Requirements'),
        deadlines: section(w.markdown, 'Deadlines'),
        how_to_apply: section(w.markdown, 'How to Apply'),
        egypt_notes: section(w.markdown, 'Egypt-Specific Notes'),
        sources: w.sourceUrls || [],
      })),
    };
  });

const jsonBuf = Buffer.from(JSON.stringify(records), 'utf8');
const gzBuf = zlib.gzipSync(jsonBuf, { level: 9 });
fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, gzBuf);

console.log(JSON.stringify({
  excludedVerified: doneIds.size,
  packedUniversities: records.length,
  packedWays: records.reduce((s, r) => s + r.ways.length, 0),
  rawMB: +(jsonBuf.length / (1024 * 1024)).toFixed(2),
  gzMB: +(gzBuf.length / (1024 * 1024)).toFixed(2),
  outFile: OUT_FILE,
}, null, 2));
