import fs from 'node:fs';
import path from 'node:path';

const VERIFIED_DIR = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/data-exports/uni-batches-verified');
const DATA_DIR = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated');

const unisPath = path.join(DATA_DIR, 'universities.json');
const admPath = path.join(DATA_DIR, 'university-admissions.json');
const waysPath = path.join(DATA_DIR, 'ways.json');

const unis = JSON.parse(fs.readFileSync(unisPath, 'utf8'));
const adm = JSON.parse(fs.readFileSync(admPath, 'utf8'));
const ways = JSON.parse(fs.readFileSync(waysPath, 'utf8'));

const uniById = new Map(unis.map((u) => [u.uniId, u]));

function normTitle(t) {
  return String(t || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function buildLevelMd(lv) {
  const englishParts = [];
  if (lv.english_requirements) englishParts.push(lv.english_requirements);
  if (lv.english_waiver) englishParts.push(`**Waiver / Exemptions:** ${lv.english_waiver}`);

  const deadlinesParts = [];
  if (lv.intake_label) deadlinesParts.push(`- **Intake:** ${lv.intake_label}`);
  if (lv.open_date) deadlinesParts.push(`- **Opens:** ${lv.open_date}`);
  if (lv.deadline_date) deadlinesParts.push(`- **Deadline:** ${lv.deadline_date}${lv.date_estimated ? ' *(estimated from prior cycle)*' : ''}`);
  if (lv.application_fee) deadlinesParts.push(`- **Application Fee:** ${lv.application_fee}`);
  if (lv.notes) deadlinesParts.push(`- **Notes:** ${lv.notes}`);

  const docsMd = Array.isArray(lv.required_documents) && lv.required_documents.length
    ? lv.required_documents.map((d) => `- ${d}`).join('\n')
    : null;

  return {
    portal_url: lv.portal_url || null,
    open_date: lv.open_date || null,
    deadline_date: lv.deadline_date || null,
    date_estimated: Boolean(lv.date_estimated),
    intake_label: lv.intake_label || null,
    tuition_estimate: lv.tuition_international || null,
    application_fee: lv.application_fee || null,
    english_requirements_md: englishParts.join('\n\n') || null,
    standardized_tests_md: lv.standardized_tests || null,
    gpa_and_academics_md: lv.academic_requirements || null,
    deadlines_md: deadlinesParts.join('\n') || null,
    required_documents_md: docsMd,
  };
}

function buildWayMarkdown(w) {
  const levelsLabel = Array.isArray(w.degree_levels) && w.degree_levels.length
    ? w.degree_levels.join(', ')
    : 'all';
  const coverage = w.coverage || 'partial';
  const elig = w.egypt_eligibility || 'likely';
  const deadlineLine = w.is_rolling
    ? 'Rolling'
    : [w.open_date ? `Opens ${w.open_date}` : null, w.deadline_date ? `Closes ${w.deadline_date}${w.date_estimated ? ' (est.)' : ''}` : null]
        .filter(Boolean)
        .join(' · ') || 'See official portal';

  const lines = [
    `# ${w.title}`,
    '',
    '| Field | Value |',
    '|---|---|',
    `| **Provider** | ${w.provider || 'Official'} |`,
    `| **Level & Coverage** | \`${levelsLabel}\` · \`${coverage}\` |`,
    `| **Egypt Eligibility** | \`${elig}\` |`,
    w.intake_label ? `| **Intake** | ${w.intake_label} |` : null,
    `| **Timeline** | ${deadlineLine} |`,
    w.discontinued ? `| **Status** | \`discontinued\` |` : null,
    w.apply_url ? `| **Apply Portal** | ${w.apply_url} |` : null,
    '',
    '## What It Covers',
    w.what_it_covers || 'See official scholarship page.',
    '',
    '## Who Can Apply',
    w.eligibility || 'See official eligibility guidelines.',
    '',
    '## Requirements',
    w.requirements || 'See official requirements.',
    '',
    '## Deadlines',
    [
      w.intake_label ? `- **Intake:** ${w.intake_label}` : null,
      w.open_date ? `- **Open Date:** ${w.open_date}` : null,
      w.deadline_date ? `- **Deadline:** ${w.deadline_date}${w.date_estimated ? ' *(estimated)*' : ''}` : null,
      w.is_rolling ? '- **Rolling:** Yes' : null,
      w.date_notes ? `- **Notes:** ${w.date_notes}` : null,
    ].filter(Boolean).join('\n') || 'Check official scholarship portal.',
    '',
    '## How to Apply',
    w.how_to_apply || 'Apply via the official portal.',
    '',
    '## Egypt-Specific Notes',
    w.egypt_notes || 'Verify Egyptian applicant eligibility on the official portal.',
    '',
  ].filter((x) => x !== null);

  return lines.join('\n');
}

const jsonFiles = fs.readdirSync(VERIFIED_DIR).filter((f) => f.endsWith('.json')).sort();
let updatedUnis = 0;
let updatedWays = 0;
let addedWays = 0;
const mergedUniIds = [];

for (const jf of jsonFiles) {
  const arr = JSON.parse(fs.readFileSync(path.join(VERIFIED_DIR, jf), 'utf8'));
  if (!Array.isArray(arr) || arr.length === 0) continue;

  for (const vu of arr) {
    const id = vu.uniId;
    const key = String(id);
    const u = uniById.get(id);
    if (!u) continue;

    if (vu.website) u.website = vu.website;

    const existingAdm = adm[key] || { uniId: id, levels: {} };
    const lvObj = existingAdm.levels || {};
    for (const lvl of ['bachelor', 'master', 'phd']) {
      if (vu.levels && vu.levels[lvl]) {
        const built = buildLevelMd(vu.levels[lvl]);
        lvObj[lvl] = {
          ...(lvObj[lvl] || {}),
          ...built,
        };
      }
    }

    const bLv = vu.levels?.bachelor || {};
    const mLv = vu.levels?.master || {};
    const pLv = vu.levels?.phd || {};

    adm[key] = {
      ...existingAdm,
      uniId: id,
      admissions_portal_url: vu.admissions_portal_url || existingAdm.admissions_portal_url || null,
      ug_open_date: bLv.open_date ?? existingAdm.ug_open_date ?? null,
      ug_deadline_date: bLv.deadline_date ?? existingAdm.ug_deadline_date ?? null,
      pg_open_date: mLv.open_date ?? pLv.open_date ?? existingAdm.pg_open_date ?? null,
      pg_deadline_date: mLv.deadline_date ?? pLv.deadline_date ?? existingAdm.pg_deadline_date ?? null,
      tuition_estimate: bLv.tuition_international || mLv.tuition_international || pLv.tuition_international || existingAdm.tuition_estimate || null,
      english_requirements_md: lvObj.bachelor?.english_requirements_md || lvObj.master?.english_requirements_md || existingAdm.english_requirements_md || null,
      standardized_tests_md: lvObj.bachelor?.standardized_tests_md || lvObj.master?.standardized_tests_md || existingAdm.standardized_tests_md || null,
      gpa_and_academics_md: lvObj.bachelor?.gpa_and_academics_md || lvObj.master?.gpa_and_academics_md || existingAdm.gpa_and_academics_md || null,
      deadlines_md: lvObj.bachelor?.deadlines_md || lvObj.master?.deadlines_md || existingAdm.deadlines_md || null,
      required_documents_md: lvObj.bachelor?.required_documents_md || lvObj.master?.required_documents_md || existingAdm.required_documents_md || null,
      egypt_credential_notes: vu.egypt_notes || existingAdm.egypt_credential_notes || null,
      verified_source: Array.isArray(vu.sources) && vu.sources.length ? vu.sources[0] : existingAdm.verified_source || null,
      verification_notes: vu.verification_notes || existingAdm.verification_notes || null,
      levels: lvObj,
    };

    const uniWays = ways.filter((w) => w.uniId === id);
    let maxWayNo = uniWays.reduce((mx, w) => Math.max(mx, w.wayNo || 0), 0);

    for (const vw of vu.ways || []) {
      const md = buildWayMarkdown(vw);
      if (vw.wayNo != null && !vw.is_new) {
        const idx = ways.findIndex((w) => w.uniId === id && w.wayNo === vw.wayNo);
        if (idx >= 0) {
          ways[idx] = {
            ...ways[idx],
            title: vw.title || ways[idx].title,
            provider: vw.provider || ways[idx].provider,
            scope: vw.scope || ways[idx].scope,
            coverage: vw.coverage || ways[idx].coverage,
            markdown: md,
            sourceUrls: Array.isArray(vw.sources) && vw.sources.length ? vw.sources : ways[idx].sourceUrls || [],
          };
          updatedWays++;
          continue;
        }
      }

      // Check existing by normalized title for idempotency
      const nTitle = normTitle(vw.title);
      const dupIdx = ways.findIndex((w) => w.uniId === id && normTitle(w.title) === nTitle);
      if (dupIdx >= 0) {
        ways[dupIdx] = {
          ...ways[dupIdx],
          title: vw.title || ways[dupIdx].title,
          provider: vw.provider || ways[dupIdx].provider,
          scope: vw.scope || ways[dupIdx].scope,
          coverage: vw.coverage || ways[dupIdx].coverage,
          markdown: md,
          sourceUrls: Array.isArray(vw.sources) && vw.sources.length ? vw.sources : ways[dupIdx].sourceUrls || [],
        };
        updatedWays++;
        continue;
      }

      maxWayNo++;
      ways.push({
        uniId: id,
        wayNo: maxWayNo,
        title: vw.title,
        provider: vw.provider || 'Official',
        scope: vw.scope || 'university',
        coverage: vw.coverage || 'partial',
        markdown: md,
        sourceUrls: Array.isArray(vw.sources) ? vw.sources : [],
      });
      addedWays++;
    }

    u.wayCount = ways.filter((w) => w.uniId === id).length;
    updatedUnis++;
    mergedUniIds.push(id);
  }
}

fs.writeFileSync(unisPath, JSON.stringify(unis, null, 2), 'utf8');
fs.writeFileSync(admPath, JSON.stringify(adm, null, 2), 'utf8');
fs.writeFileSync(waysPath, JSON.stringify(ways, null, 2), 'utf8');

console.log(JSON.stringify({ updatedUnis, mergedUniIds, updatedWays, addedWays, totalWays: ways.length }, null, 2));
