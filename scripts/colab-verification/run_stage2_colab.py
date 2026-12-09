import os, json, re, asyncio, time
from datetime import datetime, timezone
from pathlib import Path
import nest_asyncio
from google import genai
from google.genai import types

nest_asyncio.apply()

API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
BATCH = os.environ.get("BATCH", "1").strip()
if not API_KEY:
    raise RuntimeError("GEMINI_API_KEY env var missing.")

client = genai.Client(api_key=API_KEY, http_options=types.HttpOptions(timeout=30000))
MODELS = [
    os.environ.get("GEMINI_MODEL", "gemini-3.1-flash-lite-preview"),
    "gemini-3-flash-preview",
    "gemma-4-26b-a4b-it",
]
TODAY_STR = datetime.now(timezone.utc).strftime("%Y-%m-%d")

CKPT_DIR = Path("/content/checkpoints")
OUT_DIR = Path("/content/verified_outputs")
CKPT_DIR.mkdir(parents=True, exist_ok=True)
OUT_DIR.mkdir(parents=True, exist_ok=True)

UC_HIGH_LEVEL_TYPES = [
    "Extracurricular Activity",
    "Educational Preparation Program",
    "Award or Honor",
    "Volunteering / Community Service",
    "Work Experience",
    "Scholarship",
    "University Admission",
]

COMMON_APP_ACTIVITY_TYPES = [
    "Academic", "Art", "Athletics: Club", "Athletics: JV/Varsity",
    "Career-Oriented", "Community Service (Volunteer)", "Computer/Technology",
    "Cultural", "Dance", "Debate/Speech", "Environmental",
    "Family Responsibilities", "Foreign Exchange", "Journalism/Publication",
    "Junior R.O.T.C.", "LGBTQ+", "Music: Instrumental", "Music: Vocal",
    "Religious", "Research", "Robotics", "School Spirit", "Science/Math",
    "Social Justice", "Student Govt./Politics", "Theater/Drama",
    "Work (paid)", "Other Club/Activity",
]

NACAC_FUNDING_SOURCES = ["Institutional", "Government", "Private / Outside"]
NACAC_ELIGIBILITY_CRITERIA = ["Merit-Based", "Need-Based", "Student-Specific", "Major-Based"]

print(f"[BATCH={BATCH}] Loading bundle & live HTTP reports...", flush=True)
import gzip
if Path("/content/tf_unions_raw_bundle.json").exists():
    BUNDLE = json.loads(Path("/content/tf_unions_raw_bundle.json").read_text(encoding="utf-8"))
elif Path("/content/batch3_bundle.json.gz").exists():
    with gzip.open("/content/batch3_bundle.json.gz", "rt", encoding="utf-8") as gf:
        BUNDLE = json.load(gf)
else:
    raise FileNotFoundError("Neither tf_unions_raw_bundle.json nor batch3_bundle.json.gz found in /content")
HTTP1_LIST = json.loads(Path("/content/stage1_http_report.json").read_text(encoding="utf-8"))
HTTP1 = {(r["group"], str(r["id"])): r for r in HTTP1_LIST}
HTTP1B = json.loads(Path("/content/stage1b_urls_report.json").read_text(encoding="utf-8"))

def load_ckpt(name: str) -> dict:
    p = CKPT_DIR / f"{name}.jsonl"
    done = {}
    if p.exists():
        for line in p.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                obj = json.loads(line)
                done[str(obj["_chunk_key"])] = obj
            except Exception:
                pass
    return done

def append_ckpt(name: str, row: dict):
    p = CKPT_DIR / f"{name}.jsonl"
    with open(p, "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")

def parse_json_array(text: str) -> list:
    if not text:
        return []
    m = re.search(r"\[[\s\S]*\]", text)
    if not m:
        return []
    try:
        val = json.loads(m.group(0))
        return val if isinstance(val, list) else []
    except Exception:
        return []

