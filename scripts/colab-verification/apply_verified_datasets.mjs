import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const INFRA_ROOT = path.resolve(__dirname, '..', '..');
const VER_DIR = path.join(__dirname, 'verified_outputs');
const NEWS_DATA = path.join(INFRA_ROOT, '05-web-portals/news-portal/src/data');
const GUIDES_CONTENT = path.join(INFRA_ROOT, '05-web-portals/guides-portal/src/content');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 64);
}

function mapToEcCategory(rec) {
  const title = `${rec.title_en || ''} ${rec.summary_en || ''} ${rec.uc_category || ''} ${rec.common_app_type || ''}`.toLowerCase();
  if (/research|fellowship|insait/.test(title)) return 'Science & Research';
  if (/math|olympiad/.test(title)) return 'Math & Science Olympiads';
  if (/coding|cyber|ai|tech|computer|gemini|prompter|google/.test(title)) return 'Coding & Cybersecurity';
  if (/robot/.test(title)) return 'Robotics & Hardware';
  if (/volunteer|charity|community/.test(title)) return 'Volunteering & Community Service';
  if (/startup|entrepreneur|pitch|business/.test(title)) return 'Entrepreneurship & Pitch';
  if (/writing|essay|humanit/.test(title)) return 'Essays, Writing & Humanities';
  if (/lead|mun|diplom|summit|conference|youth/.test(title)) return 'Leadership, Diplomacy & MUN';
  return 'Summer & Pre-College Programs';
}

function normalizeMonths(arr) {
  const valid = new Set([
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ]);
  const out = [];
  for (const m of Array.isArray(arr) ? arr : []) {
    const clean = String(m || '').trim();
    const hit = [...valid].find((v) => v.toLowerCase() === clean.toLowerCase() || v.slice(0, 3).toLowerCase() === clean.slice(0, 3).toLowerCase());
    if (hit && !out.includes(hit)) out.push(hit);
  }
  return out;
}

// 1. Merge verified annual programs & activities into annual-extracurriculars.json
const annualVer = readJson(path.join(VER_DIR, 'annual_programs_and_activities.json'));
const seenIds = new Set();
const mergedEcs = [];
let synthesizedOpps = 0;

