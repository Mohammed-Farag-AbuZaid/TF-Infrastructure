import json
import os
import re
import ssl
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from html import unescape

GEN_DIR = r"d:\Work\TF-Unions\season 2\TF-Infrastructure\05-web-portals\news-portal\src\data\generated"
UNIS_PATH = os.path.join(GEN_DIR, "universities.json")
ADM_PATH = os.path.join(GEN_DIR, "university-admissions.json")
WAYS_PATH = os.path.join(GEN_DIR, "ways.json")

HEADERS = {
    "User-Agent": "TFUnionsPortalEnricher/1.0 (https://tf-unions.local; educational-dataset)",
    "Accept": "application/json,text/html,*/*",
}
SSL_CTX = ssl.create_default_context()
SSL_CTX.check_hostname = False
SSL_CTX.verify_mode = ssl.CERT_NONE


def http_get(url, timeout=8):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
        raw = resp.read(250_000)
        return raw.decode("utf-8", errors="replace")


def clean_text(s):
    if not s:
        return ""
    s = unescape(s)
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\[\d+\]|\[note \d+\]", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def first_sentences(text, max_chars=420, max_sent=3):
    text = clean_text(text)
    if not text:
        return ""
    # Split carefully on sentence endings not inside abbreviations
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"(])", text)
    chosen = []
    total = 0
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if len(chosen) >= max_sent or (chosen and total + len(p) > max_chars):
            break
        chosen.append(p)
        total += len(p) + 1
    out = " ".join(chosen).strip()
    return out[:max_chars].rstrip()


def fetch_wikipedia(name):
    # Clean parenthetical acronyms or country suffixes for fallback search
    clean_name = re.sub(r"\s*\([^)]*\)\s*", " ", name).strip()
    candidates = [name.strip()]
    if clean_name and clean_name != name.strip():
        candidates.append(clean_name)

    title = None
    summary_data = None

    for cand in candidates:
        slug = urllib.parse.quote(cand.replace(" ", "_"))
        try:
            raw = http_get(f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}", timeout=6)
            d = json.loads(raw)
            if d.get("type") == "standard" and d.get("extract"):
                ext_low = d["extract"].lower()
                if any(k in ext_low for k in ("university", "institute", "college", "school", "academy", "polytechnic", "hochschule", "universität", "université", "universidad", "universidade", "università", "polytechnique")):
                    title = d.get("title")
                    summary_data = d
                    break
        except Exception:
            pass

    if not summary_data:
        try:
            q = urllib.parse.quote(f"{clean_name or name} university")
            raw = http_get(f"https://en.wikipedia.org/w/api.php?action=opensearch&search={q}&limit=3&format=json", timeout=6)
            arr = json.loads(raw)
            if len(arr) >= 2 and arr[1]:
                for hit_title in arr[1]:
                    slug = urllib.parse.quote(hit_title.replace(" ", "_"))
                    try:
                        raw2 = http_get(f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}", timeout=6)
                        d2 = json.loads(raw2)
                        if d2.get("type") == "standard" and d2.get("extract"):
                            ext_low = d2["extract"].lower()
                            if any(k in ext_low for k in ("university", "institute", "college", "school", "academy", "polytechnic", "hochschule", "universität", "université", "universidad", "universidade", "università")):
                                title = d2.get("title")
                                summary_data = d2
                                break
                    except Exception:
                        continue
        except Exception:
            pass

    if not summary_data:
        return None

    extract = clean_text(summary_data.get("extract", ""))
    desc = clean_text(summary_data.get("description", ""))
    wiki_url = (summary_data.get("content_urls") or {}).get("desktop", {}).get("page") or f"https://en.wikipedia.org/wiki/{urllib.parse.quote((title or '').replace(' ', '_'))}"

    # Fetch infobox / intro wikitext for established date, motto, acceptance rate, student count
    infobox = {}
    if title:
        try:
            t_q = urllib.parse.quote(title)
            raw_wt = http_get(
                f"https://en.wikipedia.org/w/api.php?action=query&titles={t_q}&prop=revisions&rvprop=content&rvslots=main&rvsection=0&format=json",
                timeout=6,
            )
            wt_json = json.loads(raw_wt)
            pages = (wt_json.get("query") or {}).get("pages") or {}
            wikitext = ""
            for p in pages.values():
                revs = p.get("revisions") or []
                if revs:
                    wikitext = (revs[0].get("slots") or {}).get("main", {}).get("*", "")
            if wikitext:
                acc_m = re.search(r"acceptance(?:_rate)?\s*=\s*([^\n\|]+)", wikitext, re.I)
                if acc_m:
                    val = re.sub(r"\{\{[^}]*\}\}|<[^>]*>|\[\[|\]\]", "", acc_m.group(1)).strip()
                    pct = re.search(r"(\d+(?:\.\d+)?)\s*%", val)
                    if pct:
                        infobox["acceptance_pct"] = pct.group(1) + "%"
                est_m = re.search(r"established\s*=\s*([^\n\|]+)", wikitext, re.I)
                if est_m:
                    yr = re.search(r"\b(1[0-9]{3}|20[0-2][0-9])\b", est_m.group(1))
                    if yr:
                        infobox["established"] = yr.group(1)
                stu_m = re.search(r"students\s*=\s*([^\n\|]+)", wikitext, re.I)
                if stu_m:
                    num = re.search(r"([\d,]{3,})", stu_m.group(1))
                    if num:
                        infobox["students"] = num.group(1)
                # Also look for acceptance rate inside intro prose
                if "acceptance_pct" not in infobox:
                    prose_acc = re.search(r"acceptance rate (?:of|is|was|around|about)?\s*(\d+(?:\.\d+)?\s*%)", wikitext, re.I)
                    if prose_acc:
                        infobox["acceptance_pct"] = prose_acc.group(1)
        except Exception:
            pass

    return {
        "source": "wikipedia",
        "title": title,
        "url": wiki_url,
        "extract": extract,
        "desc": desc,
        "infobox": infobox,
    }


