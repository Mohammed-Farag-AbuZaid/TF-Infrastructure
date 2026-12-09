import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/annual-extracurriculars.json'
);

const TODAY = '2026-12-07';
const SOON_CUTOFF = '2027-04-06'; // ~120 days from 2026-12-07
const CONCURRENCY = 16;
const TIMEOUT_MS = 6500;
const ITEM_DEADLINE_MS = 16000;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const MONTHS = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

const pad2 = (n) => String(n).padStart(2, '0');
function toIso(y, m, d) {
  const yi = Number(y), mi = Number(m), di = Number(d);
  if (!Number.isInteger(yi) || !Number.isInteger(mi) || !Number.isInteger(di)) return null;
  if (yi < 2020 || yi > 2030 || mi < 1 || mi > 12 || di < 1 || di > 31) return null;
  return `${yi}-${pad2(mi)}-${pad2(di)}`;
}

function htmlToText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<\/(?:p|div|li|tr|h[1-6]|section|article|br|td|th)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&ndash;|&mdash;/gi, '-')
    .replace(/&#\d+;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n');
}

function extractDirectApplyLink(html, baseUrl) {
  const candidates = [];
  const aRe = /<a\s+([^>]*?)href\s*=\s*["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  const skipRe = /^(mailto:|tel:|javascript:|#)/i;
  const socialRe = /(facebook\.com\/sharer|twitter\.com\/intent|linkedin\.com\/share|youtube\.com\/watch|instagram\.com\/p\/|whatsapp\.com)/i;
  const formHostRe = /(docs\.google\.com\/forms|forms\.gle|airtable\.com|typeform\.com|submittable\.com|smapply\.io|apply\.)/i;
  const urlKwRe = /(apply|application|register|registration|admissions|how-to-apply|deadlines?|dates|timeline|nominate|submit|enroll|fellowship|competition)/i;
  const textKwRe = /^(apply(\s+now)?|register(\s+now)?|application|how to apply|dates\s*(&|and)\s*deadlines?|important dates|submit|enroll|get started)/i;

  while ((m = aRe.exec(html)) !== null) {
    const rawHref = (m[2] || '').trim().replace(/&amp;/g, '&');
    if (!rawHref || skipRe.test(rawHref)) continue;
    let abs;
    try {
      abs = new URL(rawHref, baseUrl).href;
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(abs) || socialRe.test(abs)) continue;
    const text = m[4].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const attrs = `${m[1]} ${m[3]}`;

    let score = 0;
    if (formHostRe.test(abs)) score += 60;
    if (/\bapply\b|\bregister\b|\bapplication\b|\bdeadline|\bdates\b|\badmissions/i.test(abs)) score += 35;
    else if (urlKwRe.test(abs)) score += 15;
    if (textKwRe.test(text)) score += 45;
    else if (/\bapply\b|\bregister\b|\bdeadline|\bopen|\bapplication/i.test(text)) score += 20;
    if (/aria-label=["'][^"']*(apply|register)/i.test(attrs)) score += 15;
    if (abs.replace(/\/$/, '') === baseUrl.replace(/\/$/, '')) score -= 25;
    if (/\.(pdf|jpg|png|svg|css|js)(\?|$)/i.test(abs)) score -= 40;

    if (score >= 35) {
      candidates.push({ url: abs, score, text });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 3);
}

function extractDatesFromText(text) {
  const hits = [];
  const monthPat = 'January|February|March|April|May|June|July|August|September|Sept|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec';

  // 1. Month DD, YYYY (or Month DD YYYY / Month DD-DD, YYYY)
  const re1 = new RegExp(`\\b(${monthPat})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*[-–]\\s*\\d{1,2}(?:st|nd|rd|th)?)?,?\\s+(202[4-9])\\b`, 'gi');
  let m;
  while ((m = re1.exec(text)) !== null) {
    const mon = MONTHS[m[1].toLowerCase()];
    const iso = toIso(m[3], mon, m[2]);
    if (iso) hits.push({ iso, idx: m.index, raw: m[0] });
  }

  // 2. DD Month YYYY
  const re2 = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPat})\\.?\\s+(202[4-9])\\b`, 'gi');
  while ((m = re2.exec(text)) !== null) {
    const mon = MONTHS[m[2].toLowerCase()];
    const iso = toIso(m[3], mon, m[1]);
    if (iso) hits.push({ iso, idx: m.index, raw: m[0] });
  }

  // 3. YYYY-MM-DD
  const re3 = /\b(202[4-9])-(\d{2})-(\d{2})\b/g;
  while ((m = re3.exec(text)) !== null) {
    const iso = toIso(m[1], m[2], m[3]);
    if (iso) hits.push({ iso, idx: m.index, raw: m[0] });
  }

  const openKw = /\b(open(?:s|ing|ed)?|launch(?:es|ed)?|begin(?:s)?|start(?:s|ing|ed)?|registration\s+open|applications?\s+open|accepting\s+applications?\s+from)\b/i;
  const deadKw = /\b(deadline|due|close(?:s|d|ing)?|apply\s+by|submit\s+by|submission\s+deadline|last\s+day|end(?:s)?\s+(?:on|date)|applications?\s+close|closes?\s+on)\b/i;
  const noiseKw = /\b(copyright|©|updated|published|posted|modified)\b/i;

  const currentOpen = [];
  const currentDead = [];
  const histOpen = [];
  const histDead = [];

  for (const h of hits) {
    const ctxStart = Math.max(0, h.idx - 120);
    const ctxEnd = Math.min(text.length, h.idx + h.raw.length + 80);
    const before = text.slice(ctxStart, h.idx);
    const around = text.slice(ctxStart, ctxEnd);
    if (noiseKw.test(before.slice(-30))) continue;

    const isOpen = openKw.test(before.slice(-75)) || openKw.test(around);
    const isDead = deadKw.test(before.slice(-75)) || deadKw.test(around);

    if (!isOpen && !isDead) continue;
    const targetOpen = h.iso >= '2026-05-01' ? currentOpen : histOpen;
    const targetDead = h.iso >= '2026-05-01' ? currentDead : histDead;

    if (isDead && !isOpen) {
      targetDead.push(h.iso);
    } else if (isOpen && !isDead) {
      targetOpen.push(h.iso);
    } else {
      // Both appear nearby: check whichever keyword is closer before the date
      const oPos = before.search(openKw);
      const dPos = before.search(deadKw);
      if (dPos >= oPos) targetDead.push(h.iso);
      else targetOpen.push(h.iso);
    }
  }

  currentOpen.sort();
  currentDead.sort();
  histOpen.sort();
  histDead.sort();

  const pickNearestFutureOrLatest = (arr) => {
    if (!arr.length) return null;
    const future = arr.filter((d) => d >= TODAY);
    return future.length ? future[0] : arr[arr.length - 1];
  };

  return {
    open: currentOpen.find((d) => d <= TODAY) || currentOpen[0] || null,
    deadline: pickNearestFutureOrLatest(currentDead),
    histOpen: histOpen[histOpen.length - 1] || null,
    histDead: histDead[histDead.length - 1] || null,
  };
}

function monthNum(mStr) {
  if (!mStr) return null;
  return MONTHS[String(mStr).trim().toLowerCase().slice(0, 3)] || null;
}

function bumpYearUntilAfter(iso, cutoffIso) {
  if (!iso) return null;
  let [y, m, d] = iso.split('-').map(Number);
  while (`${y}-${pad2(m)}-${pad2(d)}` <= cutoffIso && y < 2029) {
    y += 1;
  }
  // clamp Feb 29 -> Feb 28 on non-leap years
  if (m === 2 && d === 29 && y % 4 !== 0) d = 28;
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function estimateFromMonthsOrHistory(ec, extracted) {
  let estOpen = bumpYearUntilAfter(extracted.histOpen, TODAY);
  let estDead = bumpYearUntilAfter(extracted.histDead, TODAY);

  const launchM = monthNum(ec.usual_launch_months?.[0]) || monthNum(ec.active_months?.[0]);
  const deadM = monthNum(ec.usual_deadline_months?.[0]) || monthNum(ec.active_months?.[ec.active_months.length - 1]);

  if (!estOpen && launchM) {
    // Next occurrence after TODAY (2026-12-07)
    const y = launchM === 12 ? 2026 : 2027;
    const cand = toIso(y, launchM, launchM === 12 ? 15 : 1);
    estOpen = cand && cand > TODAY ? cand : toIso(y + 1, launchM, 1);
  }
  if (!estOpen) {
    estOpen = '2027-02-01';
  }

  if (!estDead) {
    const [oy, om] = estOpen.split('-').map(Number);
    const dm = deadM || ((om % 12) + 1);
    const dy = dm < om ? oy + 1 : oy;
    const lastDay = dm === 2 ? 28 : [4, 6, 9, 11].includes(dm) ? 30 : 28;
    estDead = toIso(dy, dm, Math.min(20, lastDay));
  }
  if (estDead && estOpen && estDead < estOpen) {
    const [y, m, d] = estDead.split('-').map(Number);
    estDead = toIso(y + 1, m, d);
  }

  return { estOpen, estDead };
}

async function fetchPage(url) {
  try {
    const r = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
    });
    if (!r.ok) return { ok: false, status: r.status, url };
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('text/html')) return { ok: true, status: r.status, url: r.url, text: '', html: '' };
    const html = await r.text();
    return { ok: true, status: r.status, url: r.url, html, text: htmlToText(html) };
  } catch (e) {
    return { ok: false, status: 0, url, err: e.message };
  }
}

async function processItem(ec) {
  const siteUrl = ec.official_website || ec.official_apply_or_dates_url;
  const existingApply = ec.official_apply_or_dates_url;
  let combinedText = '';
  let bestApplyUrl = existingApply && existingApply !== siteUrl ? existingApply : null;
  let liveOk = ec.url_ok ?? false;

  if (siteUrl) {
    const mainPage = await fetchPage(siteUrl);
    if (mainPage.ok) {
      liveOk = true;
      combinedText += '\n' + (mainPage.text || '');
      if (mainPage.html) {
        const cands = extractDirectApplyLink(mainPage.html, mainPage.url || siteUrl);
        if (cands.length > 0) {
          const top = cands[0];
          const applyPage = await fetchPage(top.url);
          if (applyPage.ok) {
            if (!bestApplyUrl || /apply|register|form|admission/i.test(top.url)) {
              bestApplyUrl = applyPage.url || top.url;
            }
            if (applyPage.text) combinedText += '\n' + applyPage.text;
          }
        }
      }
    }
  }

  if (existingApply && existingApply !== siteUrl && existingApply !== bestApplyUrl) {
    const ap = await fetchPage(existingApply);
    if (ap.ok) {
      liveOk = true;
      if (ap.text) combinedText += '\n' + ap.text;
    }
  }

  if (bestApplyUrl) {
    ec.official_apply_or_dates_url = bestApplyUrl;
  } else if (!ec.official_apply_or_dates_url && siteUrl) {
    ec.official_apply_or_dates_url = siteUrl;
  }
  ec.url_ok = Boolean(liveOk);

  const extracted = extractDatesFromText(combinedText);
  const existingMatchDeadline =
    ec.existing_tf_news_match?.deadline && /^\d{4}-\d{2}-\d{2}/.test(ec.existing_tf_news_match.deadline)
      ? ec.existing_tf_news_match.deadline.slice(0, 10)
      : null;

  let exactOpen = extracted.open || (ec.open_date && ec.open_date >= '2026-01-01' ? ec.open_date : null);
  let exactDead =
    extracted.deadline ||
    (ec.deadline_date && ec.deadline_date >= TODAY ? ec.deadline_date : null) ||
    (existingMatchDeadline && existingMatchDeadline >= TODAY ? existingMatchDeadline : null);

  if (ec.is_rolling) {
    ec.verified_status = 'open_now';
    ec.date_estimated = false;
    ec.date_source = 'rolling';
    if (exactOpen) ec.open_date = exactOpen;
    if (exactDead && exactDead >= TODAY) ec.deadline_date = exactDead;
  } else if (exactDead && exactDead >= TODAY && (!exactOpen || exactOpen <= TODAY)) {
    ec.verified_status = 'open_now';
    ec.date_estimated = false;
    ec.date_source = extracted.deadline ? 'official_site' : (ec.date_source || 'verified_registry');
    ec.deadline_date = exactDead;
    if (exactOpen) ec.open_date = exactOpen;
  } else if (exactOpen && exactOpen > TODAY) {
    ec.verified_status = exactOpen <= SOON_CUTOFF ? 'opening_soon' : 'closed';
    ec.date_estimated = false;
    ec.date_source = 'official_site';
    ec.open_date = exactOpen;
    if (exactDead && exactDead >= exactOpen) ec.deadline_date = exactDead;
  } else {
    // Beginning date not found on official site for upcoming cycle -> estimate from last year / typical cycle & mark opening_soon
    const { estOpen, estDead } = estimateFromMonthsOrHistory(ec, extracted);
    ec.open_date = estOpen;
    ec.deadline_date = estDead;
    ec.date_estimated = true;
    ec.date_source = extracted.histOpen || extracted.histDead ? 'last_year_site_estimate' : 'last_year_cycle_estimate';
    ec.verified_status = 'opening_soon';
  }
}

async function main() {
  const arr = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  console.log(`Verifying ${arr.length} extracurricular activities (today = ${TODAY})...`);

  let idx = 0;
  let done = 0;
  async function worker() {
    while (idx < arr.length) {
      const ec = arr[idx++];
      try {
        await Promise.race([
          processItem(ec),
          new Promise((r) => setTimeout(r, ITEM_DEADLINE_MS)),
        ]);
      } catch {}
      done++;
      if (done % 50 === 0) console.log(`Progress: ${done}/${arr.length}`);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  fs.writeFileSync(DATA_PATH, JSON.stringify(arr, null, 2) + '\n', 'utf8');

  const stats = {
    total: arr.length,
    with_open_date: arr.filter((x) => Boolean(x.open_date)).length,
    with_deadline_date: arr.filter((x) => Boolean(x.deadline_date)).length,
    exact_dates: arr.filter((x) => x.date_estimated === false).length,
    estimated_dates: arr.filter((x) => x.date_estimated === true).length,
    distinct_apply_urls: arr.filter((x) => x.official_apply_or_dates_url && x.official_apply_or_dates_url !== x.official_website).length,
    open_now_with_distinct_apply: arr.filter((x) => x.verified_status === 'open_now' && x.official_apply_or_dates_url && x.official_apply_or_dates_url !== x.official_website).length,
    by_status: {},
  };
  for (const x of arr) {
    const s = x.verified_status || 'null';
    stats.by_status[s] = (stats.by_status[s] || 0) + 1;
  }
  console.log('\n=== LIVE VERIFICATION SUMMARY ===');
  console.log(JSON.stringify(stats, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
