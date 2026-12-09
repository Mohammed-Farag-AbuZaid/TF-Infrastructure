#!/usr/bin/env python3
"""
Pure Colab Pro (A100 GPU + Live 6-Track Web/PDF Crawler, Zero API Fees)
University Admissions & Scholarship Deep Verifier for TF-Unions.

Reads:  unverified_unis_bundle.json.gz
Uses:   Local vLLM OpenAI-compatible endpoint (http://127.0.0.1:8000/v1)
        + Live DuckDuckGo site:<domain> search (ddgs)
        + Async HTTPX + Trafilatura HTML + PyPDF PDF extraction
Writes: verified_unis_ckpt.jsonl (incremental resume-safe checkpoint)
        verified-colab-chunk-XXX.json (25 universities per file, ready for merge_verified_uni_batches.mjs)
"""

import asyncio
import gzip
import io
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

import httpx
import trafilatura
from bs4 import BeautifulSoup
from ddgs import DDGS
from openai import AsyncOpenAI
from pypdf import PdfReader

# ---------------- CONFIG ----------------
VLLM_BASE_URL = os.environ.get("VLLM_BASE_URL", "http://127.0.0.1:8000/v1").strip()
BUNDLE_PATH = Path(os.environ.get("BUNDLE_PATH", "/content/unverified_unis_bundle.json.gz"))
OUT_DIR = Path(os.environ.get("OUT_DIR", "/content/drive/MyDrive/TF-Unions-Verified"))
CKPT_PATH = OUT_DIR / "verified_unis_ckpt.jsonl"
CHUNK_SIZE = int(os.environ.get("CHUNK_SIZE", "25"))
START_IDX = int(os.environ.get("START_IDX", "0"))
END_IDX = int(os.environ.get("END_IDX", "999999"))
CONCURRENCY = int(os.environ.get("CONCURRENCY", "4"))
HTTP_TIMEOUT = float(os.environ.get("HTTP_TIMEOUT", "14.0"))
MAX_PAGE_CHARS = 3800
MAX_TOTAL_EVIDENCE_CHARS = 34000
TODAY_STR = "2026-12-07"

BLOCKED_DOMAINS = {
    "reddit.com", "quora.com", "topuniversities.com", "timeshighereducation.com",
    "scholarshipportal.com", "mastersportal.com", "bachelorsportal.com",
    "phdportal.com", "shiksha.com", "yocket.com", "collegedunia.com",
    "leverageedu.com", "idp.com", "studee.com", "educations.com",
    "opportunitiescorners.com", "scholars4dev.com", "opportunitiesforafricans.com",
    "scholarshiproar.com", "wikipedia.org", "youtube.com", "facebook.com",
    "instagram.com", "tiktok.com", "twitter.com", "x.com", "linkedin.com",
    "medium.com", "slideshare.net", "scribd.com", "coursehero.com",
}

OFFICIAL_GOV_PROVIDERS = [
    "fulbright-egypt.org", "chevening.org", "study-uk.britishcouncil.org",
    "worldbank.org", "isdb.org", "qalaascholarships.org", "cdm.edu.eg",
    "sus.cdm.edu.eg", "onsisawirisscholarship.com", "sawirisfoundation.org",
    "apply.amideast.org", "aauw.org", "erasmus-plus.ec.europa.eu", "daad.de",
    "sbfi.admin.ch", "gatescambridge.org", "cambridgetrust.org", "rhodeshouse.ox.ac.uk",
    "a-star.edu.sg", "campuschina.org", "studyinkorea.go.kr", "studyinjapan.go.jp",
    "the.akdn", "mastercardfdn.org", "dfat.gov.au", "education.gov.au",
    "campusfrance.org", "ucas.com", "commonapp.org", "ouac.on.ca",
]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/pdf,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}


def root_domain(url: str) -> str:
    try:
        host = urlparse(url).netloc.lower().split(":")[0]
        if host.startswith("www."):
            host = host[4:]
        return host
    except Exception:
        return ""


def is_blocked_url(url: str) -> bool:
    if not url or not url.startswith(("http://", "https://")):
        return True
    dom = root_domain(url)
    return any(dom == b or dom.endswith("." + b) for b in BLOCKED_DOMAINS)


def clean_text(txt: str, limit: int = MAX_PAGE_CHARS) -> str:
    txt = re.sub(r"\r\n?", "\n", txt or "")
    txt = re.sub(r"[ \t]+", " ", txt)
    txt = re.sub(r"\n{3,}", "\n\n", txt)
    return txt.strip()[:limit]