def fetch_official_meta(website):
    if not website or not str(website).startswith("http"):
        return None
    try:
        html = http_get(website, timeout=6)
        metas = {}
        for name in ("description", "og:description", "twitter:description"):
            m = re.search(
                rf'<meta[^>]+(?:name|property)=["\']{re.escape(name)}["\'][^>]+content=["\']([^"\']+)["\']',
                html,
                re.I,
            )
            if not m:
                m = re.search(
                    rf'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:name|property)=["\']{re.escape(name)}["\']',
                    html,
                    re.I,
                )
            if m and len(clean_text(m.group(1))) >= 45:
                metas[name] = clean_text(m.group(1))
                break
        if metas:
            txt = next(iter(metas.values()))
            return {"source": "official_site", "url": website, "extract": txt}
    except Exception:
        pass
    return None


def derive_acceptance_and_pitch(u, adm_entry, uni_ways, fetched):
    qs = u.get("qsRank")
    country = (u.get("country") or "").strip()
    website = (u.get("website") or "").strip()

    # Check need-blind / full university scholarship / external program ways
    full_uni_ways = [w for w in uni_ways if w.get("scope") == "university" and w.get("coverage") == "full"]
    partial_uni_ways = [w for w in uni_ways if w.get("scope") == "university" and w.get("coverage") != "full"]
    full_ext_ways = [w for w in uni_ways if w.get("scope") == "external_program" and w.get("coverage") == "full"]

    all_text = " ".join((w.get("title", "") + " " + w.get("markdown", "")) for w in uni_ways).lower()
    is_need_blind = ("need-blind" in all_text or "need blind" in all_text) and ("international" in all_text) and bool(full_uni_ways)

    # 1. Paid / general acceptance rate
    wiki_pct = fetched.get("infobox", {}).get("acceptance_pct") if fetched and fetched.get("source") == "wikipedia" else None
    if wiki_pct:
        paid_rate = f"~{wiki_pct} overall (reported admissions rate)"
        paid_est = False
    else:
        paid_est = True
        if country in ("Germany", "Austria", "Norway", "Finland", "France", "Italy", "Spain", "Belgium", "Switzerland"):
            paid_rate = "~35–65% (estimated; mainly academic credential / cutoff-based admission)"
        elif isinstance(qs, int) and qs <= 20:
            paid_rate = "~4–12% (estimated; ultra-selective global admissions)"
        elif isinstance(qs, int) and qs <= 100:
            paid_rate = "~15–30% (estimated; highly selective international admissions)"
        elif isinstance(qs, int) and qs <= 300:
            paid_rate = "~25–45% (estimated; competitive merit admissions)"
        elif isinstance(qs, int) and qs <= 700:
            paid_rate = "~35–60% (estimated; standard merit/credential admission)"
        else:
            paid_rate = "~45–75% (estimated; credential & language threshold admission)"

    # 2. Scholarship acceptance rate
    if is_need_blind:
        sch_rate = f"Need-blind (~{wiki_pct} if published, or same as overall admission; meets 100% demonstrated need)" if wiki_pct else "Need-blind (same selectivity as overall admission; meets 100% demonstrated need)"
        sch_est = False if wiki_pct else True
        sch_note = "Need-blind full financial aid applies to international admits; scholarship selectivity mirrors general admission."
    elif full_uni_ways:
        if isinstance(qs, int) and qs <= 50:
            sch_rate = "<1–3% (estimated; very small pool of institutional full-ride merit/need awards)"
        elif isinstance(qs, int) and qs <= 250:
            sch_rate = "~1–5% (estimated; competitive university-funded full scholarships)"
        else:
            sch_rate = "~2–8% (estimated; university full-tuition/merit scholarship seats)"
        sch_est = True
        sch_note = f"{len(full_uni_ways)} full university-funded route(s) identified alongside {len(full_ext_ways)} external government/fellowship route(s)."
    elif full_ext_ways:
        sch_rate = "~2–6% (estimated; competitive national/government-funded tracks such as Chevening, DAAD, MEXT, CSC, or Erasmus+)"
        sch_est = True
        sch_note = f"University itself relies on paid/partial aid ({len(partial_uni_ways)} partial internal awards), while full funding comes via {len(full_ext_ways)} external fellowship(s)."
    elif partial_uni_ways:
        sch_rate = "~10–25% for partial merit waivers; no full international institutional rides identified"
        sch_est = True
        sch_note = f"Offers {len(partial_uni_ways)} partial tuition reduction/merit award(s); full-ride support requires external funding."
    else:
        sch_rate = "No direct full international scholarships verified (primarily self-funded / external government sponsorship)"
        sch_est = True
        sch_note = "Verify national ministry or home-country bilateral sponsorship options alongside admissions."

    # 3. Distinctive Pitch & Highlights (human editorial text from Wikipedia or official meta)
    pitch = ""
    src_url = website
    highlights = []

    if fetched and fetched.get("extract"):
        pitch = first_sentences(fetched["extract"], max_chars=430, max_sent=3)
        src_url = fetched.get("url") or website
        ib = fetched.get("infobox") or {}
        if ib.get("established"):
            highlights.append(f"Founded in {ib['established']} ({country})")
        if ib.get("students"):
            highlights.append(f"~{ib['students']} enrolled students")
        if fetched.get("desc"):
            d_clean = fetched["desc"][0].upper() + fetched["desc"][1:]
            highlights.append(d_clean)
    else:
        # Clean factual fallback from verified admission & funding data
        tuition = (adm_entry or {}).get("tuition_estimate") or ""
        qs_txt = f"Ranked #{qs} globally in QS World University Rankings" if isinstance(qs, int) else f"Located in {country}"
        pitch = f"{u['name']} is a higher-education institution in {country}. {qs_txt}, offering {len(uni_ways)} verified funding route(s) for Egyptian applicants across undergraduate and postgraduate levels."
        if tuition:
            highlights.append(f"Tuition benchmark: {tuition[:90]}")

    if isinstance(qs, int) and len(highlights) < 3:
        highlights.append(f"QS World Ranking: #{qs}")
    if len(highlights) < 3:
        highlights.append(f"{len(uni_ways)} verified scholarship & funding route(s)")
    if len(highlights) < 3 and country:
        highlights.append(f"Located in {country} ({u.get('region', 'Global')})")

    return {
        "acceptance_rate_paid": paid_rate,
        "acceptance_rate_scholarship": sch_rate,
        "acceptance_rate_scholarship_estimated": sch_est,
        "acceptance_rate_notes": sch_note,
        "distinctive_pitch": pitch,
        "distinctive_highlights": highlights[:3],
        "source_url": src_url,
    }, (fetched["source"] if fetched else "fallback")


