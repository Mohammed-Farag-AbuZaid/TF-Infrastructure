import os, json, re, asyncio, time
from pathlib import Path
from bs4 import BeautifulSoup
import aiohttp
import nest_asyncio

nest_asyncio.apply()
t0 = time.time()

with open("/content/tf_unions_raw_bundle.json", "r", encoding="utf-8") as f:
    BUNDLE = json.load(f)

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; TFUnions-Verifier/1.0; +https://tfunions.com)"}

async def probe(session: aiohttp.ClientSession, sem: asyncio.Semaphore, item_id: str, group: str, url: str):
    if not url or not isinstance(url, str) or not url.startswith(("http://", "https://")):
        return {"id": item_id, "group": group, "url": url, "ok": False, "status": 0, "final_url": url, "title": "", "snippet": ""}
    async with sem:
        try:
            async with session.get(url, allow_redirects=True, timeout=aiohttp.ClientTimeout(total=12)) as resp:
                status = resp.status
                final_url = str(resp.url)
                ct = resp.headers.get("content-type", "")
                title, snippet = "", ""
                if "text/html" in ct and status < 400:
                    raw = await resp.content.read(60_000)
                    soup = BeautifulSoup(raw.decode("utf-8", errors="ignore"), "html.parser")
                    if soup.title and soup.title.string:
                        title = soup.title.string.strip()[:160]
                    for tag in soup(["script", "style", "noscript"]):
                        tag.decompose()
                    snippet = re.sub(r"\s+", " ", soup.get_text(" ")).strip()[:600]
                return {"id": item_id, "group": group, "url": url, "ok": status < 400, "status": status, "final_url": final_url, "title": title, "snippet": snippet}
        except Exception as e:
            return {"id": item_id, "group": group, "url": url, "ok": False, "status": 0, "final_url": url, "title": "", "snippet": str(e)[:100]}

async def main():
    jobs = []
    for o in BUNDLE["opportunities"]:
        jobs.append((str(o["id"]), "opportunities", o.get("link", "")))
    for ec in BUNDLE["annual_extracurriculars"]:
        u = ec.get("official_apply_or_dates_url") or ec.get("official_website") or ""
        jobs.append((str(ec["id"]), "annual_extracurriculars", u))
    for c in BUNDLE["countries"]:
        jobs.append((c["slug"], "countries", c.get("officialPortalUrl", "")))
    for gu in BUNDLE["guide_universities"]:
        jobs.append((gu["slug"], "guide_universities", gu.get("officialUrl", "")))
    for sf in BUNDLE["scholarship_facts"]:
        jobs.append((sf["slug"], "scholarship_facts", sf.get("officialUrl", "")))
    for u in BUNDLE["universities"]:
        jobs.append((str(u["uniId"]), "universities_1501", u.get("website", "")))

    print(f"Probing {len(jobs)} official URLs asynchronously on Colab Pro...")
    sem = asyncio.Semaphore(80)
    connector = aiohttp.TCPConnector(limit=100, ssl=False)
    results = []
    async with aiohttp.ClientSession(headers=HEADERS, connector=connector) as session:
        tasks = [probe(session, sem, i, g, u) for i, g, u in jobs]
        done_n = 0
        for coro in asyncio.as_completed(tasks):
            r = await coro
            results.append(r)
            done_n += 1
            if done_n % 250 == 0 or done_n == len(tasks):
                print(f"  Progress: {done_n}/{len(tasks)} ({time.time() - t0:.1f}s)", flush=True)

    Path("/content/stage1_http_report.json").write_text(json.dumps(results, ensure_ascii=False), encoding="utf-8")

    summary = {}
    for r in results:
        g = r["group"]
        s = summary.setdefault(g, {"total": 0, "ok": 0, "failed": 0})
        s["total"] += 1
        if r["ok"]:
            s["ok"] += 1
        else:
            s["failed"] += 1
    print(f"\nStage 1 HTTP Check finished in {time.time() - t0:.1f}s:")
    print(json.dumps(summary, indent=2))

asyncio.run(main())
