import type { AnnualExtracurricular } from './extracurriculars';
import { isOpenAt } from './dates';
import uniVerifiedRaw from '../data/generated/universities-verified-windows.json';

interface VerifiedUniWindow {
  ugStatus?: WindowStatus;
  ugMonths?: string[];
  pgStatus?: WindowStatus;
  pgMonths?: string[];
  portal?: string;
  notes?: string;
  httpOk?: boolean;
  finalUrl?: string;
}

const UNI_VERIFIED_MAP = uniVerifiedRaw as Record<string, VerifiedUniWindow>;

export type WindowStatus = 'open_now' | 'opening_soon' | 'closed';

export interface WindowResult {
  status: WindowStatus;
  badgeEn: string;
  badgeAr: string;
  windowEn: string;
  windowAr: string;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function parseMonthSet(months: string[] | undefined): number[] {
  const out: number[] = [];
  for (const m of months || []) {
    const k = String(m || '').trim().toLowerCase().slice(0, 3);
    if (k in MONTH_INDEX && !out.includes(MONTH_INDEX[k])) {
      out.push(MONTH_INDEX[k]);
    }
  }
  return out;
}

const SHORT_EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function fmtIsoDate(iso: string | null | undefined, ar = false): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return '';
  return ar ? `${d} ${AR_MONTHS[m - 1]} ${y}` : `${SHORT_EN_MONTHS[m - 1]} ${d}, ${y}`;
}

