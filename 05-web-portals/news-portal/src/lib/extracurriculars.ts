import rawEc from '../data/annual-extracurriculars.json';
import type { Lang } from './i18n';

export interface ExistingMatch {
  id: string;
  section: string;
  title: string;
  category: string;
  topic: string;
  deadline: string | null;
  link: string;
  shortDescription: string;
}

export interface AnnualExtracurricular {
  id: string;
  name_en: string;
  name_ar: string;
  short_name: string;
  aliases: string[];
  organizer: string;
  category: string;
  sub_tags: string[];
  prestige_tier: string;
  prestige_rank: number;
  recurrence: string;
  usual_launch_months: string[];
  usual_deadline_months: string[];
  usual_event_months: string[];
  recommended_prep_start_month: string;
  timing_confidence: string;
  timing_notes_en: string;
  timing_notes_ar: string;
  official_website: string;
  official_apply_or_dates_url: string;
  egypt_local_portal_url: string;
  target_audience: string;
  audience_bucket: 'High School' | 'University' | 'Undergraduate' | 'Both' | string;
  age_or_grade_range: string;
  egypt_eligibility: string;
  how_egyptians_participate_en: string;
  how_egyptians_participate_ar: string;
  participation_format: string;
  delivery_mode: string;
  delivery_bucket: 'Online' | 'Hybrid' | 'In-Person';
  cost_model: string;
  cost_bucket: 'Free' | 'Fully Funded' | 'Partially Funded' | 'Paid / Financial Aid' | 'Paid' | 'Varies';
  cost_details_en: string;
  cost_details_ar: string;
  summary_en: string;
  summary_ar: string;
  what_students_do_en: string;
  what_students_do_ar: string;
  prizes_and_recognition_en: string;
  prizes_and_recognition_ar: string;
  prep_checklist_en: string[];
  prep_checklist_ar: string[];
  egyptian_student_tips_en: string[];
  egyptian_student_tips_ar: string[];
  community_mentions_total: number;
  community_active_years: string[];
  month_histogram: number[];
  is_rolling: boolean;
  active_months: string[];
  existing_tf_news_match: ExistingMatch | null;
  program_type: string;
  activity_status: string;
  latest_confirmed_cycle_year: number | null;
  status_evidence_en: string;
  status_evidence_ar: string;
  uc_category?: string | null;
  common_app_type?: string | null;
  scholarship_funding_source?: string | null;
  scholarship_eligibility?: string[];
  verified_status?: 'open_now' | 'opening_soon' | 'closed' | null;
  open_date?: string | null;
  deadline_date?: string | null;
  date_estimated?: boolean;
  date_source?: string;
  url_ok?: boolean;
  origin?: 'ec' | 'opp';
  verification_notes?: string;
  image_url?: string;
  image_kind?: 'og' | 'logo';
  image_bg?: 'dark' | null;
  image_lockup?: boolean;
  duration?: string;
  benefits?: string;
  requirements?: string;
  acceptance_rate?: string;
  acceptance_rate_estimated?: boolean;
  acceptance_rate_paid?: string | null;
  acceptance_rate_funded?: string | null;
  acceptance_rate_funded_estimated?: boolean;
  financial_aid_notes?: string;
  importance_score?: number;
  popularity_score?: number;
  rating_score?: number;
  evaluation_rationale?: string;
}

export const annualExtracurriculars = rawEc as AnnualExtracurricular[];
export const ecById = new Map<string, AnnualExtracurricular>(annualExtracurriculars.map((ec) => [ec.id, ec]));