def ddg_search_sync(query: str, max_results: int = 5) -> list[dict]:
    results = []
    try:
        with DDGS() as ddgs:
            for r in ddgs.text(query, max_results=max_results):
                url = r.get("href") or r.get("link") or ""
                if url and not is_blocked_url(url):
                    results.append({
                        "url": url,
                        "title": (r.get("title") or "").strip(),
                        "snippet": (r.get("body") or r.get("snippet") or "").strip(),
                    })
    except Exception:
        pass
    return results


async def ddg_search(query: str, max_results: int = 5) -> list[dict]:
    return await asyncio.to_thread(ddg_search_sync, query, max_results)


def extract_pdf_text(content: bytes) -> str:
    try:
        reader = PdfReader(io.BytesIO(content))
        chunks = []
        for page in reader.pages[:12]:
            t = page.extract_text() or ""
            if t.strip():
                chunks.append(t)
        return clean_text("\n\n".join(chunks), MAX_PAGE_CHARS + 1200)
    except Exception:
        return ""


def extract_html_text(html: str, url: str) -> str:
    try:
        txt = trafilatura.extract(
            html,
            url=url,
            include_tables=True,
            include_links=False,
            no_fallback=False,
        )
        if txt and len(txt.strip()) >= 180:
            return clean_text(txt, MAX_PAGE_CHARS)
    except Exception:
        pass
    try:
        soup = BeautifulSoup(html, "html.parser")
        for tag in soup(["script", "style", "noscript", "svg"]):
            tag.decompose()
        return clean_text(soup.get_text("\n"), MAX_PAGE_CHARS)
    except Exception:
        return ""


async def fetch_url(client: httpx.AsyncClient, url: str) -> tuple[str, str]:
    if is_blocked_url(url):
        return url, ""
    try:
        resp = await client.get(url, follow_redirects=True, timeout=HTTP_TIMEOUT)
        if resp.status_code >= 400:
            return str(resp.url), ""
        final_url = str(resp.url)
        if is_blocked_url(final_url):
            return final_url, ""
        ct = (resp.headers.get("content-type") or "").lower()
        if "pdf" in ct or final_url.lower().endswith(".pdf"):
            return final_url, extract_pdf_text(resp.content)
        if "html" in ct or "text" in ct or not ct:
            return final_url, extract_html_text(resp.text, final_url)
        return final_url, ""
    except Exception:
        return url, ""


async def gather_evidence_for_uni(
    http_client: httpx.AsyncClient,
    uni: dict,
    search_sem: asyncio.Semaphore,
    fetch_sem: asyncio.Semaphore,
) -> tuple[str, list[str]]:
    name = uni["name"]
    website = uni.get("website") or ""
    dom = root_domain(website)
    site_filter = f"site:{dom} " if dom else f'"{name}" '

    queries = [
        f'{site_filter}undergraduate admissions international requirements deadlines application fee 2026 2027',
        f'{site_filter}graduate master PhD admissions requirements deadlines application fee 2026 2027',
        f'{site_filter}international tuition fees annual 2026 2027 undergraduate graduate',
        f'{site_filter}English language proficiency IELTS TOEFL exemption waiver SAT GRE',
        f'{site_filter}Egypt international qualifications equivalency "Thanaweya" OR "secondary" OR "country"',
        f'{site_filter}international scholarships fellowship tuition waiver assistantship financial aid',
    ]

    async def run_q(q: str) -> list[dict]:
        async with search_sem:
            await asyncio.sleep(0.25)
            return await ddg_search(q, max_results=4)

    search_batches = await asyncio.gather(*(run_q(q) for q in queries))

    url_queue: list[str] = []
    seen = set()

    def add_url(u: str):
        if u and not is_blocked_url(u):
            norm = u.split("#")[0].strip()
            if norm not in seen:
                seen.add(norm)
                url_queue.append(norm)

    if uni.get("admissions_portal_url"):
        add_url(uni["admissions_portal_url"])
    for lvl in ["bachelor", "master", "phd"]:
        p = ((uni.get("current_levels") or {}).get(lvl) or {}).get("portal_url")
        if p:
            add_url(p)
    for w in uni.get("ways") or []:
        if w.get("apply_url"):
            add_url(w["apply_url"])
        for su in (w.get("sources") or [])[:2]:
            add_url(su)

    snippets_by_url = {}
    for res_list in search_batches:
        for r in res_list:
            add_url(r["url"])
            if r.get("snippet"):
                snippets_by_url[r["url"].split("#")[0].strip()] = f"{r['title']} — {r['snippet']}"

    # Cap fetches per university to ~20 highest-value official pages/PDFs
    target_urls = url_queue[:20]

    async def safe_fetch(u: str):
        async with fetch_sem:
            return await fetch_url(http_client, u)

    fetched = await asyncio.gather(*(safe_fetch(u) for u in target_urls))

    evidence_blocks = []
    verified_urls = []
    total_chars = 0

    for orig_u, (final_u, body) in zip(target_urls, fetched):
        u_clean = final_u or orig_u
        text = body or snippets_by_url.get(orig_u, "")
        if not text or len(text) < 40:
            continue
        if u_clean not in verified_urls:
            verified_urls.append(u_clean)
        block = f"[SOURCE_URL: {u_clean}]\n{text}\n"
        if total_chars + len(block) > MAX_TOTAL_EVIDENCE_CHARS:
            remain = MAX_TOTAL_EVIDENCE_CHARS - total_chars
            if remain > 350:
                evidence_blocks.append(block[:remain] + "\n...[truncated]...\n")
            break
        evidence_blocks.append(block)
        total_chars += len(block)

    return "\n---\n".join(evidence_blocks), verified_urls


