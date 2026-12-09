import fs from 'node:fs';
import path from 'node:path';

const BASE = path.resolve('d:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/generated');
const UNIS_PATH = path.join(BASE, 'universities.json');
const WAYS_PATH = path.join(BASE, 'ways.json');
const WIN_PATH = path.join(BASE, 'universities-verified-windows.json');
const OUT_PATH = path.join(BASE, 'university-admissions.json');

const unis = JSON.parse(fs.readFileSync(UNIS_PATH, 'utf8'));
const ways = JSON.parse(fs.readFileSync(WAYS_PATH, 'utf8'));
const windows = JSON.parse(fs.readFileSync(WIN_PATH, 'utf8'));

function extractSubSection(md, headingRegex, stopAtSameOrHigher = true) {
  if (!md) return '';
  const lines = md.split(/\r?\n/);
  let captureLevel = 0;
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hm = /^(#{1,6})\s+(.*)$/.exec(line.trim());
    if (captureLevel === 0) {
      if (hm && headingRegex.test(hm[2].trim())) {
        captureLevel = hm[1].length;
      }
      continue;
    }
    if (hm) {
      const level = hm[1].length;
      if (stopAtSameOrHigher && level <= captureLevel) break;
    }
    if (/^---\s*$/.test(line.trim()) && out.length > 0) break;
    out.push(line);
  }
  return out.join('\n').trim();
}

function firstUrl(text) {
  if (!text) return null;
  const m = /https?:\/\/[^\s)>"'\]`]+/i.exec(text);
  return m ? m[0].replace(/[.,;]+$/, '') : null;
}

function extractApplyPortalFromTable(md) {
  const m = /\*\*Apply Portal\*\*\s*\|\s*(https?:\/\/[^\s|<>]+)/i.exec(md || '');
  return m ? m[1].replace(/[.,;]+$/, '') : null;
}