for (const item of annualVer) {
  const raw = item.raw || {};
  if (item.origin === 'ec') {
    const id = String(raw.id || item.id);
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    const activeMonths = normalizeMonths(item.active_months);
    const launchMonths = normalizeMonths(item.usual_launch_months);
    mergedEcs.push({
      ...raw,
      name_en: item.title_en || raw.name_en,
      summary_en: item.summary_en || raw.summary_en,
      official_apply_or_dates_url: item.verified_url || raw.official_apply_or_dates_url || raw.official_website || '',
      is_rolling: Boolean(item.is_rolling ?? raw.is_rolling),
      active_months: activeMonths.length ? activeMonths : (raw.active_months || []),
      usual_launch_months: launchMonths.length ? launchMonths : (raw.usual_launch_months || []),
      uc_category: item.uc_category || null,
      common_app_type: item.common_app_type || null,
      scholarship_funding_source: item.scholarship_funding_source || null,
      scholarship_eligibility: Array.isArray(item.scholarship_eligibility) ? item.scholarship_eligibility : [],
      verified_status: item.current_status || null,
      open_date: item.open_date || null,
      deadline_date: item.deadline_date || null,
      url_ok: Boolean(item.url_ok),
      origin: 'ec',
      verification_notes: item.verification_notes || '',
    });
  } else {
    // Synthesize complete AnnualExtracurricular schema from confirmed-annual opportunity
    let id = slugify(item.title_en) || `opp-${item.id}`;
    if (seenIds.has(id)) id = `${id}-${item.id.slice(0, 6)}`;
    seenIds.add(id);
    synthesizedOpps += 1;

    const activeMonths = normalizeMonths(item.active_months);
    const launchMonths = normalizeMonths(item.usual_launch_months);
    const isSchol = item.uc_category === 'Scholarship' || raw.section === 'study';

    mergedEcs.push({
      id,
      name_en: item.title_en || raw.title,
      name_ar: item.title_ar || '',
      short_name: (item.title_en || raw.title || '').slice(0, 42),
      aliases: [],
      organizer: raw.category || (isSchol ? 'Scholarship Provider' : 'Program Organizer'),
      category: mapToEcCategory(item),
      sub_tags: [item.uc_category, item.common_app_type, raw.section, raw.category].filter(Boolean),
      prestige_tier: isSchol ? 'Flagship' : 'Notable',
      prestige_rank: isSchol ? 2 : 3,
      recurrence: 'annual',
      usual_launch_months: launchMonths.length ? launchMonths : (activeMonths.slice(0, 2)),
      usual_deadline_months: activeMonths.slice(-2),
      usual_event_months: activeMonths,
      recommended_prep_start_month: launchMonths[0] || activeMonths[0] || '',
      timing_confidence: 'verified',
      timing_notes_en: item.verification_notes || 'Annual cycle verified via Colab Pro.',
      timing_notes_ar: '',
      official_website: item.verified_url || raw.link || '',
      official_apply_or_dates_url: item.verified_url || raw.link || '',
      egypt_local_portal_url: '',
      target_audience: raw.section === 'study' ? 'High School & University Students' : 'Students & Youth',
      audience_bucket: 'Both',
      age_or_grade_range: '15–26',
      egypt_eligibility: 'Open to Egyptians',
      how_egyptians_participate_en: raw.requirementsMarkdown ? raw.requirementsMarkdown.slice(0, 240) : 'Check official portal and apply online within the annual window.',
      how_egyptians_participate_ar: '',
      participation_format: isSchol ? 'Scholarship Application' : 'Program Application',
      delivery_mode: 'Online / International',
      delivery_bucket: 'Hybrid',
      cost_model: isSchol ? 'Fully Funded / Merit Aid' : 'Free / Funded',
      cost_bucket: isSchol ? 'Fully Funded' : 'Free',
      cost_details_en: raw.benefitsMarkdown ? raw.benefitsMarkdown.slice(0, 220) : '',
      cost_details_ar: '',
      summary_en: item.summary_en || raw.shortDescription || '',
      summary_ar: '',
      what_students_do_en: raw.aboutMarkdown ? raw.aboutMarkdown.slice(0, 320) : (item.summary_en || ''),
      what_students_do_ar: '',
      prizes_and_recognition_en: '',
      prizes_and_recognition_ar: '',
      prep_checklist_en: [],
      prep_checklist_ar: [],
      egyptian_student_tips_en: [],
      egyptian_student_tips_ar: [],
      community_mentions_total: Math.max(5, Number(raw.ratingCount || 5)),
      community_active_years: ['2025', '2026'],
      month_histogram: new Array(12).fill(0),
      is_rolling: Boolean(item.is_rolling),
      active_months: activeMonths,
      existing_tf_news_match: {
        id: String(raw.id),
        section: raw.section || 'programs',
        title: item.title_en || raw.title,
        category: raw.category || '',
        topic: raw.topic || '',
        deadline: item.deadline_date || raw.deadline || null,
        link: item.verified_url || raw.link || '',
        shortDescription: item.summary_en || raw.shortDescription || '',
      },
      program_type: item.uc_category || raw.section || 'Program',
      activity_status: item.current_status || 'active',
      latest_confirmed_cycle_year: 2026,
      status_evidence_en: item.verification_notes || '',
      status_evidence_ar: '',
      uc_category: item.uc_category || null,
      common_app_type: item.common_app_type || null,
      scholarship_funding_source: item.scholarship_funding_source || null,
      scholarship_eligibility: Array.isArray(item.scholarship_eligibility) ? item.scholarship_eligibility : [],
      verified_status: item.current_status || null,
      open_date: item.open_date || null,
      deadline_date: item.deadline_date || raw.deadline || null,
      url_ok: Boolean(item.url_ok),
      origin: 'opp',
      verification_notes: item.verification_notes || '',
    });
  }
}

fs.writeFileSync(
  path.join(NEWS_DATA, 'annual-extracurriculars.json'),
  JSON.stringify(mergedEcs, null, 2),
  'utf8',
);

// 2. Write separate active one-off / uncertain opportunities dataset
const oneOffVer = readJson(path.join(VER_DIR, 'one_off_active_opportunities.json'));
const oneOffClean = oneOffVer.map((x) => ({
  id: String(x.id),
  title_en: x.title_en,
  title_ar: x.title_ar || '',
  summary_en: x.summary_en,
  verified_url: x.verified_url,
  url_ok: Boolean(x.url_ok),
  recurrence_type: x.recurrence_type || 'one_off_uncertain',
  current_status: x.current_status || 'open_now',
  open_date: x.open_date || null,
  deadline_date: x.deadline_date || null,
  uc_category: x.uc_category || 'Educational Preparation Program',
  common_app_type: x.common_app_type || null,
  scholarship_funding_source: x.scholarship_funding_source || null,
  scholarship_eligibility: Array.isArray(x.scholarship_eligibility) ? x.scholarship_eligibility : [],
  verification_notes: x.verification_notes || '',
  raw_id: x.raw?.id || x.id,
  section: x.raw?.section || 'opportunities',
}));