async def gather_gap_evidence(
    http_client: httpx.AsyncClient,
    uni: dict,
    missing_fields: list[str],
    search_sem: asyncio.Semaphore,
    fetch_sem: asyncio.Semaphore,
) -> tuple[str, list[str]]:
    name = uni["name"]
    dom = root_domain(uni.get("website") or "")
    site_filter = f"site:{dom} " if dom else f'"{name}" '
    extra_queries = []
    if any("tuition" in m for m in missing_fields):
        extra_queries.append(f'{site_filter}"tuition" OR "fees" international undergraduate graduate 2026 2027')
    if any("deadline" in m or "open_date" in m for m in missing_fields):
        extra_queries.append(f'{site_filter}application deadlines 2026 2027 bachelor master phd intake')
    if any("scholar" in m for m in missing_fields):
        extra_queries.append(f'{site_filter}scholarship international merit financial aid stipend deadline 2026 2027')

    urls = []
    seen = set()
    for q in extra_queries:
        async with search_sem:
            await asyncio.sleep(0.2)
            res = await ddg_search(q, max_results=5)
        for r in res:
            u = r["url"].split("#")[0].strip()
            if u not in seen:
                seen.add(u)
                urls.append(u)

    blocks = []
    new_urls = []
    for u in urls[:8]:
        async with fetch_sem:
            fu, body = await fetch_url(http_client, u)
        if body and len(body) > 80:
            new_urls.append(fu)
            blocks.append(f"[SOURCE_URL: {fu}]\n{body}\n")
            if sum(len(b) for b in blocks) > 14000:
                break
    return "\n---\n".join(blocks), new_urls