function extractWayLevelStr(md) {
  const m = /\*\*Level & Coverage\*\*\s*\|\s*`([^`]+)`/i.exec(md || '');
  return m ? m[1].toLowerCase().trim() : '';
}

function isGradPortalUrl(url) {
  return /(?:\/|\b)(?:grad|gradadmissions|graduate|postgrad|postgraduate|masters|phd|doctoral)/i.test(url || '') && !/undergrad/i.test(url || '');
}

function isUgPortalUrl(url) {
  return /undergrad|firstyear|\/ug\b|bachelor/i.test(url || '');
}

// Partition markdown bullets into bachelor vs graduate (master/phd) vs shared
function partitionMarkdownByDegree(md) {
  if (!md) return { bachelor: null, master: null, phd: null };

  // Group top-level blocks/bullets with their indented sub-bullets
  const rawLines = md.split(/\r?\n/);
  const blocks = [];
  for (const line of rawLines) {
    if (!line.trim()) continue;
    if (/^\s{2,}[-*]/.test(line) && blocks.length > 0) {
      blocks[blocks.length - 1] += '\n' + line;
    } else {
      blocks.push(line);
    }
  }

  const ugRe = /\b(undergraduate|bachelor|first[- ]year|transfer|high school|thanaweya|igcse|ib\b|a[- ]level|sat\b|act\b|early action|regular action|early decision|ucas|common app)\b/i;
  const gradRe = /\b(graduate|postgraduate|master'?s|masters|phd|doctoral|doctorate|gre\b|gmat\b|lsat\b|mcat\b|research proposal|thesis|supervisor|faculty mentor|department(?:s|al)?)\b/i;
  const phdOnlyRe = /\b(phd|doctoral|doctorate|supervisor|faculty advisor|dissertation|research proposal)\b/i;

  const ugBlocks = [];
  const masterBlocks = [];
  const phdBlocks = [];

  for (const b of blocks) {
    const hasUg = ugRe.test(b);
    const hasGrad = gradRe.test(b);
    const isPhdOnly = phdOnlyRe.test(b) && !/\bmaster'?s|masters|gmat\b/i.test(b);

    if (hasUg && !hasGrad) {
      ugBlocks.push(b);
    } else if (hasGrad && !hasUg) {
      if (!isPhdOnly) masterBlocks.push(b);
      phdBlocks.push(b);
    } else {
      // Shared or applies to both; keep in all
      ugBlocks.push(b);
      masterBlocks.push(b);
      phdBlocks.push(b);
    }
  }

  return {
    bachelor: ugBlocks.length ? ugBlocks.join('\n') : md,
    master: masterBlocks.length ? masterBlocks.join('\n') : md,
    phd: phdBlocks.length ? phdBlocks.join('\n') : md,
  };
}

const waysByUni = new Map();
for (const w of ways) {
  if (!waysByUni.has(w.uniId)) waysByUni.set(w.uniId, []);
  waysByUni.get(w.uniId).push(w);
}

const result = {};
let statsExtracted = 0;
let statsWindowOnly = 0;
let statsGradPortalDistinct = 0;

for (const u of unis) {
  const list = waysByUni.get(u.uniId) || [];
  const ordered = [
    ...list.filter((w) => w.scope === 'external_program'),
    ...list.filter((w) => w.scope !== 'external_program'),
  ];

  let englishMd = '';
  let testsMd = '';
  let gpaMd = '';
  let portalUrl = null;
  let ugPortalUrl = null;
  let gradPortalUrl = null;
  let deadlinesMd = '';

  for (const w of ordered) {
    const md = w.markdown || '';
    const lv = extractWayLevelStr(md);
    const isGradWay = /graduate|master|phd|doctoral/.test(lv) && !/undergraduate|bachelor/.test(lv);
    const isUgWay = /undergraduate|bachelor/.test(lv) && !/graduate|master|phd/.test(lv);

    if (!englishMd) {
      const cand = extractSubSection(md, /^English Proficiency$/i);
      if (cand) englishMd = cand;
    }
    if (!testsMd) {
      const cand = extractSubSection(md, /^Standardized Tests$/i);
      if (cand) testsMd = cand;
    }
    if (!gpaMd) {
      const cand = extractSubSection(md, /^GPA\s*&\s*Academic Profile$/i);
      if (cand) gpaMd = cand;
    }
    if (!portalUrl) {
      const pBlock = extractSubSection(md, /^Admissions Portal$/i);
      const uFound = firstUrl(pBlock);
      if (uFound) portalUrl = uFound;
    }
    if (!deadlinesMd) {
      const dBlock = extractSubSection(md, /^Target University Deadlines/i);
      if (dBlock) deadlinesMd = dBlock;
    }

    // Look for university-specific UG or Graduate admission portals inside university-own ways too
    if (w.scope !== 'external_program') {
      const tablePortal = extractApplyPortalFromTable(md);
      if (tablePortal) {
        if (isGradWay && !gradPortalUrl && isGradPortalUrl(tablePortal)) {
          gradPortalUrl = tablePortal;
        } else if (isUgWay && !ugPortalUrl && !/sfs\.|financial|aid/i.test(tablePortal)) {
          ugPortalUrl = tablePortal;
        }
      }
      // Also scan markdown lines for grad/postgrad admission URLs on the university's own host
      const allUrls = md.match(/https?:\/\/[^\s)>"'\]`]+/gi) || [];
      for (const candidate of allUrls) {
        const clean = candidate.replace(/[.,;]+$/, '');
        if (!gradPortalUrl && isGradPortalUrl(clean) && !/scholarships|financial|aid|fellowships\/|fulbright|chevening|isdb/i.test(clean)) {
          gradPortalUrl = clean;
        }
        if (!ugPortalUrl && isUgPortalUrl(clean) && !/scholarships|financial|aid|sfs\./i.test(clean)) {
          ugPortalUrl = clean;
        }
      }
    }
  }

  if (!englishMd) {
    for (const w of ordered) {
      const tbl = /\| *Exam *\| *Minimum *\| *Recommended *\|[\s\S]*?(?=\n\n|\n#|$)/i.exec(w.markdown || '');
      if (tbl) {
        englishMd = tbl[0].trim();
        break;
      }
    }
  }

  const win = windows[String(u.uniId)] || null;
  const fallbackPortal = portalUrl || (win?.finalUrl && win.httpOk ? win.finalUrl : u.website || null);
  const ugPortalFallback =
    ugPortalUrl && !/tests-scores/i.test(ugPortalUrl)
      ? ugPortalUrl
      : isUgPortalUrl(fallbackPortal)
        ? fallbackPortal
        : u.website || fallbackPortal;
  const resolvedUgPortal = portalUrl && isUgPortalUrl(portalUrl) ? portalUrl : ugPortalFallback;
  const resolvedGradPortal = gradPortalUrl || (!isUgPortalUrl(fallbackPortal) ? fallbackPortal : u.website || fallbackPortal);

  if (resolvedGradPortal && resolvedGradPortal !== resolvedUgPortal) {
    statsGradPortalDistinct++;
  }

  const ugMonths = Array.isArray(win?.ugMonths) ? win.ugMonths : [];
  const pgMonths = Array.isArray(win?.pgMonths) ? win.pgMonths : [];

  const testParts = partitionMarkdownByDegree(testsMd);
  const gpaParts = partitionMarkdownByDegree(gpaMd);
  const deadlineParts = partitionMarkdownByDegree(deadlinesMd);

  // Add subtle PhD-specific guidance when deadlines or GPA come from general graduate rules
  let phdTests = testParts.phd;
  let phdGpa = gpaParts.phd;
  let phdDeadlines = deadlineParts.phd;
  if (phdGpa && !/\b(phd|doctoral|doctorate|research proposal|advisor|supervisor)\b/i.test(phdGpa)) {
    phdGpa += '\n- **PhD Research Fit:** Typically requires an accredited Bachelor\'s/Master\'s degree in a related field plus faculty advisor alignment or a research proposal.';
  }

  const hasExtracted = Boolean(englishMd || testsMd || gpaMd || deadlinesMd || portalUrl);
  if (hasExtracted) statsExtracted++;
  else statsWindowOnly++;

  result[String(u.uniId)] = {
    uniId: u.uniId,
    admissions_portal_url: fallbackPortal,
    admissions_portal_name: win?.portal || null,
    ug_months: ugMonths,
    pg_months: pgMonths,
    ug_status: win?.ugStatus || null,
    pg_status: win?.pgStatus || null,
    ug_open_date: null,
    ug_deadline_date: null,
    pg_open_date: null,
    pg_deadline_date: null,
    tuition_estimate: null,
    english_requirements_md: englishMd || null,
    standardized_tests_md: testsMd || null,
    gpa_and_academics_md: gpaMd || null,
    deadlines_md: deadlinesMd || null,
    required_documents_md: null,
    egypt_credential_notes: null,
    verified_source: hasExtracted ? 'extracted_from_ways' : 'window_only',
    levels: {
      bachelor: {
        portal_url: resolvedUgPortal,
        window_months: ugMonths,
        open_date: null,
        deadline_date: null,
        tuition_estimate: null,
        english_requirements_md: englishMd || null,
        standardized_tests_md: testParts.bachelor || null,
        gpa_and_academics_md: gpaParts.bachelor || null,
        deadlines_md: deadlineParts.bachelor || null,
        required_documents_md: null,
      },
      master: {
        portal_url: resolvedGradPortal,
        window_months: pgMonths,
        open_date: null,
        deadline_date: null,
        tuition_estimate: null,
        english_requirements_md: englishMd || null,
        standardized_tests_md: testParts.master || null,
        gpa_and_academics_md: gpaParts.master || null,
        deadlines_md: deadlineParts.master || null,
        required_documents_md: null,
      },
      phd: {
        portal_url: resolvedGradPortal,
        window_months: pgMonths,
        open_date: null,
        deadline_date: null,
        tuition_estimate: null,
        english_requirements_md: englishMd || null,
        standardized_tests_md: phdTests || null,
        gpa_and_academics_md: phdGpa || null,
        deadlines_md: phdDeadlines || null,
        required_documents_md: null,
      },
    },
  };
}

fs.writeFileSync(OUT_PATH, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log('=== DEGREE EXTRACTION COMPLETE ===');
console.log({
  totalUnis: unis.length,
  statsExtracted,
  statsWindowOnly,
  statsGradPortalDistinct,
});
console.log('MIT sample levels:', JSON.stringify(result['1'].levels, null, 2));
