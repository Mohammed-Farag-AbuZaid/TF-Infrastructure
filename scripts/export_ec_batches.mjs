import fs from 'node:fs';
import path from 'node:path';

const ECS_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/annual-extracurriculars.json'
);
const OUT_DIR = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/ec-batches');
const BATCH_SIZE = 50;

const ecs = JSON.parse(fs.readFileSync(ECS_PATH, 'utf8'));
fs.mkdirSync(OUT_DIR, { recursive: true });

// Remove stale batch-*.md files before writing
for (const entry of fs.readdirSync(OUT_DIR)) {
  if (/^batch-\d+\.md$|^all-batches-index\.md$/i.test(entry)) {
    fs.unlinkSync(path.join(OUT_DIR, entry));
  }
}

const totalBatches = Math.ceil(ecs.length / BATCH_SIZE);
const pad2 = (n) => String(n).padStart(2, '0');

const PROMPT_HEADER = `Verify and audit EVERY activity in this JSON batch using official websites and live web search (reference date: 2026-12-08). Do NOT copy unverified existing values — fact-check every field against the live program page.

STRICT VERIFICATION RULES:
1. **Both Official Links Required (NO blogs/aggregators):**
   - \`official_website\`: Official program/organization homepage URL. NEVER use third-party scholarship aggregators/blogs (e.g., \`scholarships365.info\`, \`jobsbudy.com\`, \`brightscholarship.com\`, \`opportunitiescorners.com\`).
   - \`official_apply_or_dates_url\`: Exact direct application form, registration portal, or admissions/dates page. NEVER return a root homepage when an apply/registration/admissions URL exists, NEVER return \`accounts.google.com\` sign-in redirects, \`drive.google.com/abuse\`, or generic category pages.
   - \`apply_link_type\`: Must be one of \`"direct_form"\`, \`"admissions_portal"\`, or \`"program_page"\`.
2. **No-Null Dates Policy (Reference Date: \`2026-12-08\`):**
   - **If open right now on 2026-12-08:** Return the verified active 2026/2027 \`open_date\` and \`deadline_date\` (\`YYYY-MM-DD\`) with \`"date_estimated": false\`.
   - **If not open yet / upcoming cycle:** Search last year's exact cycle dates, project the upcoming cycle's \`open_date\` and \`deadline_date\` (\`YYYY-MM-DD\`), set \`"date_estimated": true\`, and quote last year's exact dates in \`verification_notes\`.
   - **Null dates allowed ONLY when \`"is_rolling": true\`** (applications genuinely open continuously year-round). All non-rolling programs MUST have both \`open_date\` and \`deadline_date\`.
   - **Discontinued / defunct programs:** Set \`"discontinued": true\` and explain in \`verification_notes\`.
3. **Classification Audit (Fix Mistakes):**
   - Verify whether existing \`category\` and \`common_app_type\` accurately fit what the program actually does — do NOT keep wrong classifications (e.g., an entrepreneurship/research program mislabeled under workshops or summer programs).
   - \`category\` MUST be chosen from this exact list:
     \`"Coding & Cybersecurity"\`, \`"Entrepreneurship & Pitch"\`, \`"Essays, Writing & Humanities"\`, \`"Leadership, Diplomacy & MUN"\`, \`"Math & Science Olympiads"\`, \`"National Youth & Tech Chapters"\`, \`"Robotics & Hardware"\`, \`"Science & Research"\`, \`"Summer & Pre-College Programs"\`, \`"Volunteering & Community Service"\`
   - \`common_app_type\` MUST be chosen from this exact list:
     \`"Academic"\`, \`"Art"\`, \`"Career-Oriented"\`, \`"Community Service (Volunteer)"\`, \`"Computer/Technology"\`, \`"Cultural"\`, \`"Debate/Speech"\`, \`"Environmental"\`, \`"Foreign Exchange"\`, \`"Journalism/Publication"\`, \`"Research"\`, \`"Robotics"\`, \`"Science/Math"\`, \`"Social Justice"\`, \`"Student Govt./Politics"\`
4. **Full Accuracy Audit:**
   - Fact-check and correct \`organizer\` (real organization name — fix placeholder values like \`"Workshops"\` or \`"Other"\`), \`egypt_eligibility\`, \`cost_bucket\`, and \`summary_en\`.
   - \`egypt_eligibility\` MUST be one of: \`"Open Worldwide (Including Egypt)"\`, \`"Egypt-Specific Program"\`, \`"Egypt National Qualifier → Global Finals"\`, \`"Open to Egyptians"\`, \`"International / Check Passport Rules"\`
   - \`cost_bucket\` MUST be one of: \`"Free"\`, \`"Fully Funded"\`, \`"Partially Funded"\`, \`"Paid / Financial Aid"\`, \`"Varies"\`

OUTPUT FORMAT:
Return ONLY a valid JSON array containing one object per item (keep \`id\` exact) with these keys:
\`id\`, \`organizer\`, \`official_website\`, \`official_apply_or_dates_url\`, \`apply_link_type\`, \`open_date\`, \`deadline_date\`, \`date_estimated\`, \`is_rolling\`, \`discontinued\`, \`common_app_type\`, \`category\`, \`egypt_eligibility\`, \`cost_bucket\`, \`summary_en\`, \`verification_notes\`.`;

const indexRows = [];

for (let b = 0; b < totalBatches; b++) {
  const start = b * BATCH_SIZE;
  const slice = ecs.slice(start, start + BATCH_SIZE);
  const batchNum = pad2(b + 1);
  const fileName = `batch-${batchNum}.md`;

  const payload = slice.map((e) => ({
    id: e.id,
    name_en: e.name_en,
    organizer: e.organizer ?? null,
    official_website: e.official_website ?? null,
    official_apply_or_dates_url: e.official_apply_or_dates_url ?? null,
    open_date: e.open_date ?? null,
    deadline_date: e.deadline_date ?? null,
    date_estimated: Boolean(e.date_estimated),
    is_rolling: Boolean(e.is_rolling),
    common_app_type: e.common_app_type ?? null,
    category: e.category ?? null,
    egypt_eligibility: e.egypt_eligibility ?? null,
    cost_bucket: e.cost_bucket ?? null,
    url_ok: e.url_ok ?? null,
    summary_en: e.summary_en ?? null,
  }));

  const md = `# Extracurriculars Verification Batch ${batchNum} / ${pad2(totalBatches)} (Items ${start + 1}–${start + slice.length})

${PROMPT_HEADER}

\`\`\`json
${JSON.stringify(payload, null, 2)}
\`\`\`
`;

  fs.writeFileSync(path.join(OUT_DIR, fileName), md, 'utf8');
  indexRows.push(
    `| ${batchNum} | [${fileName}](./${fileName}) | ${slice.length} | ${slice.map((x) => x.name_en).join(', ')} |`
  );
}

const indexMd = `# Extracurriculars Verification Batches Index

- **Total Activities:** ${ecs.length}
- **Batch Size:** ${BATCH_SIZE}
- **Total Batches:** ${totalBatches} (\`batch-01.md\` to \`batch-${pad2(totalBatches)}.md\`)
- **Source:** \`TF-Infrastructure/05-web-portals/news-portal/src/data/annual-extracurriculars.json\`

| Batch | File | Count | Activities |
| --- | --- | --- | --- |
${indexRows.join('\n')}
`;

fs.writeFileSync(path.join(OUT_DIR, 'all-batches-index.md'), indexMd, 'utf8');

console.log(`Exported ${ecs.length} activities into ${totalBatches} batches at ${OUT_DIR}`);