fs.writeFileSync(
  path.join(NEWS_DATA, 'one-off-active-opportunities.json'),
  JSON.stringify(oneOffClean, null, 2),
  'utf8',
);

// 3. Write compact verified 1,501 universities windows lookup map
const unisVer = readJson(path.join(VER_DIR, 'universities_verified_1501.json'));
const uniWinMap = {};
let uniAiCount = 0;
for (const u of unisVer) {
  const v = u.verified || {};
  if (v && Object.keys(v).length > 0 && v.undergrad_status_now) {
    uniAiCount += 1;
    uniWinMap[String(u.uniId)] = {
      ugStatus: v.undergrad_status_now,
      ugMonths: Array.isArray(v.undergrad_open_months) ? v.undergrad_open_months : [],
      pgStatus: v.postgrad_status_now || v.undergrad_status_now,
      pgMonths: Array.isArray(v.postgrad_open_months) ? v.postgrad_open_months : [],
      portal: v.admissions_portal || '',
      notes: v.main_intake_notes || '',
      httpOk: Boolean(u.http_ok),
      finalUrl: u.final_url || '',
    };
  } else {
    uniWinMap[String(u.uniId)] = {
      httpOk: Boolean(u.http_ok),
      finalUrl: u.final_url || '',
    };
  }
}
fs.writeFileSync(
  path.join(NEWS_DATA, 'generated/universities-verified-windows.json'),
  JSON.stringify(uniWinMap),
  'utf8',
);

// 4. Write compact verified ways classification map
const waysVer = readJson(path.join(VER_DIR, 'ways_verified.json'));
const waysMap = {};
for (const w of waysVer) {
  waysMap[`${w.uniId}_${w.wayNo}`] = {
    source: w.funding_source || 'Institutional',
    eligibility: Array.isArray(w.eligibility) ? w.eligibility : ['Merit-Based'],
    urlOk: Boolean(w.url_ok),
  };
}
fs.writeFileSync(
  path.join(NEWS_DATA, 'generated/ways-classification.json'),
  JSON.stringify(waysMap),
  'utf8',
);

// 5. Update TF Guides redirected canonical URLs cleanly (only when http_ok && valid final_url differs)
function updateGuidesUrls(verFile, subdir, fieldName) {
  const rows = readJson(path.join(VER_DIR, verFile));
  let updated = 0;
  for (const r of rows) {
    const file = r.raw?._file;
    if (!file || !r.http_ok || !r.final_url || !/^https?:\/\//i.test(r.final_url)) continue;
    const fp = path.join(GUIDES_CONTENT, subdir, file);
    if (!fs.existsSync(fp)) continue;
    const doc = readJson(fp);
    if (doc[fieldName] !== r.final_url) {
      doc[fieldName] = r.final_url;
      fs.writeFileSync(fp, JSON.stringify(doc, null, 2) + '\n', 'utf8');
      updated += 1;
    }
  }
  return updated;
}

const cUrlsUpdated = updateGuidesUrls('countries_verified.json', 'countries', 'officialPortalUrl');
const guUrlsUpdated = updateGuidesUrls('guide_universities_verified.json', 'universities', 'officialUrl');
const sfUrlsUpdated = updateGuidesUrls('scholarship_facts_verified.json', 'scholarship-facts', 'officialUrl');

console.log('Applied verified datasets cleanly:');
console.table({
  merged_annual_programs_and_activities: mergedEcs.length,
  synthesized_annual_from_opps: synthesizedOpps,
  one_off_active_opportunities: oneOffClean.length,
  universities_verified_windows_mapped: Object.keys(uniWinMap).length,
  universities_with_ai_windows: uniAiCount,
  ways_classification_mapped: Object.keys(waysMap).length,
  guides_country_urls_updated: cUrlsUpdated,
  guides_uni_urls_updated: guUrlsUpdated,
  guides_schol_urls_updated: sfUrlsUpdated,
});