SYSTEM_PROMPT = f"""You are a meticulous senior admissions & scholarship researcher. Reference date: {TODAY_STR}.
You MUST base your output ONLY on the live official web/PDF evidence supplied in [SOURCE_URL: ...] blocks plus verified corrections against the input university record. Never invent numbers, tuition fees, dates, scores, or URLs.

HIGH-VALUE QUALITY STANDARD (ZERO FLUFF):
- NEVER write vague filler ("strong academic performance", "competitive GPA", "varies by program", "check website" alone). Always extract concrete numbers, published thresholds/ranges, required IELTS/TOEFL/PTE/Duolingo overall + sub-scores (watch for scraped typos and TOEFL post-21 Jan 2026 1-6 scale), document counts, currency + academic year for annual tuition, and Egyptian credential equivalency (Thanaweya Amma %, Foundation vs direct entry, American Diploma + SAT/AP, IGCSE/A-Levels, Egyptian Bachelor's grade equivalence, visa/financial proof/blocked-account/TB/ATAS rules).
- FUNDING WAYS: Preserve every existing input way's exact "uniId" + "wayNo". Never drop an existing way — mark discontinued or Egypt/university-ineligible ways honestly ("discontinued": true or "egypt_eligibility": "not_eligible", explaining why in "egypt_notes").
- PROACTIVE DISCOVERY: Add verified official funding routes found in the [SOURCE_URL: ...] evidence (merit awards, need-based aid, tuition waivers, RA/TA assistantships, government/bilateral awards valid here) with "wayNo": null, "is_new": true. Only add ways confirmed on official evidence — never invent or pad with unverified awards.
- URLS & CITATIONS: Every URL in "admissions_portal_url", "portal_url", "apply_url", and "sources" MUST be a real https:// URL copied verbatim from official evidence or official input records. Never cite Reddit, Quora, blogs, aggregators, or token strings.

REQUIRED SINGLE-OBJECT JSON OUTPUT (Return ONLY ONE valid JSON object, no markdown fences or prose outside JSON):
{{
  "uniId": number,
  "name": string,
  "live_search_used": true,
  "website": string,
  "admissions_portal_url": string|null,
  "levels": {{
    "bachelor": {{ "portal_url", "intake_label", "open_date", "deadline_date", "date_estimated": boolean, "english_requirements", "english_waiver", "standardized_tests", "academic_requirements", "required_documents": [string], "tuition_international", "application_fee", "notes" }},
    "master": {{ ...same keys... }},
    "phd": {{ ...same keys... }}
  }},
  "egypt_notes": string,
  "ways": [
    {{ "uniId": number, "wayNo": number|null, "is_new": boolean, "discontinued": boolean, "title": string, "provider": string, "scope": "university"|"external_program", "coverage": "full"|"partial", "degree_levels": ["bachelor"|"master"|"phd"], "egypt_eligibility": "confirmed"|"likely"|"not_eligible", "apply_url": string|null, "open_date": string|null, "deadline_date": string|null, "date_estimated": boolean, "is_rolling": boolean, "intake_label": string|null, "date_notes": string|null, "what_it_covers": string, "eligibility": string, "requirements": string, "how_to_apply": string, "egypt_notes": string, "sources": [string] }}
  ],
  "sources": [string],
  "verification_notes": string
}}"""


def parse_json_object(text: str) -> dict | None:
    if not text:
        return None
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.I | re.S).strip()
    try:
        obj = json.loads(text)
        return obj if isinstance(obj, dict) else None
    except Exception:
        m = re.search(r"\{[\s\S]*\}", text)
        if not m:
            return None
        try:
            obj = json.loads(m.group(0))
            return obj if isinstance(obj, dict) else None
        except Exception:
            return None


def sanitize_record(obj: dict, orig: dict, fetched_urls: list[str]) -> dict:
    obj["uniId"] = orig["uniId"]
    obj["name"] = orig["name"]
    obj["live_search_used"] = True
    if not obj.get("website"):
        obj["website"] = orig.get("website")

    def clean_urls(urls):
        out = []
        for u in (urls or []):
            if isinstance(u, str) and u.startswith(("http://", "https://")) and not is_blocked_url(u):
                if u not in out:
                    out.append(u)
        return out

    obj["sources"] = clean_urls(obj.get("sources")) or clean_urls(fetched_urls)

    levels = obj.get("levels") or {}
    for lvl in ["bachelor", "master", "phd"]:
        ld = levels.get(lvl) or {}
        ld["date_estimated"] = bool(ld.get("date_estimated", False))
        if not isinstance(ld.get("required_documents"), list):
            ld["required_documents"] = []
        for dk in ["open_date", "deadline_date"]:
            v = ld.get(dk)
            if v and not re.match(r"^\d{4}-\d{2}-\d{2}$", str(v)):
                ld[dk] = None
        levels[lvl] = ld
    obj["levels"] = levels

    clean_ways = []
    for w in (obj.get("ways") or []):
        if not isinstance(w, dict) or not w.get("title"):
            continue
        w["uniId"] = orig["uniId"]
        w["is_new"] = bool(w.get("is_new", w.get("wayNo") is None))
        w["discontinued"] = bool(w.get("discontinued", False))
        w["date_estimated"] = bool(w.get("date_estimated", False))
        w["is_rolling"] = bool(w.get("is_rolling", False))

        scope = str(w.get("scope") or "university").lower()
        w["scope"] = "external_program" if "external" in scope else "university"

        cov = str(w.get("coverage") or "partial").lower()
        w["coverage"] = "full" if "full" in cov else "partial"

        el = str(w.get("egypt_eligibility") or "likely").lower()
        if "not" in el or "inelig" in el:
            w["egypt_eligibility"] = "not_eligible"
        elif "confirm" in el:
            w["egypt_eligibility"] = "confirmed"
        else:
            w["egypt_eligibility"] = "likely"

        dl = [d for d in (w.get("degree_levels") or []) if d in ("bachelor", "master", "phd")]
        w["degree_levels"] = dl or ["master", "phd"]

        for dk in ["open_date", "deadline_date"]:
            v = w.get(dk)
            if v and not re.match(r"^\d{4}-\d{2}-\d{2}$", str(v)):
                w[dk] = None

        au = w.get("apply_url")
        if not isinstance(au, str) or not au.startswith(("http://", "https://")) or is_blocked_url(au):
            w["apply_url"] = obj.get("admissions_portal_url") or obj.get("website")
        w["sources"] = clean_urls(w.get("sources"))
        clean_ways.append(w)

    obj["ways"] = clean_ways
    return obj


