import fs from 'node:fs';
import path from 'node:path';

const BASE = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated');
const VERIFIED_DIR = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/uni-batches-verified');
const OUT_DIR = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/uni-batches');
const MAX_UNIS = 7;
const MAX_WAYS = 17;
const MAX_JSON_BYTES = 85 * 1024;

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

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const f of fs.readdirSync(OUT_DIR)) {
  if (/^batch-\d+\.md$|^index\.md$/.test(f)) {
    fs.unlinkSync(path.join(OUT_DIR, f));
  }
}

const PROMPT = `You are a meticulous senior admissions & scholarship researcher. Reference date: 2026-12-07.

DEEP LIVE RESEARCH PROTOCOL (MANDATORY):
You MUST actively use live web search and open official pages/PDFs for EVERY university and EVERY funding way. NEVER rely on memory alone or fabricate numbers. Always generate and export the downloadable \`verified-batch.json\` file at the end — NEVER abort without exporting the file. If a specific page is unreachable or a figure is unpublished after searching, set only that field to \`null\` and document why in \`verification_notes\`.

For EACH university, run dedicated targeted official searches (\`site:<university-domain> ...\`) across all 6 tracks before writing the JSON:
1. **Undergraduate Admissions & Calendar:** official apply portal, application fee + waivers, early/regular/rolling round open & close dates.
2. **Master's & PhD Admissions & Calendar:** graduate portal, taught vs research deadlines, whether cold-emailing a PhD supervisor is mandatory before applying, application fees.
3. **Official International Tuition & Fee Schedule:** exact annual international tuition by degree & faculty range WITH currency and academic year (re-search site-specific fee schedules before leaving \`null\`).
4. **English & Standardized Tests:** verified minimum overall + EVERY sub-score (IELTS Academic, TOEFL iBT including post-21 Jan 2026 1–6 scale if adopted, PTE, Duolingo — catch scraped typos like sub-scores listed as overall), exact exemption/waiver rules, and SAT/ACT/GRE/GMAT policy.
5. **Egyptian Qualifications & Practical Reality:** check the university's official country/international equivalency page for Egypt — exact Thanaweya Amma % rules (direct entry vs mandatory Foundation Year / Studienkolleg / 1 university year), American Diploma (GPA + SAT/ACT/APs), IGCSE/A-Level minimums, Egyptian Bachelor's grade/GPA equivalence for Master's/PhD, plus visa/financial-proof/blocked-account/TB/ATAS rules.
6. **Deep Funding Audit + Proactive Discovery of MORE Funding Ways (QUALITY FIRST):**
   - First, open the official page of EVERY existing \`way\` in the input JSON (preserve exact \`uniId\` + \`wayNo\`; never drop an entry — flag discontinued, domestic-only, or university-ineligible ways honestly with \`"egypt_eligibility": "not_eligible"\` or \`"discontinued": true\`).
   - Second, **actively search for MORE official funding ways** open to Egyptian applicants at this university across all degree levels: university-exclusive merit/entrance scholarships, international need-based financial aid, tuition waivers, graduate RA/TA assistantships, named college/faculty fellowships, Egypt/Arab/Africa-specific endowments, and major national/government/bilateral scholarships confirmed valid at this university.
   - **NEVER sacrifice quality for quantity:** ONLY add a new funding way (\`"wayNo": null, "is_new": true\`) if you verified it on an official source, confirmed it actually applies to this specific university, and captured its real coverage, eligibility, dates, and direct official URL. Never pad with generic, unverified, or wrong-country scholarships.

HIGH-VALUE QUALITY STANDARD (ZERO FLUFF):
- NEVER write vague filler ("strong academic performance", "competitive GPA", "varies by program", "check website" alone). Always provide concrete numbers, published thresholds/ranges, required scores, document counts, and named exceptions.
- Every funding way MUST state exact financial value (tuition %/amount, monthly/annual living stipend + currency, duration, travel/insurance, whether it genuinely covers local living costs), automatic vs separate application flow, exact dates (\`YYYY-MM-DD\`), and practical Egyptian eligibility notes (including return-home bonds or military/visa caveats).
- Use ONLY real, working official URLs (\`https://...\` on official university, government, or scholarship-provider domains). NEVER cite Reddit, Quora, blogs, third-party aggregators, or internal citation tokens (like \`52†L113-L121\`).

STRICT JSON SCHEMA:
For each university object:
- \`"uniId"\`, \`"name"\`, \`"live_search_used": true\`, \`"website"\`, \`"admissions_portal_url"\`, \`"egypt_notes"\`, \`"sources": [...]\`, \`"verification_notes"\`
- \`"levels"\`: \`{ "bachelor": {...}, "master": {...}, "phd": {...} }\`, each with:
  \`"portal_url"\`, \`"intake_label"\`, \`"open_date"\`, \`"deadline_date"\`, \`"date_estimated"\` (boolean — if \`true\`, quote last cycle's exact dates & URL in \`"notes"\`), \`"english_requirements"\`, \`"english_waiver"\`, \`"standardized_tests"\`, \`"academic_requirements"\`, \`"required_documents"\` (array), \`"tuition_international"\`, \`"application_fee"\`, \`"notes"\`.
- \`"ways"\`: array of objects, each with ALL of these exact keys:
  \`"uniId"\`, \`"wayNo"\` (number for existing, \`null\` for new), \`"is_new"\` (boolean), \`"discontinued"\` (boolean), \`"title"\`, \`"provider"\`, \`"scope"\` (\`"university"\` | \`"external_program"\`), \`"coverage"\` (\`"full"\` | \`"partial"\` ONLY), \`"degree_levels"\` (array from \`["bachelor", "master", "phd"]\`), \`"egypt_eligibility"\` (\`"confirmed"\` | \`"likely"\` | \`"not_eligible"\` ONLY), \`"apply_url"\`, \`"open_date"\`, \`"deadline_date"\`, \`"date_estimated"\` (boolean), \`"is_rolling"\` (boolean), \`"intake_label"\`, \`"date_notes"\`, \`"what_it_covers"\`, \`"eligibility"\`, \`"requirements"\`, \`"how_to_apply"\`, \`"egypt_notes"\`, \`"sources"\` (array of real official URLs).

SELF-AUDIT BEFORE EXPORT:
Before exporting, re-check for any \`null\` tuition/date/URL or vague text and run one more targeted official query to fill it. Validate that the JSON has zero syntax errors (no trailing commas, valid UTF-8, valid enums).

OUTPUT FORMAT (CRITICAL):
Always generate and provide the final result as a **single downloadable \`.json\` file** (named \`verified-batch.json\`) containing ONLY one valid JSON array \`[ ... ]\` with one complete object per university. Do NOT split across multiple files, do NOT truncate, and do NOT include commentary inside the JSON file.`;

