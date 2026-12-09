import fs from 'node:fs';
import path from 'node:path';

const ECS_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/annual-extracurriculars.json'
);
const VERIFIED_DIR = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/ec-enrichment-verified'
);
const OUT_DIR = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/ec-enrichment-batches'
);
const BATCH_SIZE = 50;

const ecs = JSON.parse(fs.readFileSync(ECS_PATH, 'utf8'));

// Dynamically exclude any ec ID already archived as enriched
const verifiedIds = new Set();
if (fs.existsSync(VERIFIED_DIR)) {
  for (const fname of fs.readdirSync(VERIFIED_DIR)) {
    if (!fname.endsWith('.json')) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(VERIFIED_DIR, fname), 'utf8'));
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.id) verifiedIds.add(String(item.id));
        }
      }
    } catch {
      // Ignore malformed archive files during exclusion scan
    }
  }
}

const pending = ecs.filter((e) => !verifiedIds.has(String(e.id)));

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const entry of fs.readdirSync(OUT_DIR)) {
  if (/^batch-\d+\.md$|^index\.md$/i.test(entry)) {
    fs.unlinkSync(path.join(OUT_DIR, entry));
  }
}

const totalBatches = Math.ceil(pending.length / BATCH_SIZE);
const pad2 = (n) => String(n).padStart(2, '0');

const PROMPT_HEADER = `Critically audit, enrich, and score EVERY extracurricular activity in this JSON batch using official websites and live web evidence (reference date: 2026-12-08). Do NOT copy unverified fields — fact-check existing URLs, dates, audience, eligibility, and classification, AND add precise new fields below.

PART A — NEW REQUIRED ENRICHMENT FIELDS:
1. \`duration\` (string): Exact realistic time span / commitment (e.g. \`"6 weeks (Jun–Aug, full-time)"\`, \`"10 months (Sep–Jun weekly rounds)"\`, \`"48 hours (weekend hackathon)"\`, \`"Ongoing / flexible (5–10 hrs/week)"\`).
2. \`benefits\` (string): Concrete, verified outcomes only — funding/full-ride travel/stipend amounts, prize money, mentorship, peer-reviewed publication, college credit, or selective recognition. Never generic fluff.
3. \`requirements\` (string): Concrete verified eligibility & deliverables — exact grade/age limits (note High School vs Undergraduate rules), Egyptian citizenship/residency status, prerequisites/GPA/skills, team vs solo, and required application materials/project deliverable.
4. \`acceptance_rate\` (string) & \`acceptance_rate_estimated\` (boolean):
   - Cite verified selectivity cleanly: e.g. \`"~1–2% (~80 of 4,000+ applicants)"\`, \`"<1% advance from regional qualifiers to global finals"\`, \`"~15–20% (estimated)"\`, or \`"Open registration (no cap); top ~5% win awards"\`.
   - Set \`"acceptance_rate_estimated": false\` ONLY when published on an official page or directly calculable from verified official applicant/cohort counts; otherwise \`true\`. NEVER invent fake decimal percentages.

PART B — CRITICAL CALIBRATED EVALUATION (ANTI-INFLATION RUBRIC — DO NOT GIVE EVERYTHING 8–10):
Score each activity rigorously relative to ALL competitive opportunities available to ambitious Egyptian students:
- \`importance_score\` (integer \`1\`–\`10\`, Admissions & Career Weight):
  - \`10\`: Global Flagships (<1–2% selectivity, recognized by Harvard/MIT/global employers — e.g. IMO, IPhO, RSI, ISEF Grand Award, Google Summer of Code)
  - \`8–9\`: Tier-1 Selective (strong national/international merit distinction, ~2–15% acceptance — e.g. YYGS, TechGirls, PROMYS, ECPC finalists, Stanford SUMaC)
  - \`6–7\`: Tier-2 Solid Merit / Structured Program (competitive regional/national honors or quality peer-reviewed/mentored work)
  - \`4–5\`: Tier-3 Accessible / Open-Entry / Pay-to-Play (paid pre-college summer schools with weak aid, open-entry online contests unless you place top 1%, participation clubs)
  - \`1–3\`: Minimal selective differentiation / passive certificate / participation-only
- \`popularity_score\` (integer \`1\`–\`10\`, Demand & Recognition Scale globally + in Egypt/MENA):
  - \`9–10\`: Household name among STEM/top-tier applicants in Egypt & globally (ISEF, IMO, MUN, NASA Space Apps, YYGS)
  - \`7–8\`: Widely recognized in target communities
  - \`5–6\`: Moderately known / growing regional awareness
  - \`1–4\`: Hidden gem / niche / small annual cohort (<150 globally or newly launched)
- \`rating_score\` (number \`1.0\`–\`5.0\`, 1 decimal — Overall ROI for an Egyptian Student):
  - Weighted critically: **40%** selective impact + **25%** cost-to-value & financial accessibility for Egyptians + **20%** hands-on skill/portfolio depth + **15%** clarity & reliability.
  - **Mandatory Penalty Rule:** Expensive paid pre-college programs (\`>\$2,000\`) with little/no international financial aid for Egyptians MUST score \`rating_score <= 3.2\` and \`importance_score <= 5\` unless they have ultra-low (<5%) selective admission. High-value free/funded "hidden gems" deserve high ROI (\`4.3–4.9\`) even if \`popularity_score\` is low (\`3–5\`).
- \`evaluation_rationale\` (string): 1–2 crisp, critical sentences justifying the exact scores (call out selectivity, pay-to-play caveats, or hidden-gem ROI).

PART C — ACCURACY RE-CHECK & FIXES:
Fact-check and correct any inaccurate existing values:
- \`target_audience\`: Exact verified stage — \`"High School"\`, \`"Undergraduate"\`, or \`"High School & Undergraduate"\` (fix if wrong!).
- \`official_website\`, \`official_apply_or_dates_url\`, \`apply_link_type\` (\`"direct_form"\` | \`"admissions_portal"\` | \`"program_page"\`), \`image_url\` (direct official logo/banner URL or \`null\`), \`open_date\`, \`deadline_date\` (\`YYYY-MM-DD\`, or \`null\` ONLY if \`is_rolling: true\`), \`date_estimated\`, \`is_rolling\`, \`discontinued\` (set \`true\` ONLY if confirmed defunct/no post-2024 activity), \`organizer\`, \`egypt_eligibility\`, \`cost_bucket\`, \`category\`, \`common_app_type\`, \`verification_notes\`.
- \`category\` MUST be one of: \`"Coding & Cybersecurity"\`, \`"Entrepreneurship & Pitch"\`, \`"Essays, Writing & Humanities"\`, \`"Leadership, Diplomacy & MUN"\`, \`"Math & Science Olympiads"\`, \`"National Youth & Tech Chapters"\`, \`"Robotics & Hardware"\`, \`"Science & Research"\`, \`"Summer & Pre-College Programs"\`, \`"Volunteering & Community Service"\`.
- \`common_app_type\` MUST be one of: \`"Academic"\`, \`"Art"\`, \`"Career-Oriented"\`, \`"Community Service (Volunteer)"\`, \`"Computer/Technology"\`, \`"Cultural"\`, \`"Debate/Speech"\`, \`"Environmental"\`, \`"Foreign Exchange"\`, \`"Journalism/Publication"\`, \`"Research"\`, \`"Robotics"\`, \`"Science/Math"\`, \`"Social Justice"\`, \`"Student Govt./Politics"\`.

OUTPUT FORMAT:
Return ONLY a valid JSON array with one object per item (keep \`id\` exact) containing ALL these keys:
\`id\`, \`organizer\`, \`official_website\`, \`official_apply_or_dates_url\`, \`apply_link_type\`, \`image_url\`, \`open_date\`, \`deadline_date\`, \`date_estimated\`, \`is_rolling\`, \`discontinued\`, \`target_audience\`, \`egypt_eligibility\`, \`cost_bucket\`, \`category\`, \`common_app_type\`, \`duration\`, \`benefits\`, \`requirements\`, \`acceptance_rate\`, \`acceptance_rate_estimated\`, \`importance_score\`, \`popularity_score\`, \`rating_score\`, \`evaluation_rationale\`, \`summary_en\`, \`verification_notes\`.`;