def detect_missing_fields(obj: dict) -> list[str]:
    missing = []
    lv = obj.get("levels") or {}
    if all(not (lv.get(k) or {}).get("tuition_international") for k in ["bachelor", "master", "phd"]):
        missing.append("tuition_international")
    if all(not (lv.get(k) or {}).get("deadline_date") for k in ["bachelor", "master", "phd"]):
        missing.append("deadline_date")
    if len(obj.get("ways") or []) == 0:
        missing.append("scholarships")
    return missing


def build_prompt_uni_view(uni: dict) -> dict:
    """Keep all essential admissions & way identifiers concise so scraped evidence fits comfortably in context."""
    slim_ways = []
    for w in (uni.get("ways") or []):
        slim_ways.append({
            "uniId": w.get("uniId"),
            "wayNo": w.get("wayNo"),
            "title": w.get("title"),
            "provider": w.get("provider"),
            "scope": w.get("scope"),
            "coverage": w.get("coverage"),
            "level": w.get("level"),
            "egypt_eligibility": w.get("egypt_eligibility"),
            "apply_url": w.get("apply_url"),
            "deadlines": (w.get("deadlines") or "")[:300],
            "what_it_covers": (w.get("what_it_covers") or "")[:320],
            "egypt_notes": (w.get("egypt_notes") or "")[:240],
            "sources": (w.get("sources") or [])[:2],
        })
    return {
        "uniId": uni.get("uniId"),
        "name": uni.get("name"),
        "country": uni.get("country"),
        "qs_rank": uni.get("qs_rank"),
        "website": uni.get("website"),
        "admissions_portal_url": uni.get("admissions_portal_url"),
        "current_intake_windows": uni.get("current_intake_windows"),
        "current_levels": uni.get("current_levels"),
        "current_general": None if uni.get("current_levels") else uni.get("current_general"),
        "ways": slim_ways,
    }


async def verify_one_university(
    llm: AsyncOpenAI,
    model_id: str,
    http_client: httpx.AsyncClient,
    uni: dict,
    llm_sem: asyncio.Semaphore,
    search_sem: asyncio.Semaphore,
    fetch_sem: asyncio.Semaphore,
) -> dict | None:
    evidence_text, fetched_urls = await gather_evidence_for_uni(http_client, uni, search_sem, fetch_sem)
    user_payload = json.dumps(build_prompt_uni_view(uni), ensure_ascii=False)
    max_total_chars = int(os.environ.get("MAX_PROMPT_CHARS", "44000"))

    async def ask_with_budget(header_text: str, ev_text: str) -> dict | None:
        ev = ev_text
        for attempt in range(3):
            avail = max(4000, max_total_chars - len(header_text))
            ev_slice = ev[:avail]
            prompt = f"{header_text}\nLIVE VERIFIED OFFICIAL EVIDENCE ({len(fetched_urls)} pages/PDFs):\n{ev_slice}\n\nReturn ONE complete verified JSON object strictly following the schema."
            try:
                resp = await llm.chat.completions.create(
                    model=model_id,
                    messages=[
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": prompt},
                    ],
                    temperature=0.1,
                    max_tokens=7500,
                    response_format={"type": "json_object"},
                )
                parsed = parse_json_object(resp.choices[0].message.content)
                if parsed:
                    return parsed
            except Exception as e:
                s = str(e)
                print(f"  [LLM retry {attempt+1} uniId={uni['uniId']}] {s[:160]}", flush=True)
                if "400" in s or "context" in s.lower() or "token" in s.lower():
                    ev = ev[: int(len(ev) * 0.62)]
                await asyncio.sleep(1.5)
        return None

    header = f"UNIVERSITY INPUT RECORD (uniId={uni['uniId']} — {uni['name']}):\n{user_payload}\n"
    result_obj = None
    async with llm_sem:
        result_obj = await ask_with_budget(header, evidence_text)

    if not result_obj:
        return None

    result_obj = sanitize_record(result_obj, uni, fetched_urls)

    # Automated Pass 2: targeted gap-filling if tuition / deadlines / ways came back empty
    missing = detect_missing_fields(result_obj)
    if missing:
        gap_text, gap_urls = await gather_gap_evidence(http_client, uni, missing, search_sem, fetch_sem)
        if gap_text:
            refine_header = (
                f"SECOND-PASS GAP AUDIT for uniId={uni['uniId']} ({uni['name']}).\n"
                f"Currently missing/empty: {', '.join(missing)}.\n"
                f"Fill ONLY what is verified in this NEW official evidence, and return the FULL updated JSON object.\n\n"
                f"CURRENT JSON:\n{json.dumps(result_obj, ensure_ascii=False)}\n"
            )
            async with llm_sem:
                refined = await ask_with_budget(refine_header, gap_text)
                if refined:
                    result_obj = sanitize_record(refined, uni, fetched_urls + gap_urls)

    return result_obj