async def ask_chunk(sem: asyncio.Semaphore, prompt: str) -> list:
    async with sem:
        last_err = ""
        for model in MODELS:
            for attempt in range(3):
                try:
                    resp = await asyncio.to_thread(
                        client.models.generate_content,
                        model=model,
                        contents=prompt,
                        config=types.GenerateContentConfig(temperature=0.1),
                    )
                    parsed = parse_json_array(resp.text)
                    if parsed:
                        return parsed
                    last_err = f"{model}:empty_json"
                except Exception as e:
                    s = str(e)
                    last_err = f"{model}:{s[:100]}"
                    if "429" in s or "RESOURCE_EXHAUSTED" in s:
                        await asyncio.sleep(3 + 2 * attempt)
                        break  # rotate to next fallback model on 429
                    await asyncio.sleep(1.5 * (2 ** attempt))
        print("  WARN chunk failed:", last_err, flush=True)
        return []

async def run_chunks(items: list, chunk_size: int, ckpt_name: str, builder_fn, concurrency: int = 4):
    done = load_ckpt(ckpt_name)
    chunks = [(i, items[i:i + chunk_size]) for i in range(0, len(items), chunk_size)]
    pending = [(i, ch) for i, ch in chunks if str(i) not in done]
    print(f"[{ckpt_name}] Total items: {len(items)} | Chunks cached: {len(done)}/{len(chunks)} | Pending chunks: {len(pending)}", flush=True)

    if pending:
        sem = asyncio.Semaphore(concurrency)
        t0 = time.time()

        async def do_one(idx, ch):
            res = await builder_fn(sem, idx, ch)
            obj = {"_chunk_key": str(idx), "items": res}
            return obj

        tasks = [do_one(i, ch) for i, ch in pending]
        finished = 0
        for coro in asyncio.as_completed(tasks):
            obj = await coro
            done[obj["_chunk_key"]] = obj
            append_ckpt(ckpt_name, obj)
            finished += 1
            print(f"  [{ckpt_name}] chunk {finished}/{len(pending)} ({time.time() - t0:.1f}s)", flush=True)

    out = []
    for i, _ in chunks:
        out.extend(done[str(i)]["items"])
    return out

