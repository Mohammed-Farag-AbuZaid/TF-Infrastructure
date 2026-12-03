#!/usr/bin/env node
/**
 * Syncs and normalizes Vertical #1 (283 Annual Extracurricular Activities)
 * from tf_master_db into news-portal/src/data/annual-extracurriculars.json
 * (kept outside src/data/generated/ so fetch-data.mjs never removes it).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SRC = 'D:\\Work\\TF-Unions\\season 2\\tf_master_db\\verticals\\01_extracurricular_activities\\annual_extracurriculars.json';
const OUT = path.join(ROOT, 'src', 'data', 'annual-extracurriculars.json');

const srcArgIdx = process.argv.indexOf('--src');
const SRC = srcArgIdx !== -1 && process.argv[srcArgIdx + 1] ? process.argv[srcArgIdx + 1] : DEFAULT_SRC;

const MONTH_CODES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL_TO_CODE = {
  january: 'Jan', jan: 'Jan',
  february: 'Feb', feb: 'Feb',
  march: 'Mar', mar: 'Mar',
  april: 'Apr', apr: 'Apr',
  may: 'May',
  june: 'Jun', jun: 'Jun',
  july: 'Jul', jul: 'Jul',
  august: 'Aug', aug: 'Aug',
  september: 'Sep', sep: 'Sep', sept: 'Sep',
  october: 'Oct', oct: 'Oct',
  november: 'Nov', nov: 'Nov',
  december: 'Dec', dec: 'Dec',
};

const PRESTIGE_RANK = {
  'Global Flagship': 0,
  'National Flagship': 1,
  'Regional / International': 2,
  'Specialized Track': 3,
  'International / Check Passport Rules': 4,
};

function cleanStr(v) {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

function cleanStrArr(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map(cleanStr).filter(Boolean);
}

function monthCodeOf(raw) {
  const s = cleanStr(raw).toLowerCase();
  if (!s || s.includes('rolling') || s === 'january - december') return null;
  return MONTH_FULL_TO_CODE[s] || null;
}

function toMonthHistogram(obj) {
  const counts = new Array(12).fill(0);
  if (!obj || typeof obj !== 'object') return counts;
  for (const [k, v] of Object.entries(obj)) {
    const code = MONTH_FULL_TO_CODE[cleanStr(k).toLowerCase()];
    if (!code) continue;
    const idx = MONTH_CODES.indexOf(code);
    if (idx !== -1) counts[idx] += Number(v) || 0;
  }
  return counts;
}

function getAudienceBucket(targetAudience) {
  const s = cleanStr(targetAudience).toLowerCase();
  const hasHs = s.includes('high school');
  const hasUni = s.includes('university') || s.includes('undergrad');
  if (s.includes('both') || (hasHs && hasUni)) return 'Both';
  if (hasHs) return 'High School';
  if (hasUni) return 'University';
  return 'Both';
}

function getCostBucket(costModel) {
  const s = cleanStr(costModel);
  if (s.includes('Fully Funded')) return 'Fully Funded';
  if (s.startsWith('Free')) return 'Free';
  if (s.includes('Partially Funded')) return 'Partially Funded';
  if (s.includes('Paid')) return 'Paid / Financial Aid';
  return 'Varies';
}

function getDeliveryBucket(deliveryMode) {
  const s = cleanStr(deliveryMode);
  if (s === 'Online | In-Person' || s === 'Hybrid') return 'Hybrid';
  if (s === 'Online') return 'Online';
  if (s === 'In-Person') return 'In-Person';
  return 'Hybrid';
}

if (!fs.existsSync(SRC)) {
  console.error(`Source file not found: ${SRC}`);
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(SRC, 'utf8'));
if (!Array.isArray(raw)) {
  console.error('Expected array in annual_extracurriculars.json');
  process.exit(1);
}

const normalized = raw.map((item) => {
  const launchRaw = cleanStrArr(item.usual_launch_months);
  const deadlineRaw = cleanStrArr(item.usual_deadline_months);
  const eventRaw = cleanStrArr(item.usual_event_months);
  const recurrence = cleanStr(item.recurrence);

  const isRolling =
    recurrence === 'Rolling Annual Cycles' ||
    [...launchRaw, ...deadlineRaw].some((m) => /rolling|january - december/i.test(m));

  const monthSet = new Set();
  for (const m of [...launchRaw, ...deadlineRaw]) {
    const code = monthCodeOf(m);
    if (code) monthSet.add(code);
  }
  const activeMonths = MONTH_CODES.filter((c) => monthSet.has(c));

  const prestigeTier = cleanStr(item.prestige_tier);
  const prestigeRank = Object.prototype.hasOwnProperty.call(PRESTIGE_RANK, prestigeTier)
    ? PRESTIGE_RANK[prestigeTier]
    : 5;

  let existingMatch = null;
  if (
    item.existing_tf_news_match &&
    typeof item.existing_tf_news_match === 'object' &&
    cleanStr(item.existing_tf_news_match.id) &&
    item.id !== 'international-invention-innovation-competition-in-canada-ican'
  ) {
    existingMatch = {
      id: cleanStr(item.existing_tf_news_match.id),
      section: cleanStr(item.existing_tf_news_match.section),
      title: cleanStr(item.existing_tf_news_match.title),
      category: cleanStr(item.existing_tf_news_match.category),
      topic: cleanStr(item.existing_tf_news_match.topic),
      deadline: item.existing_tf_news_match.deadline ? cleanStr(item.existing_tf_news_match.deadline) : null,
      link: cleanStr(item.existing_tf_news_match.link),
      shortDescription: cleanStr(item.existing_tf_news_match.shortDescription),
    };
  }

  return {
    id: cleanStr(item.id),
    name_en: cleanStr(item.name_en),
    name_ar: cleanStr(item.name_ar),
    short_name: cleanStr(item.short_name),
    aliases: cleanStrArr(item.aliases),
    organizer: cleanStr(item.organizer),
    category: cleanStr(item.category),
    sub_tags: cleanStrArr(item.sub_tags),
    prestige_tier: prestigeTier,
    prestige_rank: prestigeRank,
    recurrence,
    usual_launch_months: launchRaw,
    usual_deadline_months: deadlineRaw,
    usual_event_months: eventRaw,
    recommended_prep_start_month: cleanStr(item.recommended_prep_start_month),
    timing_confidence: cleanStr(item.timing_confidence),
    timing_notes_en: cleanStr(item.timing_notes_en),
    timing_notes_ar: cleanStr(item.timing_notes_ar),
    official_website: cleanStr(item.official_website),
    official_apply_or_dates_url: cleanStr(item.official_apply_or_dates_url),
    egypt_local_portal_url: cleanStr(item.egypt_local_portal_url),
    target_audience: cleanStr(item.target_audience),
    audience_bucket: getAudienceBucket(item.target_audience),
    age_or_grade_range: cleanStr(item.age_or_grade_range),
    egypt_eligibility: cleanStr(item.egypt_eligibility).replace(/\s*->\s*/g, ' → '),
    how_egyptians_participate_en: cleanStr(item.how_egyptians_participate_en),
    how_egyptians_participate_ar: cleanStr(item.how_egyptians_participate_ar),
    participation_format: cleanStr(item.participation_format),
    delivery_mode: cleanStr(item.delivery_mode),
    delivery_bucket: getDeliveryBucket(item.delivery_mode),
    cost_model: cleanStr(item.cost_model),
    cost_bucket: getCostBucket(item.cost_model),
    cost_details_en: cleanStr(item.cost_details_en),
    cost_details_ar: cleanStr(item.cost_details_ar),
    summary_en: cleanStr(item.summary_en),
    summary_ar: cleanStr(item.summary_ar),
    what_students_do_en: cleanStr(item.what_students_do_en),
    what_students_do_ar: cleanStr(item.what_students_do_ar),
    prizes_and_recognition_en: cleanStr(item.prizes_and_recognition_en),
    prizes_and_recognition_ar: cleanStr(item.prizes_and_recognition_ar),
    prep_checklist_en: cleanStrArr(item.prep_checklist_en),
    prep_checklist_ar: cleanStrArr(item.prep_checklist_ar),
    egyptian_student_tips_en: cleanStrArr(item.egyptian_student_tips_en),
    egyptian_student_tips_ar: cleanStrArr(item.egyptian_student_tips_ar),
    community_mentions_total: Number(item.community_mentions_total) || 0,
    community_active_years: cleanStrArr(item.community_active_years),
    month_histogram: toMonthHistogram(item.community_month_histogram),
    is_rolling: isRolling,
    active_months: activeMonths,
    existing_tf_news_match: existingMatch,
    program_type: cleanStr(item.program_type),
    activity_status: cleanStr(item.activity_status),
    latest_confirmed_cycle_year: item.latest_confirmed_cycle_year ? Number(item.latest_confirmed_cycle_year) : null,
    status_evidence_en: cleanStr(item.status_evidence_en),
    status_evidence_ar: cleanStr(item.status_evidence_ar),
  };
});

normalized.sort((a, b) => {
  if (a.prestige_rank !== b.prestige_rank) return a.prestige_rank - b.prestige_rank;
  if (b.community_mentions_total !== a.community_mentions_total) {
    return b.community_mentions_total - a.community_mentions_total;
  }
  return a.name_en.localeCompare(b.name_en);
});

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(normalized), 'utf8');

console.log(`Synced ${normalized.length} extracurricular activities -> ${path.relative(ROOT, OUT)} (${fs.statSync(OUT).size} bytes)`);