const indexRows = [];

for (let b = 0; b < totalBatches; b++) {
  const start = b * BATCH_SIZE;
  const slice = pending.slice(start, start + BATCH_SIZE);
  const batchNum = pad2(b + 1);
  const fileName = `batch-${batchNum}.md`;

  const payload = slice.map((e) => ({
    id: e.id,
    name_en: e.name_en,
    organizer: e.organizer ?? null,
    category: e.category ?? null,
    common_app_type: e.common_app_type ?? null,
    target_audience: e.target_audience ?? null,
    egypt_eligibility: e.egypt_eligibility ?? null,
    cost_bucket: e.cost_bucket ?? null,
    official_website: e.official_website ?? null,
    official_apply_or_dates_url: e.official_apply_or_dates_url ?? null,
    open_date: e.open_date ?? null,
    deadline_date: e.deadline_date ?? null,
    date_estimated: Boolean(e.date_estimated),
    is_rolling: Boolean(e.is_rolling),
    image_url: e.image_url ?? null,
    summary_en: e.summary_en ?? null,
  }));

  const md = `# Extracurricular Enrichment & Audit Batch ${batchNum} / ${pad2(totalBatches)} (Items ${start + 1}–${start + slice.length})

${PROMPT_HEADER}

\`\`\`json
${JSON.stringify(payload, null, 2)}
\`\`\`
`;

  fs.writeFileSync(path.join(OUT_DIR, fileName), md, 'utf8');
  indexRows.push(
    `| ${batchNum} | [${fileName}](./${fileName}) | ${slice.length} | ${slice.slice(0, 4).map((x) => x.name_en).join(', ')}${slice.length > 4 ? ', ...' : ''} |`
  );
}

const indexMd = `# Extracurriculars Enrichment & Critical Audit Batches Index

- **Total Pending Activities:** ${pending.length} (out of ${ecs.length} active; excluded ${verifiedIds.size} already enriched)
- **Batch Size:** ${BATCH_SIZE}
- **Total Batches:** ${totalBatches} (\`batch-01.md\` to \`batch-${pad2(totalBatches)}.md\`)
- **Fields Added:** \`duration\`, \`benefits\`, \`requirements\`, \`acceptance_rate\`, \`acceptance_rate_estimated\`, \`importance_score\`, \`popularity_score\`, \`rating_score\`, \`evaluation_rationale\` + accuracy re-audit

| Batch | File | Count | Sample Activities |
| --- | --- | --- | --- |
${indexRows.join('\n')}
`;

fs.writeFileSync(path.join(OUT_DIR, 'index.md'), indexMd, 'utf8');
console.log(
  `Exported ${pending.length} activities (excluded ${verifiedIds.size}) into ${totalBatches} batches at ${OUT_DIR}`
);