def export_chunks(records: list[dict], out_dir: Path, chunk_size: int = CHUNK_SIZE):
    ordered = sorted(records, key=lambda x: x["uniId"])
    # Clean old chunk exports before writing fresh numbered ones
    for old in out_dir.glob("verified-colab-chunk-*.json"):
        old.unlink()
    total_chunks = (len(ordered) + chunk_size - 1) // chunk_size
    for idx in range(total_chunks):
        part = ordered[idx * chunk_size : (idx + 1) * chunk_size]
        p = out_dir / f"verified-colab-chunk-{idx + 1:03d}.json"
        p.write_text(json.dumps(part, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Exported {len(ordered)} verified universities into {total_chunks} chunk files in {out_dir}", flush=True)


async def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with gzip.open(BUNDLE_PATH, "rt", encoding="utf-8") as gf:
        bundle = json.load(gf)

    done_map: dict[int, dict] = {}
    if CKPT_PATH.exists():
        for line in CKPT_PATH.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                obj = json.loads(line)
                done_map[int(obj["uniId"])] = obj
            except Exception:
                pass

    target_slice = bundle[START_IDX:END_IDX]
    todo = [u for u in target_slice if u["uniId"] not in done_map]
    print(
        f"Loaded {len(bundle)} unverified unis | Slice [{START_IDX}:{END_IDX}]={len(target_slice)} | "
        f"Already checkpointed={len(done_map)} | Todo={len(todo)}",
        flush=True,
    )
    if not todo:
        export_chunks(list(done_map.values()), OUT_DIR)
        return

    llm = AsyncOpenAI(base_url=VLLM_BASE_URL, api_key="EMPTY")
    models = await llm.models.list()
    model_id = models.data[0].id
    print(f"Connected to local vLLM model: {model_id}", flush=True)

    llm_sem = asyncio.Semaphore(CONCURRENCY)
    search_sem = asyncio.Semaphore(3)
    fetch_sem = asyncio.Semaphore(12)

    ckpt_lock = asyncio.Lock()
    completed = 0

    async with httpx.AsyncClient(headers=HEADERS, follow_redirects=True) as http_client:
        async def worker(uni: dict):
            nonlocal completed
            res = await verify_one_university(llm, model_id, http_client, uni, llm_sem, search_sem, fetch_sem)
            completed += 1
            if res:
                async with ckpt_lock:
                    with open(CKPT_PATH, "a", encoding="utf-8") as fh:
                        fh.write(json.dumps(res, ensure_ascii=False) + "\n")
                    done_map[int(res["uniId"])] = res
                tuit_hits = sum(1 for k in ["bachelor", "master", "phd"] if (res.get("levels") or {}).get(k, {}).get("tuition_international"))
                print(
                    f"[{completed}/{len(todo)}] DONE uniId={res['uniId']} ({res['name'][:30]}) | "
                    f"ways={len(res['ways'])} | tuit={tuit_hits}/3 | sources={len(res['sources'])}",
                    flush=True,
                )
            else:
                print(f"[{completed}/{len(todo)}] FAIL uniId={uni['uniId']} ({uni['name'][:30]})", flush=True)

        await asyncio.gather(*(worker(u) for u in todo))

    export_chunks(list(done_map.values()), OUT_DIR)


if __name__ == "__main__":
    asyncio.run(main())
