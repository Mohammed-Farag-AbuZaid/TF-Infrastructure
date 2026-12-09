import fs from 'node:fs';
import path from 'node:path';

const ECS_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/annual-extracurriculars.json'
);
const VERIFIED_DIR = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/ec-aid-acceptance-verified'
);
const OUT_DIR = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/ec-aid-acceptance-batches'
);
const BATCH_SIZE = 50;

const TARGET_BUCKETS = new Set(['Paid / Financial Aid', 'Partially Funded', 'Paid', 'Varies']);

const ecs = JSON.parse(fs.readFileSync(ECS_PATH, 'utf8'));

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
      // Ignore malformed archive files
    }
  }
}

const targets = ecs.filter((e) => TARGET_BUCKETS.has(e.cost_bucket));
const pending = targets.filter((e) => !verifiedIds.has(String(e.id)));

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const entry of fs.readdirSync(OUT_DIR)) {
  if (/^batch-\d+\.md$|^index\.md$/i.test(entry)) {
    fs.unlinkSync(path.join(OUT_DIR, entry));
  }
}

const totalBatches = Math.ceil(pending.length / BATCH_SIZE);
const pad2 = (n) => String(n).padStart(2, '0');

const PROMPT_HEADER = `Audit EVERY activity in this JSON batch (reference date: 2026-12-08) to separate **full-pay/general acceptance rate** vs. **fully-funded / full-financial-aid acceptance rate** specifically for Egyptian / international applicants.

RULES:
1. Check the official admissions & financial-aid pages for each program:
   - \`acceptance_rate_paid\`: Acceptance rate for full-pay or general applicants (e.g., \`"~14% overall (~2,000 of 14,000+)"\`, \`"Open registration (paid entry)"\`, or \`null\` if fee is only for travel/exam rather than admissions).
   - \`acceptance_rate_funded\`: Acceptance rate specifically for **full financial aid / full-ride scholarship** spots available to Egyptian/international students (e.g., \`"~2–4% (estimated for full international need-based aid)"\`, \`"Need-blind (~10–13%, same as overall)"\`, \`"No international financial aid available (0% funded seats)"\`, or \`null\` ONLY if program has no funded/aid track at all and is strictly uniform paid).
   - \`acceptance_rate_funded_estimated\`: \`false\` ONLY if officially published or directly calculable from official cohort/aid figures; otherwise \`true\`.
   - \`financial_aid_notes\`: 1–2 concise factual sentences explaining whether aid is need-blind vs need-aware, tuition-only vs airfare+stipend included, exact Egyptian eligibility for aid, or pay-to-play caveat.
   - Do NOT invent fake precision — use clean ranges (\`~2–4%\`) when estimating and state why in \`financial_aid_notes\`.

OUTPUT FORMAT:
Return ONLY a valid JSON array with one object per item (keep \`id\` exact) with these keys:
\`id\`, \`acceptance_rate_paid\`, \`acceptance_rate_funded\`, \`acceptance_rate_funded_estimated\`, \`financial_aid_notes\`.`;

const indexRows = [];

for (let b = 0; b < totalBatches; b++) {
  const start = b * BATCH_SIZE;
  const slice = pending.slice(start, start + BATCH_SIZE);
  const batchNum = pad2(b + 1);
  const fileName = `batch-${batchNum}.md`;

  const payload = slice.map((e) => ({
    id: e.id,
    name_en: e.name_en,
    cost_bucket: e.cost_bucket,
    cost_details_en: e.cost_details_en ?? null,
    official_website: e.official_website,
    official_apply_or_dates_url: e.official_apply_or_dates_url,
    acceptance_rate_current: e.acceptance_rate ?? null,
    benefits: e.benefits ?? null,
  }));

  const md = `# Paid vs. Funded Acceptance Rate Batch ${batchNum} / ${pad2(totalBatches)} (Items ${start + 1}–${start + slice.length})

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

const indexMd = `# Paid vs. Funded Acceptance Rate Batches Index

- **Target Subset:** ${targets.length} programs with \`cost_bucket\` in \`Paid / Financial Aid\`, \`Partially Funded\`, \`Paid\`, or \`Varies\` (excluding \`Free\` and \`Fully Funded\` programs)
- **Pending:** ${pending.length} | **Already Verified:** ${verifiedIds.size}
- **Total Batches:** ${totalBatches} (\`batch-01.md\` to \`batch-${pad2(totalBatches)}.md\`)

| Batch | File | Count | Sample Activities |
| --- | --- | --- | --- |
${indexRows.join('\n')}
`;

fs.writeFileSync(path.join(OUT_DIR, 'index.md'), indexMd, 'utf8');
console.log(
  `Exported ${pending.length} paid/mixed activities into ${totalBatches} batches at ${OUT_DIR}`
);