export function getEcWindowStatus(ec: AnnualExtracurricular, now: Date): WindowResult {
  const openFmtEn = fmtIsoDate(ec.open_date, false);
  const deadFmtEn = fmtIsoDate(ec.deadline_date, false);
  const openFmtAr = fmtIsoDate(ec.open_date, true);
  const deadFmtAr = fmtIsoDate(ec.deadline_date, true);

  if (ec.verified_status === 'open_now') {
    let windowEn: string;
    let windowAr: string;
    if (ec.is_rolling) {
      windowEn = deadFmtEn ? `Rolling · Due ${deadFmtEn}` : 'Rolling admissions';
      windowAr = deadFmtAr ? `مستمر · آخر موعد ${deadFmtAr}` : 'مفتوح بنظام مستمر';
    } else if (openFmtEn && deadFmtEn) {
      windowEn = `Opened ${openFmtEn} · Due ${deadFmtEn}`;
      windowAr = `بدأ ${openFmtAr} · آخر موعد ${deadFmtAr}`;
    } else if (deadFmtEn) {
      windowEn = `Deadline ${deadFmtEn}`;
      windowAr = `آخر موعد ${deadFmtAr}`;
    } else {
      const windowStr = (ec.active_months || ec.usual_deadline_months || []).slice(0, 3).join(', ') || 'Verified open cycle';
      windowEn = windowStr;
      windowAr = `مفتوح الآن (${windowStr})`;
    }
    return {
      status: 'open_now',
      badgeEn: ec.is_rolling ? 'Open Now (Rolling)' : 'Open Now',
      badgeAr: ec.is_rolling ? 'مفتوح الآن (مستمر)' : 'مفتوح الآن',
      windowEn,
      windowAr,
    };
  }
  if (ec.verified_status === 'opening_soon') {
    const prefixEn = ec.date_estimated ? 'Est. opens ~' : 'Opens ';
    const prefixAr = ec.date_estimated ? 'متوقع الفتح ~' : 'يفتح ';
    let windowEn: string;
    let windowAr: string;
    if (openFmtEn && deadFmtEn) {
      windowEn = `${prefixEn}${openFmtEn} · Due ${ec.date_estimated ? '~' : ''}${deadFmtEn}`;
      windowAr = `${prefixAr}${openFmtAr} · آخر موعد ${ec.date_estimated ? '~' : ''}${deadFmtAr}`;
    } else if (openFmtEn) {
      windowEn = `${prefixEn}${openFmtEn}`;
      windowAr = `${prefixAr}${openFmtAr}`;
    } else {
      const nextStr = (ec.usual_launch_months || ec.active_months || []).slice(0, 2).join(', ') || 'Opening soon';
      windowEn = `Opens ~${nextStr}`;
      windowAr = `يفتح قريباً (${nextStr})`;
    }
    return {
      status: 'opening_soon',
      badgeEn: 'Opening Soon',
      badgeAr: 'يفتح قريباً',
      windowEn,
      windowAr,
    };
  }
  if (ec.verified_status === 'closed') {
    const typicalStr = (ec.usual_launch_months || ec.active_months || []).slice(0, 2).join('–') || 'Annual cycle';
    const windowEn = openFmtEn
      ? `${ec.date_estimated ? 'Est. cycle' : 'Next cycle'}: ${openFmtEn}${deadFmtEn ? ` – ${deadFmtEn}` : ''}`
      : `Typical launch: ${typicalStr}`;
    const windowAr = openFmtAr
      ? `${ec.date_estimated ? 'الدورة المقدرة' : 'الدورة القادمة'}: ${openFmtAr}${deadFmtAr ? ` – ${deadFmtAr}` : ''}`
      : `الموسم المعتاد: ${typicalStr}`;
    return {
      status: 'closed',
      badgeEn: 'Next Cycle Later',
      badgeAr: 'موسم لاحق',
      windowEn,
      windowAr,
    };
  }

  const nowMonth = now.getUTCMonth();
  const nextMonth1 = (nowMonth + 1) % 12;
  const nextMonth2 = (nowMonth + 2) % 12;

  if (
    ec.existing_tf_news_match &&
    isOpenAt({ startDate: null, deadline: ec.existing_tf_news_match.deadline }, now)
  ) {
    const dl = ec.existing_tf_news_match.deadline
      ? ec.existing_tf_news_match.deadline.slice(0, 10)
      : 'Open cycle';
    return {
      status: 'open_now',
      badgeEn: 'Open Now',
      badgeAr: 'مفتوح الآن',
      windowEn: `Verified cycle · ${dl}`,
      windowAr: `مفتوح للتقديم · ${dl}`,
    };
  }

  const activeSet = parseMonthSet(ec.active_months);
  const launchSet = parseMonthSet(ec.usual_launch_months);
  const deadlineSet = parseMonthSet(ec.usual_deadline_months);
  const openMonths = new Set([...activeSet, ...launchSet, ...deadlineSet]);

  if (ec.is_rolling) {
    return {
      status: 'open_now',
      badgeEn: 'Open Now (Rolling)',
      badgeAr: 'مفتوح الآن (طوال العام)',
      windowEn: 'Rolling admissions year-round',
      windowAr: 'التقديم مفتوح بنظام مستمر',
    };
  }

  if (openMonths.has(nowMonth)) {
    const windowStr = (ec.usual_deadline_months || ec.active_months || []).join(', ') || 'Current window';
    return {
      status: 'open_now',
      badgeEn: 'Open Now',
      badgeAr: 'مفتوح الآن',
      windowEn: `Active window (${windowStr})`,
      windowAr: `فترة التقديم الآن (${windowStr})`,
    };
  }

  if (
    launchSet.includes(nextMonth1) ||
    launchSet.includes(nextMonth2) ||
    activeSet.includes(nextMonth1)
  ) {
    const nextStr = (ec.usual_launch_months || ec.active_months || []).slice(0, 2).join(', ') || 'Soon';
    return {
      status: 'opening_soon',
      badgeEn: 'Opening Soon',
      badgeAr: 'يفتح قريباً',
      windowEn: `Opens ~${nextStr}`,
      windowAr: `يفتح قريباً (${nextStr})`,
    };
  }

  const typicalStr = (ec.usual_launch_months || []).slice(0, 2).join('–') || 'Annual cycle';
  return {
    status: 'closed',
    badgeEn: 'Next Cycle Later',
    badgeAr: 'موسم لاحق',
    windowEn: `Typical launch: ${typicalStr}`,
    windowAr: `الموسم المعتاد: ${typicalStr}`,
  };
}

export interface UniWindowResult {
  status: WindowStatus;
  badgeEn: string;
  badgeAr: string;
  intakeEn: string;
  intakeAr: string;
}