const remainingUnis = unis.filter((u) => !doneIds.has(u.uniId));

const allRecords = remainingUnis.map((u) => {
  const a = adm[String(u.uniId)] || {};
  const wn = win[String(u.uniId)] || {};
  const record = {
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
  return {
    record,
    waysCount: record.ways.length,
    jsonBytes: Buffer.byteLength(JSON.stringify(record, null, 2)),
  };
});

const batches = [];
let cur = [];
let curWays = 0;
let curBytes = 0;
for (const item of allRecords) {
  const wouldExceedUnis = cur.length >= MAX_UNIS;
  const wouldExceedWays = cur.length > 0 && curWays + item.waysCount > MAX_WAYS;
  const wouldExceedBytes = cur.length > 0 && curBytes + item.jsonBytes > MAX_JSON_BYTES;
  if (wouldExceedUnis || wouldExceedWays || wouldExceedBytes) {
    batches.push(cur);
    cur = [];
    curWays = 0;
    curBytes = 0;
  }
  cur.push(item);
  curWays += item.waysCount;
  curBytes += item.jsonBytes;
}
if (cur.length > 0) batches.push(cur);

const total = batches.length;
const padLen = String(total).length;
const indexRows = [];
let maxFileKb = 0;
let maxFileName = '';

for (let b = 0; b < total; b++) {
  const slice = batches[b].map((x) => x.record);
  const num = String(b + 1).padStart(padLen, '0');
  const file = `batch-${num}.md`;
  const md = `# University Verification Batch ${num}/${total} (uniId ${slice[0].uniId}–${slice[slice.length - 1].uniId})\n\n${PROMPT}\n\n\`\`\`json\n${JSON.stringify(slice, null, 2)}\n\`\`\`\n`;
  fs.writeFileSync(path.join(OUT_DIR, file), md, 'utf8');
  const kb = Math.round(Buffer.byteLength(md) / 1024);
  if (kb > maxFileKb) {
    maxFileKb = kb;
    maxFileName = file;
  }
  const waysCount = slice.reduce((s, x) => s + x.ways.length, 0);
  indexRows.push(`| ${num} | [${file}](./${file}) | ${slice.length} | ${waysCount} | ${kb} KB | ${slice.map((x) => `${x.uniId}: ${x.name}`).join('; ')} |`);
}

fs.writeFileSync(
  path.join(OUT_DIR, 'index.md'),
  `# Unverified University Verification Batches\n\n- **Already Verified & Excluded:** ${doneIds.size} universities\n- **Remaining Unverified Universities:** ${remainingUnis.length}\n- **Chunking:** 1–${MAX_UNIS} universities per file (uncompacted full data + full funding ways), capped at <= ${MAX_WAYS} funding ways and <= ${Math.round(MAX_JSON_BYTES / 1024)} KB JSON per file\n- **Usage Tip:** Upload **1 batch file per chat message**.\n- **Total Batches:** ${total} (\`batch-${'1'.padStart(padLen, '0')}.md\` to \`batch-${String(total).padStart(padLen, '0')}.md\`)\n- **Largest File:** \`${maxFileName}\` (${maxFileKb} KB)\n\n| Batch | File | Unis | Ways | Size | Universities |\n| --- | --- | --- | --- | --- | --- |\n${indexRows.join('\n')}\n`,
  'utf8'
);

console.log(`Excluded ${doneIds.size} verified universities. Exported ${remainingUnis.length} unverified universities into ${total} uncompacted batches (1-${MAX_UNIS} unis/batch, max ${maxFileKb} KB at ${maxFileName}) at ${OUT_DIR}`);
console.log('First 5:', indexRows.slice(0, 5).map((r) => r.split('|').slice(1, 6).join('|').trim()));
console.log('Last 3:', indexRows.slice(-3).map((r) => r.split('|').slice(1, 6).join('|').trim()));
