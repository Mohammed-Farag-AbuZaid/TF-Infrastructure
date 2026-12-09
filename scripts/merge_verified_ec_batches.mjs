import fs from 'node:fs';
import path from 'node:path';

const ECS_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/annual-extracurriculars.json'
);

const BATCH_FILES = [
  'c:/Users/HP/Downloads/New document 1 - 2026-12-08T214836.257.json',
  'c:/Users/HP/Downloads/New document 1 - 2026-12-08T214943.036.json',
  'c:/Users/HP/Downloads/New document 1 - 2026-12-08T215015.995.json',
];

const TODAY = '2026-12-08';

const isBadUrl = (u) =>
  !u ||
  /accounts\.google\.com\/v3\/signin|drive\.google\.com\/abuse|\/category\/|sharer\.php|twitter\.com\/intent/i.test(
    String(u)
  );

const isIsoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim());

const updatesById = new Map();
let totalInputRows = 0;

for (const filePath of BATCH_FILES) {
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error(`Expected JSON array in ${filePath}`);
  }
  for (const row of parsed) {
    if (!row || !row.id) continue;
    totalInputRows += 1;
    updatesById.set(row.id, row);
  }
}

const ecs = JSON.parse(fs.readFileSync(ECS_PATH, 'utf8'));
const discontinuedItems = [];
const unmergedItems = [];
const nextEcs = [];
let mergedCount = 0;

for (const ec of ecs) {
  const u = updatesById.get(ec.id);
  if (!u) {
    unmergedItems.push(ec.id);
    nextEcs.push(ec);
    continue;
  }

  if (u.discontinued === true) {
    discontinuedItems.push({ id: ec.id, name: ec.name_en, note: u.verification_notes || '' });
    continue;
  }

  mergedCount += 1;

  if (u.organizer && String(u.organizer).trim()) {
    ec.organizer = String(u.organizer).trim();
  }
  if (u.official_website && !isBadUrl(u.official_website)) {
    ec.official_website = String(u.official_website).trim();
  }
  if (u.official_apply_or_dates_url && !isBadUrl(u.official_apply_or_dates_url)) {
    ec.official_apply_or_dates_url = String(u.official_apply_or_dates_url).trim();
  }

  ec.is_rolling = Boolean(u.is_rolling);
  ec.date_estimated = Boolean(u.date_estimated);

  if (u.open_date === null) {
    ec.open_date = ec.is_rolling ? null : ec.open_date;
  } else if (isIsoDate(u.open_date)) {
    ec.open_date = u.open_date.trim();
  }

  if (u.deadline_date === null) {
    ec.deadline_date = ec.is_rolling ? null : ec.deadline_date;
  } else if (isIsoDate(u.deadline_date)) {
    ec.deadline_date = u.deadline_date.trim();
  }

  if (u.common_app_type && String(u.common_app_type).trim()) {
    ec.common_app_type = String(u.common_app_type).trim();
  }
  if (u.category && String(u.category).trim()) {
    ec.category = String(u.category).trim();
  }
  if (u.egypt_eligibility && String(u.egypt_eligibility).trim()) {
    ec.egypt_eligibility = String(u.egypt_eligibility).trim();
  }
  if (u.cost_bucket && String(u.cost_bucket).trim()) {
    ec.cost_bucket = String(u.cost_bucket).trim();
  }
  if (u.summary_en && String(u.summary_en).trim()) {
    ec.summary_en = String(u.summary_en).trim();
  }
  if (u.verification_notes && String(u.verification_notes).trim()) {
    ec.status_evidence_en = String(u.verification_notes).trim();
  }
  if (u.apply_link_type) {
    ec.apply_link_type = u.apply_link_type;
  }
  ec.date_source = 'verified_2026_12_08';
  ec.url_ok = true;

  // Recompute current_status strictly relative to TODAY (2026-12-08)
  if (ec.is_rolling) {
    ec.current_status = 'open_now';
  } else if (ec.open_date && ec.deadline_date && ec.open_date <= TODAY && ec.deadline_date >= TODAY) {
    ec.current_status = 'open_now';
  } else if (ec.deadline_date && !ec.open_date && ec.deadline_date >= TODAY) {
    ec.current_status = 'open_now';
  } else {
    ec.current_status = 'opening_soon';
  }

  nextEcs.push(ec);
}

fs.writeFileSync(ECS_PATH, JSON.stringify(nextEcs, null, 2) + '\n', 'utf8');

const openNowCount = nextEcs.filter((e) => e.current_status === 'open_now').length;
const openingSoonCount = nextEcs.filter((e) => e.current_status === 'opening_soon').length;
const directApplyDistinct = nextEcs.filter(
  (e) => e.official_apply_or_dates_url && e.official_apply_or_dates_url !== e.official_website
).length;

console.log('=== MERGE SUMMARY ===');
console.log('Files processed:', BATCH_FILES.length);
console.log('Input rows:', totalInputRows, '| Unique input IDs:', updatesById.size);
console.log('Original ECs:', ecs.length, '| Merged:', mergedCount, '| Removed discontinued:', discontinuedItems.length);
console.log('Remaining unmerged IDs count:', unmergedItems.length);
if (discontinuedItems.length) console.log('Discontinued:', JSON.stringify(discontinuedItems, null, 2));
if (unmergedItems.length) console.log('Unmerged sample:', unmergedItems.slice(0, 15));
console.log('Final ECs:', nextEcs.length, '| open_now:', openNowCount, '| opening_soon:', openingSoonCount, '| direct apply !== home:', directApplyDistinct);