const COUNTRY_ADMISSIONS_CYCLES: Array<{
  match: RegExp;
  openMonths: number[];
  soonMonths: number[];
  intakeEn: string;
  intakeAr: string;
}> = [
  {
    match: /united states|usa/i,
    openMonths: [8, 9, 10, 11, 0], // Sep - Jan (EA/ED/RD Fall intake)
    soonMonths: [6, 7, 1],
    intakeEn: 'Fall Admissions (Oct – Jan)',
    intakeAr: 'تقديم الخريف (أكتوبر – يناير)',
  },
  {
    match: /united kingdom|uk/i,
    openMonths: [8, 9, 10, 11, 0], // Sep - Jan (UCAS main deadline Jan)
    soonMonths: [5, 6, 7],
    intakeEn: 'UCAS / Postgrad Cycle (Sep – Jan)',
    intakeAr: 'تقديم UCAS والماجستير (سبتمبر – يناير)',
  },
  {
    match: /germany/i,
    openMonths: [10, 11, 0, 4, 5, 6], // Nov-Jan (Summer) & May-Jul (Winter)
    soonMonths: [2, 3, 9],
    intakeEn: 'Winter & Summer Semesters (Nov–Jan & May–Jul)',
    intakeAr: 'فصل الصيف والشتاء (نوفمبر–يناير ومايو–يوليو)',
  },
  {
    match: /canada/i,
    openMonths: [9, 10, 11, 0, 1], // Oct - Feb
    soonMonths: [7, 8],
    intakeEn: 'Fall University Intake (Oct – Feb)',
    intakeAr: 'تقديم سبتمبر الكندي (أكتوبر – فبراير)',
  },
  {
    match: /france|netherlands|sweden|belgium|switzerland/i,
    openMonths: [9, 10, 11, 0, 1, 2], // Oct - Mar
    soonMonths: [7, 8],
    intakeEn: 'European Intake (Oct – Mar)',
    intakeAr: 'التقديم الأوروبي (أكتوبر – مارس)',
  },
  {
    match: /italy/i,
    openMonths: [0, 1, 2, 3, 4], // Jan - May (TOLC + Universitaly)
    soonMonths: [10, 11],
    intakeEn: 'Italian Calls & TOLC (Jan – May)',
    intakeAr: 'المواعيد الإيطالية والـ TOLC (يناير – مايو)',
  },
  {
    match: /spain|poland|czech|austria|russian federation|russia/i,
    openMonths: [0, 1, 2, 3, 4, 5], // Jan - Jun
    soonMonths: [10, 11],
    intakeEn: 'Spring / Fall Admissions (Jan – Jun)',
    intakeAr: 'تقديم الجامعات والمنح (يناير – يونيو)',
  },
  {
    match: /hungary/i,
    openMonths: [10, 11, 0], // Nov - Jan
    soonMonths: [8, 9],
    intakeEn: 'Hungary & Stipendium Cycle (Nov – Jan)',
    intakeAr: 'موسم المجر والمنح (نوفمبر – يناير)',
  },
  {
    match: /turkey|türkiye/i,
    openMonths: [0, 1, 2, 3, 4, 5, 6], // Jan - Jul
    soonMonths: [10, 11],
    intakeEn: 'Türkiye Scholarships & YÖS (Jan – Jul)',
    intakeAr: 'منح وجامعات تركيا والـ YÖS (يناير – يوليو)',
  },
  {
    match: /japan|south korea|republic of korea|china|taiwan|india|malaysia|indonesia/i,
    openMonths: [0, 1, 2, 3, 4, 8, 9], // Jan-May & Sep-Oct (MEXT, CSC, GKS)
    soonMonths: [10, 11],
    intakeEn: 'Asian Intakes & Gov Scholarships (Jan – May)',
    intakeAr: 'دورات القبول والمنح الآسيوية (يناير – مايو)',
  },
  {
    match: /australia|new zealand/i,
    openMonths: [0, 1, 2, 3, 4], // Jan - May (Sem 2)
    soonMonths: [10, 11],
    intakeEn: 'Mid-Year Admissions (Jan – May)',
    intakeAr: 'قبول منتصف العام (يناير – مايو)',
  },
  {
    match: /saudi arabia|united arab emirates|uae|qatar|jordan/i,
    openMonths: [9, 10, 11, 0, 1, 2, 3], // Oct - Apr
    soonMonths: [7, 8],
    intakeEn: 'Fall / Scholarship Cycle (Oct – Apr)',
    intakeAr: 'موسم القبول والمنح (أكتوبر – أبريل)',
  },
  {
    match: /egypt/i,
    openMonths: [5, 6, 7, 8], // Summer Tansiq & Main Intake (Jun - Sep)
    soonMonths: [3, 4],
    intakeEn: 'Tansiq & Main Egyptian Intake (Jun – Sep)',
    intakeAr: 'التنسيق والقبول الرئيسي بمصر (يونيو – سبتمبر)',
  },
];