const EC_CATEGORY_META: Array<{ id: string; en: string; ar: string }> = [
  { id: 'Summer & Pre-College Programs', en: 'Summer & Pre-College Programs', ar: 'البرامج الصيفية وما قبل الجامعة' },
  { id: 'Math & Science Olympiads', en: 'Math & Science Olympiads', ar: 'أولمبياد الرياضيات والعلوم' },
  { id: 'Science & Research', en: 'Science & Research', ar: 'العلوم والبحث العلمي' },
  { id: 'Entrepreneurship & Pitch', en: 'Entrepreneurship & Pitch', ar: 'ريادة الأعمال والمشاريع' },
  { id: 'Volunteering & Community Service', en: 'Volunteering & Community Service', ar: 'التطوع والخدمة المجتمعية' },
  { id: 'Leadership, Diplomacy & MUN', en: 'Leadership, Diplomacy & MUN', ar: 'القيادة والدبلوماسية وMUN' },
  { id: 'Coding & Cybersecurity', en: 'Coding & Cybersecurity', ar: 'البرمجة والأمن السيبراني' },
  { id: 'Essays, Writing & Humanities', en: 'Essays, Writing & Humanities', ar: 'المقالات والكتابة والعلوم الإنسانية' },
  { id: 'Robotics & Hardware', en: 'Robotics & Hardware', ar: 'الروبوتات والهندسة' },
  { id: 'National Youth & Tech Chapters', en: 'National Youth & Tech Chapters', ar: 'الفروع الشبابية والتقنية الوطنية' },
];

const catCounts = new Map<string, number>();
for (const ec of annualExtracurriculars) {
  catCounts.set(ec.category, (catCounts.get(ec.category) ?? 0) + 1);
}

export const EC_CATEGORIES = EC_CATEGORY_META.map((c) => ({
  ...c,
  count: catCounts.get(c.id) ?? 0,
})).sort((a, b) => b.count - a.count);

export const EC_CATEGORY_MAP = new Map(EC_CATEGORIES.map((c) => [c.id, c]));

export const EC_MONTHS = [
  { code: 'Jan', en: 'January', ar: 'يناير' },
  { code: 'Feb', en: 'February', ar: 'فبراير' },
  { code: 'Mar', en: 'March', ar: 'مارس' },
  { code: 'Apr', en: 'April', ar: 'أبريل' },
  { code: 'May', en: 'May', ar: 'مايو' },
  { code: 'Jun', en: 'June', ar: 'يونيو' },
  { code: 'Jul', en: 'July', ar: 'يوليو' },
  { code: 'Aug', en: 'August', ar: 'أغسطس' },
  { code: 'Sep', en: 'September', ar: 'سبتمبر' },
  { code: 'Oct', en: 'October', ar: 'أكتوبر' },
  { code: 'Nov', en: 'November', ar: 'نوفمبر' },
  { code: 'Dec', en: 'December', ar: 'ديسمبر' },
] as const;

const MONTH_NAME_MAP = new Map<string, { en: string; ar: string }>([
  ...EC_MONTHS.map((m) => [m.code.toLowerCase(), { en: m.en, ar: m.ar }] as const),
  ...EC_MONTHS.map((m) => [m.en.toLowerCase(), { en: m.en, ar: m.ar }] as const),
]);

export const EC_TIER_AR: Record<string, string> = {
  'Global Flagship': 'برنامج عالمي رائد',
  'National Flagship': 'برنامج وطني رائد',
  'Regional / International': 'إقليمي / دولي',
  'Specialized Track': 'مسار متخصص',
  'International / Check Passport Rules': 'دولي / راجع شروط الجواز',
};

export const EC_COST_AR: Record<string, string> = {
  Free: 'مجاني',
  'Fully Funded': 'ممول بالكامل',
  'Partially Funded': 'تمويل جزئي',
  'Paid / Financial Aid': 'رسوم / مع دعم مالي',
  'Paid / Financial Aid Available': 'رسوم مع توفر دعم مالي',
  Paid: 'مدفوع',
  'Varies by Track': 'يختلف حسب المسار',
  Varies: 'متغير',
};

export const EC_DELIVERY_AR: Record<string, string> = {
  Online: 'أونلاين',
  Hybrid: 'هجين (أونلاين وحضوري)',
  'In-Person': 'حضوري',
  'Online | In-Person': 'أونلاين وحضوري',
};

export const EC_AUDIENCE_AR: Record<string, string> = {
  'High School': 'المرحلة الثانوية',
  University: 'الجامعيون',
  Undergraduate: 'المرحلة الجامعية',
  Both: 'الثانوي والجامعات',
  'Both High School & University': 'الثانوي والجامعات',
};