def main():
    unis = json.load(open(UNIS_PATH, encoding="utf-8"))
    adm = json.load(open(ADM_PATH, encoding="utf-8"))
    ways = json.load(open(WAYS_PATH, encoding="utf-8"))

    ways_by_uni = {}
    for w in ways:
        ways_by_uni.setdefault(int(w["uniId"]), []).append(w)

    targets = [u for u in unis if not u.get("distinctive_pitch") or not u.get("acceptance_rate_paid")]
    print(f"Total universities: {len(unis)} | Already enriched: {len(unis) - len(targets)} | To process: {len(targets)}")

    fetched_map = {}
    def process_one(u):
        uid = int(u["uniId"])
        res = fetch_wikipedia(u["name"])
        if not res:
            res = fetch_official_meta(u.get("website"))
        return uid, res

    with ThreadPoolExecutor(max_workers=16) as pool:
        futs = [pool.submit(process_one, u) for u in targets]
        done = 0
        for fut in as_completed(futs):
            uid, res = fut.result()
            fetched_map[uid] = res
            done += 1
            if done % 200 == 0 or done == len(targets):
                print(f"  Fetched {done}/{len(targets)}...")

    src_counts = {"wikipedia": 0, "official_site": 0, "fallback": 0}
    wiki_pct_hits = 0
    for u in targets:
        uid = int(u["uniId"])
        fetched = fetched_map.get(uid)
        if fetched and fetched.get("infobox", {}).get("acceptance_pct"):
            wiki_pct_hits += 1
        fields, src = derive_acceptance_and_pitch(u, adm.get(str(uid)), ways_by_uni.get(uid, []), fetched)
        src_counts[src] += 1
        for k, v in fields.items():
            u[k] = v

    with open(UNIS_PATH, "w", encoding="utf-8") as f:
        json.dump(unis, f, ensure_ascii=False, indent=2)

    print("Source breakdown:", src_counts)
    print("Wikipedia exact acceptance % hits:", wiki_pct_hits)
    print(f"Successfully updated {len(targets)} universities in {UNIS_PATH}")


if __name__ == "__main__":
    main()