export function getUniversityWindowStatus(country: string, now: Date, uniId?: number): UniWindowResult {
  if (uniId !== undefined) {
    const v = UNI_VERIFIED_MAP[String(uniId)];
    if (v && v.ugStatus) {
      const months = (v.ugMonths || []).slice(0, 4).join(', ');
      const portalSuffix = v.portal ? ` · ${v.portal}` : '';
      const intakeSummaryEn = months ? `${months}${portalSuffix}` : (v.portal || 'Verified admissions cycle');
      const intakeSummaryAr = months ? `${months}${portalSuffix}` : (v.portal || 'مواعيد تقديم موثّقة');
      if (v.ugStatus === 'open_now') {
        return {
          status: 'open_now',
          badgeEn: 'Open Now',
          badgeAr: 'مفتوح الآن',
          intakeEn: intakeSummaryEn,
          intakeAr: intakeSummaryAr,
        };
      }
      if (v.ugStatus === 'opening_soon') {
        return {
          status: 'opening_soon',
          badgeEn: 'Opening Soon',
          badgeAr: 'يفتح قريباً',
          intakeEn: intakeSummaryEn,
          intakeAr: intakeSummaryAr,
        };
      }
      return {
        status: 'closed',
        badgeEn: 'Next Cycle Later',
        badgeAr: 'موسم لاحق',
        intakeEn: intakeSummaryEn,
        intakeAr: intakeSummaryAr,
      };
    }
  }

  const m = now.getUTCMonth();
  for (const c of COUNTRY_ADMISSIONS_CYCLES) {
    if (c.match.test(country || '')) {
      if (c.openMonths.includes(m)) {
        return {
          status: 'open_now',
          badgeEn: 'Open Now',
          badgeAr: 'مفتوح الآن',
          intakeEn: c.intakeEn,
          intakeAr: c.intakeAr,
        };
      }
      if (c.soonMonths.includes(m)) {
        return {
          status: 'opening_soon',
          badgeEn: 'Opening Soon',
          badgeAr: 'يفتح قريباً',
          intakeEn: c.intakeEn,
          intakeAr: c.intakeAr,
        };
      }
      return {
        status: 'closed',
        badgeEn: 'Next Cycle Later',
        badgeAr: 'موسم لاحق',
        intakeEn: c.intakeEn,
        intakeAr: c.intakeAr,
      };
    }
  }

  // Fallback international cycle (Jan - Apr & Aug - Oct open, Nov - Dec opening soon)
  const defaultOpen = [0, 1, 2, 3, 7, 8, 9];
  const defaultSoon = [10, 11];
  if (defaultOpen.includes(m)) {
    return {
      status: 'open_now',
      badgeEn: 'Open Now',
      badgeAr: 'مفتوح الآن',
      intakeEn: 'International Intake (Oct – Mar)',
      intakeAr: 'موسم التقديم الدولي (أكتوبر – مارس)',
    };
  }
  if (defaultSoon.includes(m)) {
    return {
      status: 'opening_soon',
      badgeEn: 'Opening Soon',
      badgeAr: 'يفتح قريباً',
      intakeEn: 'International Intake (Oct – Mar)',
      intakeAr: 'موسم التقديم الدولي (أكتوبر – مارس)',
    };
  }
  return {
    status: 'closed',
    badgeEn: 'Next Cycle Later',
    badgeAr: 'موسم لاحق',
    intakeEn: 'Annual Intake (Oct – Mar)',
    intakeAr: 'التقديم السنوي (أكتوبر – مارس)',
  };
}