export const EC_RECURRENCE_AR: Record<string, string> = {
  Annual: 'سنوي',
  'Rolling Annual Cycles': 'دورات متجددة على مدار العام',
  Biannual: 'مرتين سنوياً',
};

export const EC_ELIGIBILITY_AR: Record<string, string> = {
  'Egypt National Qualifier → Global Finals': 'تصفيات مصر الوطنية ← النهائيات العالمية',
  'Egypt-Specific Program': 'برنامج مخصص لمصر',
  'Open Worldwide (Including Egypt)': 'مفتوح عالمياً (يشمل مصر)',
  'International / Check Passport Rules': 'دولي (يُراجع شرط الجواز/التأشيرة)',
  'Open Worldwide (Including Egypt) | International / Check Passport Rules': 'مفتوح عالمياً (يُراجع شرط التأشيرة لبعض المسارات)',
  'Open Worldwide (Including Egypt) | Egypt National Qualifier → Global Finals': 'مفتوح عالمياً / عبر تصفيات مصر الوطنية',
  'Open Worldwide (Including Egypt) | Egypt-Specific Program': 'مفتوح عالمياً ومسار مخصص لمصر',
  'Open Worldwide (Including Egypt) / Check Passport Rules': 'مفتوح عالمياً (راجع شروط التأشيرة)',
};

export const ecTitle = (ec: AnnualExtracurricular, lang: Lang): string =>
  lang === 'ar' ? (ec.name_ar || ec.name_en) : ec.name_en;

export const ecAltTitle = (ec: AnnualExtracurricular, lang: Lang): string =>
  lang === 'ar' ? ec.name_en : ec.name_ar;

export const ecSummary = (ec: AnnualExtracurricular, lang: Lang): string =>
  lang === 'ar' ? (ec.summary_ar || ec.summary_en) : ec.summary_en;

export const ecCatLabel = (cat: string, lang: Lang): string => {
  const m = EC_CATEGORY_MAP.get(cat);
  return lang === 'ar' ? (m?.ar ?? cat) : (m?.en ?? cat);
};

export const ecTierLabel = (tier: string, lang: Lang): string =>
  lang === 'ar' ? (EC_TIER_AR[tier] ?? tier) : tier;

export const ecCostLabel = (cost: string, lang: Lang): string =>
  lang === 'ar' ? (EC_COST_AR[cost] ?? cost) : cost;

export const ecDeliveryLabel = (delivery: string, lang: Lang): string =>
  lang === 'ar' ? (EC_DELIVERY_AR[delivery] ?? delivery) : delivery;

export const ecAudienceLabel = (aud: string, lang: Lang): string =>
  lang === 'ar' ? (EC_AUDIENCE_AR[aud] ?? aud) : aud;

export const ecRecurrenceLabel = (rec: string, lang: Lang): string =>
  lang === 'ar' ? (EC_RECURRENCE_AR[rec] ?? rec) : rec;

export const ecEligibilityLabel = (elig: string, lang: Lang): string =>
  lang === 'ar' ? (EC_ELIGIBILITY_AR[elig] ?? elig) : elig;

export function ecMonthName(raw: string, lang: Lang, short = false): string {
  const s = String(raw || '').trim();
  if (!s) return lang === 'ar' ? 'متغير' : 'Varies';
  if (/rolling/i.test(s) || s.toLowerCase() === 'january - december') {
    return lang === 'ar' ? 'طوال العام' : 'Rolling year-round';
  }
  const hit = MONTH_NAME_MAP.get(s.toLowerCase());
  if (!hit) return s;
  if (short && lang === 'en') return hit.en.slice(0, 3);
  return lang === 'ar' ? hit.ar : hit.en;
}

export function ecMonthsList(arr: string[], lang: Lang): string {
  if (!arr || arr.length === 0) return lang === 'ar' ? 'طوال العام / متغير' : 'Varies / Year-round';
  return arr.map((m) => ecMonthName(m, lang)).join(lang === 'ar' ? '، ' : ', ');
}

export function ecRelated(ec: AnnualExtracurricular, limit = 4): AnnualExtracurricular[] {
  return annualExtracurriculars
    .filter((other) => other.id !== ec.id && other.category === ec.category)
    .slice(0, limit);
}
