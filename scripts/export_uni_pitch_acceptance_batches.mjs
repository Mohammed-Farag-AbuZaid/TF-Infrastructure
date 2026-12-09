import fs from 'node:fs';
import path from 'node:path';

const UNIS_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated/universities.json'
);
const VERIFIED_DIR = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/uni-pitch-verified'
);
const OUT_DIR = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/uni-pitch-batches'
);
const BATCH_SIZE = 50;

const unis = JSON.parse(fs.readFileSync(UNIS_PATH, 'utf8'));

const verifiedIds = new Set();
if (fs.existsSync(VERIFIED_DIR)) {
  for (const fname of fs.readdirSync(VERIFIED_DIR)) {
    if (!fname.endsWith('.json')) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(VERIFIED_DIR, fname), 'utf8'));
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.uniId !== undefined) verifiedIds.add(Number(item.uniId));
        }
      }
    } catch {
      // Ignore malformed archive files
    }
  }
}

const pending = unis.filter((u) => !verifiedIds.has(Number(u.uniId)));

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const entry of fs.readdirSync(OUT_DIR)) {
  if (/^batch-\d+\.md$|^index\.md$/i.test(entry)) {
    fs.unlinkSync(path.join(OUT_DIR, entry));
  }
}

const totalBatches = Math.ceil(pending.length / BATCH_SIZE);
const pad2 = (n) => String(n).padStart(2, '0');

const PROMPT_HEADER = `Research EVERY university in this JSON batch using its official website, official Common Data Set / admissions statistics, and authoritative university editorial profiles (reference date: 2026-12-08). Return precise paid vs. scholarship acceptance rates AND a catchy, authentic, human-written distinctive profile for each university.

PART A — PAID vs. SCHOLARSHIP ACCEPTANCE RATES:
1. \`acceptance_rate_paid\` (string):
   - Verified general / self-funded international or overall admission acceptance rate (e.g., \`"~3.6% overall (~1,900 of 54,000 applicants)"\`, \`"~42% general admissions"\`, \`"~15–20% (estimated for international applicants)"\`, or \`"Tuition-free public entry (grade cutoff / entrance exam)"\`).
   - Do NOT invent fake precision — use clean verified figures or explicitly label \`(estimated)\` when derived from national/institutional cohorts.
2. \`acceptance_rate_scholarship\` (string):
   - Verified acceptance / selection rate specifically for **full or major merit/need-based scholarships open to international / Egyptian applicants** (e.g., \`"Need-blind (~3.6%, meets 100% demonstrated need for all admits)"\`, \`"<1% (~20–30 full-ride merit scholars out of thousands of applicants)"\`, \`"~2–5% (Chevening / CSC / MEXT / DAAD government-funded route, estimated)"\`, or \`"No full international undergraduate scholarships available (paid or external aid only)"\`).
3. \`acceptance_rate_scholarship_estimated\` (boolean):
   - \`false\` ONLY when officially published or directly calculable from official published scholar/applicant counts or explicit need-blind policy; otherwise \`true\`.
4. \`acceptance_rate_notes\` (string):
   - 1 crisp sentence explaining key differences (need-blind vs need-aware, UG vs PG scholarship competitiveness, or main external full-funding channels for Egyptians).

PART B — CATCHY, HUMAN-WRITTEN DISTINCTIVE PROFILE (WHAT MAKES THIS UNIVERSITY SPECIAL):
Ground this in the university's **real editorial voice** — official "About / Why Study Here / Signature Strengths" pages or authoritative student/editorial guides (e.g., QS, Times Higher Education, Fiske Guide, university newsroom).
- **Anti-AI-Slop Ban:** NEVER use cliché AI phrasing like *"nestled in the heart of"*, *"boasts a rich tapestry"*, *"cutting-edge facilities"*, *"diverse and vibrant community"*, *"fosters innovation and excellence"*, or *"holistic development"*. Write vivid, specific, memorable human prose naming real labs, traditions, famous breakthroughs, co-op/research models, city vibe, or signature facts.
1. \`distinctive_pitch\` (string, 2–3 punchy sentences): Catchy editorial snapshot explaining **what actually makes this specific university famous or unlike anywhere else** (e.g., MIT's "Mens et Manus" hack culture + UROP paid undergrad research; Waterloo's mandatory 2-year paid co-op pipeline; Bologna's 1088 founding as the world's oldest continuously operating university; ETH Zurich's Einstein legacy & CHF 1,500/yr near-free tuition).
2. \`distinctive_highlights\` (array of exactly 3 short concrete strings): 3 ultra-specific signature facts/traditions/assets (no generic bullets).
3. \`source_url\` (string): Official university "About" / "Admissions Facts" / editorial profile URL used.

OUTPUT FORMAT:
Return ONLY a valid JSON array with one object per university (keep \`uniId\` exact) containing ALL these keys:
\`uniId\`, \`acceptance_rate_paid\`, \`acceptance_rate_scholarship\`, \`acceptance_rate_scholarship_estimated\`, \`acceptance_rate_notes\`, \`distinctive_pitch\`, \`distinctive_highlights\`, \`source_url\`.`;

const indexRows = [];

for (let b = 0; b < totalBatches; b++) {
  const start = b * BATCH_SIZE;
  const slice = pending.slice(start, start + BATCH_SIZE);
  const batchNum = pad2(b + 1);
  const fileName = `batch-${batchNum}.md`;

  const payload = slice.map((u) => ({
    uniId: u.uniId,
    name: u.name,
    country: u.country,
    qsRank: u.qsRank ?? null,
    website: u.website,
    wayCount: u.wayCount ?? u.waysFound ?? 0,
  }));

  const md = `# University Acceptance Rates & Distinctive Pitch Batch ${batchNum} / ${pad2(totalBatches)} (Unis ${start + 1}–${start + slice.length})

${PROMPT_HEADER}

\`\`\`json
${JSON.stringify(payload, null, 2)}
\`\`\`
`;

  fs.writeFileSync(path.join(OUT_DIR, fileName), md, 'utf8');
  indexRows.push(
    `| ${batchNum} | [${fileName}](./${fileName}) | ${slice.length} | ${slice[0].name} → ${slice[slice.length - 1].name} |`
  );
}

const indexMd = `# University Acceptance Rates & Distinctive Pitch Batches Index

- **Total Pending Universities:** ${pending.length} (out of ${unis.length}; excluded ${verifiedIds.size})
- **Batch Size:** ${BATCH_SIZE}
- **Total Batches:** ${totalBatches} (\`batch-01.md\` to \`batch-${pad2(totalBatches)}.md\`)
- **Fields:** \`acceptance_rate_paid\`, \`acceptance_rate_scholarship\`, \`acceptance_rate_scholarship_estimated\`, \`acceptance_rate_notes\`, \`distinctive_pitch\`, \`distinctive_highlights\`, \`source_url\`

| Batch | File | Count | Range |
| --- | --- | --- | --- |
${indexRows.join('\n')}
`;

fs.writeFileSync(path.join(OUT_DIR, 'index.md'), indexMd, 'utf8');
console.log(
  `Exported ${pending.length} universities into ${totalBatches} batches at ${OUT_DIR}`
);