# ---------------- BATCH 1 ----------------
async def run_batch1():
    combined_jobs = [
        ("ec", x) for x in BUNDLE["annual_extracurriculars"]
    ] + [
        ("opp", x) for x in BUNDLE["opportunities"]
    ]

    async def process_ec_opp_chunk(sem, idx, chunk):
        compact = []
        raw_map = {}
        http_map = {}
        for kind, item in chunk:
            key = f"{kind}:{item['id']}"
            group = "annual_extracurriculars" if kind == "ec" else "opportunities"
            http = HTTP1.get((group, str(item["id"])), {"ok": False, "status": 0, "final_url": "", "title": "", "snippet": ""})
            raw_map[key] = (kind, item)
            http_map[key] = http
            compact.append({
                "key": key,
                "title": item.get("name_en") or item.get("title", ""),
                "category_hint": item.get("category", ""),
                "section_hint": item.get("section", "ec"),
                "url": http.get("final_url") or item.get("official_apply_or_dates_url") or item.get("official_website") or item.get("link", ""),
                "http_ok": http.get("ok"),
                "page_title": http.get("title", "")[:100],
                "page_snippet": http.get("snippet", "")[:260],
                "summary": (item.get("summary_en") or item.get("shortDescription") or "")[:200],
                "known_months": item.get("active_months", []),
                "known_deadline": item.get("deadline"),
            })

        prompt = f"""You are verifying student opportunities as of {TODAY_STR} using live scraped HTTP evidence + your knowledge.
For EACH object in this list, verify:
1) Clean English title & summary (fix any ??? mojibake like 14???20 -> 14–20).
2) "recurrence_type": "annual" (known recurring yearly program/competition/activity) or "one_off_uncertain" (one-time event or uncertain if recurring yearly).
3) "current_status": "open_now" | "opening_soon" | "closed" as of December ({TODAY_STR}).
4) "active_months": list of English month names when applications are typically open (or "is_rolling": true).
5) Official taxonomy:
   - "uc_category": one of {json.dumps(UC_HIGH_LEVEL_TYPES)}
   - "common_app_type": one of {json.dumps(COMMON_APP_ACTIVITY_TYPES)} or null
   - "scholarship_funding_source": "Institutional" | "Government" | "Private / Outside" or null (for scholarships)
   - "scholarship_eligibility": subset of {json.dumps(NACAC_ELIGIBILITY_CRITERIA)} (or [])

Items: {json.dumps(compact, ensure_ascii=False)}

Return ONLY a valid JSON array matching EVERY exact "key":
[{{"key":"...","clean_title":"...","clean_summary":"...","recurrence_type":"annual","current_status":"open_now","open_date":null,"deadline_date":null,"is_rolling":false,"active_months":["December"],"uc_category":"...","common_app_type":"...","scholarship_funding_source":null,"scholarship_eligibility":[],"notes":"..."}}]"""

        parsed = await ask_chunk(sem, prompt)
        by_key = {str(p.get("key")): p for p in parsed if isinstance(p, dict)}
        results = []
        for key, (kind, item) in raw_map.items():
            v = by_key.get(key, {})
            http = http_map[key]
            recur = v.get("recurrence_type") or ("annual" if kind == "ec" else "one_off_uncertain")
            status = v.get("current_status") or "closed"
            results.append({
                "id": str(item["id"]),
                "origin": kind,
                "title_en": v.get("clean_title") or item.get("name_en") or item.get("title"),
                "title_ar": item.get("name_ar", ""),
                "summary_en": v.get("clean_summary") or item.get("summary_en") or item.get("shortDescription", ""),
                "verified_url": http.get("final_url") or item.get("official_apply_or_dates_url") or item.get("official_website") or item.get("link", ""),
                "url_ok": http.get("ok", False),
                "http_status": http.get("status", 0),
                "recurrence_type": recur,
                "current_status": status,
                "open_date": v.get("open_date"),
                "deadline_date": v.get("deadline_date") or item.get("deadline"),
                "is_rolling": v.get("is_rolling", item.get("is_rolling", False)),
                "active_months": v.get("active_months") or item.get("active_months", []),
                "usual_launch_months": item.get("usual_launch_months", []),
                "uc_category": v.get("uc_category"),
                "common_app_type": v.get("common_app_type"),
                "scholarship_funding_source": v.get("scholarship_funding_source"),
                "scholarship_eligibility": v.get("scholarship_eligibility", []),
                "verification_notes": v.get("notes", ""),
                "raw": item,
            })
        return results

    all_ec_opp = await run_chunks(combined_jobs, 10, "batch1_ec_opp_v2", process_ec_opp_chunk, concurrency=4)
    annual_merged = [r for r in all_ec_opp if r["recurrence_type"] == "annual"]
    one_off_active = [r for r in all_ec_opp if r["recurrence_type"] != "annual" and r["current_status"] in ("open_now", "opening_soon")]

    (OUT_DIR / "annual_programs_and_activities.json").write_text(json.dumps(annual_merged, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT_DIR / "one_off_active_opportunities.json").write_text(json.dumps(one_off_active, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Split saved -> annual_programs_and_activities={len(annual_merged)}, one_off_active={len(one_off_active)}", flush=True)

    async def verify_fact_chunk(kind, group, items_list, ckpt_name, out_name):
        async def worker(sem, idx, chunk):
            compact = []
            for item in chunk:
                slug = item["slug"]
                http = HTTP1.get((group, slug), {"ok": False, "status": 0, "final_url": "", "title": "", "snippet": ""})
                compact.append({
                    "slug": slug,
                    "name": item.get("titleEn") or item.get("nameEn") or slug,
                    "url": http.get("final_url") or item.get("officialUrl") or item.get("officialPortalUrl") or "",
                    "http_ok": http.get("ok"),
                    "http_status": http.get("status"),
                    "page_title": http.get("title", "")[:100],
                    "deadline_window": item.get("deadlineWindowEn", ""),
                    "deadlines": item.get("deadlinesEn", [])[:3],
                })
            prompt = f"""Verify these {kind} records as of {TODAY_STR} using HTTP probe + admissions facts.
Items: {json.dumps(compact, ensure_ascii=False)}
Return ONLY a JSON array matching every "slug":
[{{"slug":"...","current_status":"open_now|opening_soon|closed","verified_deadline_window_en":"...","verified_deadlines_en":["..."],"funding_source":"Institutional|Government|Private / Outside|null","eligibility":["Merit-Based"],"notes":"concise 2026 verification note"}}]"""
            parsed = await ask_chunk(sem, prompt)
            by_slug = {str(p.get("slug")): p for p in parsed if isinstance(p, dict)}
            out = []
            for item in chunk:
                slug = item["slug"]
                http = HTTP1.get((group, slug), {"ok": False, "status": 0, "final_url": ""})
                out.append({
                    "slug": slug,
                    "http_ok": http.get("ok", False),
                    "http_status": http.get("status", 0),
                    "final_url": http.get("final_url", ""),
                    "verified": by_slug.get(slug, {}),
                    "raw": item,
                })
            return out

        res = await run_chunks(items_list, 10, ckpt_name, worker, concurrency=4)
        (OUT_DIR / out_name).write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")

    await verify_fact_chunk("country admissions", "countries", BUNDLE["countries"], "batch1_countries_v2", "countries_verified.json")
    await verify_fact_chunk("university", "guide_universities", BUNDLE["guide_universities"], "batch1_guide_unis_v2", "guide_universities_verified.json")
    await verify_fact_chunk("scholarship", "scholarship_facts", BUNDLE["scholarship_facts"], "batch1_schol_facts_v2", "scholarship_facts_verified.json")
    print("BATCH 1 COMPLETE!", flush=True)

# ---------------- BATCH 2 ----------------
async def run_batch2():
    async def worker(sem, idx, chunk):
        compact = []
        broken_map = {}
        for g in chunk:
            urls = []
            for r in (g.get("resources") or []):
                u = r.get("url") if isinstance(r, dict) else (r if isinstance(r, str) else None)
                if u and u.startswith(("http://", "https://")):
                    urls.append(u)
            broken = [u for u in urls if not HTTP1B.get(u, {}).get("ok", False)]
            broken_map[g["slug"]] = (len(urls), broken)
            compact.append({
                "slug": g["slug"],
                "titleEn": g.get("titleEn", ""),
                "pillar": g.get("pillarSlug", ""),
                "total_links": len(urls),
                "broken_links": broken[:4],
            })
        prompt = f"""Classify and audit these student guides as of {TODAY_STR}.
Guides: {json.dumps(compact, ensure_ascii=False)}
Return ONLY a JSON array matching every "slug":
[{{"slug":"...","uc_category":"Extracurricular Activity|Educational Preparation Program|Award or Honor|Volunteering / Community Service|Work Experience|Scholarship|University Admission","common_app_type":null,"needs_update":false,"update_note":"..."}}]"""
        parsed = await ask_chunk(sem, prompt)
        by_slug = {str(p.get("slug")): p for p in parsed if isinstance(p, dict)}
        out = []
        for g in chunk:
            total_l, broken = broken_map[g["slug"]]
            out.append({
                "slug": g["slug"],
                "title": g.get("title"),
                "titleEn": g.get("titleEn"),
                "total_links": total_l,
                "broken_links": broken,
                "verified": by_slug.get(g["slug"], {}),
            })
        return out

    res = await run_chunks(BUNDLE["guides"], 15, "batch2_guides_v2", worker, concurrency=4)
    (OUT_DIR / "guides_verified.json").write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"BATCH 2 COMPLETE! ({len(res)} guides)", flush=True)

# ---------------- BATCH 3 ----------------
async def run_batch3():
    async def uni_worker(sem, idx, chunk):
        compact = []
        for u in chunk:
            http = HTTP1.get(("universities_1501", str(u["uniId"])), {"ok": False, "status": 0, "final_url": u.get("website", ""), "title": ""})
            compact.append({
                "uniId": u["uniId"],
                "name": u.get("name"),
                "country": u.get("country"),
                "qs": u.get("qsRankText"),
                "website": http.get("final_url") or u.get("website"),
                "http_ok": http.get("ok"),
                "page_title": http.get("title", "")[:80],
            })
        prompt = f"""Verify admissions windows & portals for each university as of {TODAY_STR}.
Universities: {json.dumps(compact, ensure_ascii=False)}
Return ONLY a JSON array matching EVERY "uniId" (int):
[{{"uniId":1,"undergrad_open_months":["October","November","December","January"],"undergrad_status_now":"open_now|opening_soon|closed","postgrad_open_months":["October","November","December","January"],"postgrad_status_now":"open_now|opening_soon|closed","admissions_portal":"e.g. Common App / UCAS / uni-assist / Direct","notes":"1 concise sentence"}}]"""
        parsed = await ask_chunk(sem, prompt)
        by_id = {str(p.get("uniId")): p for p in parsed if isinstance(p, dict)}
        out = []
        for u in chunk:
            uid = str(u["uniId"])
            http = HTTP1.get(("universities_1501", uid), {"ok": False, "status": 0, "final_url": u.get("website", "")})
            out.append({
                "uniId": u["uniId"],
                "name": u.get("name"),
                "country": u.get("country"),
                "http_ok": http.get("ok", False),
                "http_status": http.get("status", 0),
                "final_url": http.get("final_url", u.get("website", "")),
                "verified": by_id.get(uid, {}),
                "raw": u,
            })
        return out

    unis_res = await run_chunks(BUNDLE["universities"], 15, "batch3_unis_1501_v2", uni_worker, concurrency=4)
    (OUT_DIR / "universities_verified_1501.json").write_text(json.dumps(unis_res, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"1,501 Universities Fleet COMPLETE! Total: {len(unis_res)}", flush=True)

    async def way_worker(sem, idx, chunk):
        compact = [{
            "key": f"{w['uniId']}_{w['wayNo']}",
            "title": w.get("title", "")[:90],
            "provider": w.get("provider", "")[:60],
            "scope": w.get("scope", "")[:40],
            "coverage": w.get("coverage", "")[:60],
        } for w in chunk]
        prompt = f"""Classify each university funding track using official NACAC / College Board taxonomy.
Tracks: {json.dumps(compact, ensure_ascii=False)}
Return ONLY a JSON array matching every "key":
[{{"key":"...","funding_source":"Institutional|Government|Private / Outside","eligibility":["Merit-Based"]}}]"""
        parsed = await ask_chunk(sem, prompt)
        by_key = {str(p.get("key")): p for p in parsed if isinstance(p, dict)}
        out = []
        for w in chunk:
            k = f"{w['uniId']}_{w['wayNo']}"
            urls = w.get("sourceUrls") or []
            u0 = urls[0] if urls else ""
            u_info = HTTP1B.get(u0, {"ok": False, "status": 0, "final_url": u0})
            c = by_key.get(k, {})
            out.append({
                "uniId": w["uniId"],
                "wayNo": w["wayNo"],
                "title": w.get("title"),
                "url_ok": u_info.get("ok", False),
                "final_url": u_info.get("final_url", u0),
                "funding_source": c.get("funding_source", "Institutional"),
                "eligibility": c.get("eligibility", ["Merit-Based"]),
            })
        return out

    ways_res = await run_chunks(BUNDLE["ways"], 40, "batch3_ways_5560_v3", way_worker, concurrency=4)
    (OUT_DIR / "ways_verified.json").write_text(json.dumps(ways_res, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"BATCH 3 COMPLETE! Verified {len(ways_res)} funding ways.", flush=True)

if BATCH == "1":
    asyncio.run(run_batch1())
elif BATCH == "2":
    asyncio.run(run_batch2())
elif BATCH == "3":
    asyncio.run(run_batch3())
elif BATCH == "all":
    asyncio.run(run_batch1())
    asyncio.run(run_batch2())
    asyncio.run(run_batch3())
else:
    raise ValueError(f"Unknown BATCH={BATCH}")
