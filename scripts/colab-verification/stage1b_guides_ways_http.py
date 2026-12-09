import json, re, asyncio, time
from pathlib import Path
from bs4 import BeautifulSoup
import aiohttp
import nest_asyncio

nest_asyncio.apply()
t0 = time.time()

with open("/content/tf_unions_raw_bundle.json", "r", encoding="utf-8") as f:
    BUNDLE = json.load(f)

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; TFUnions-Verifier/1.0; +https://tfunions.com)"}

# Deduplicate unique URLs across guides + ways so we don't hit the same host thousands of times redundantly
unique_urls = {}
for g in BUNDLE["guides"]:
    for r in (g.get("resources") or []):
        u = r.get("url") if isinstance(r, dict) else (r if isinstance(r, str) else None)
        if u and isinstance(u, str) and u.startswith(("http://", "https://")):
            unique_urls.setdefault(u, []).append(("guide", g["slug"]))

for w in BUNDLE["ways"]:
    for u in (w.get("sourceUrls") or []):
        if u and isinstance(u, str) and u.startswith(("http://", "https://")):
            unique_urls.setdefault(u, []).append(("way", f"{w['uniId']}_{w['wayNo']}"))

print(f"Found {len(unique_urls)} unique URLs across 326 guides + 5,560 ways. Probing...", flush=True)

async def check_one(session, sem, url):
    async with sem:
        try:
            async with session.head(url, allow_redirects=True, timeout=aiohttp.ClientTimeout(total=8)) as resp:
                if resp.status < 400:
                    return url, {"ok": True, "status": resp.status, "final_url": str(resp.url)}
                # fallback GET for hosts rejecting HEAD (405/403)
            async with session.get(url, allow_redirects=True, timeout=aiohttp.ClientTimeout(total=10)) as resp2:
                return url, {"ok": resp2.status < 400, "status": resp2.status, "final_url": str(resp2.url)}
        except Exception as e:
            return url, {"ok": False, "status": 0, "final_url": url, "err": str(e)[:80]}

async def main():
    sem = asyncio.Semaphore(100)
    connector = aiohttp.TCPConnector(limit=120, ssl=False)
    url_status = {}
    async with aiohttp.ClientSession(headers=HEADERS, connector=connector) as session:
        tasks = [check_one(session, sem, u) for u in unique_urls.keys()]
        done = 0
        for coro in asyncio.as_completed(tasks):
            u, res = await coro
            url_status[u] = res
            done += 1
            if done % 500 == 0 or done == len(tasks):
                print(f"  Progress: {done}/{len(tasks)} ({time.time() - t0:.1f}s)", flush=True)

    Path("/content/stage1b_urls_report.json").write_text(json.dumps(url_status, ensure_ascii=False), encoding="utf-8")
    ok_cnt = sum(1 for v in url_status.values() if v["ok"])
    print(f"Stage 1b done in {time.time() - t0:.1f}s: {ok_cnt}/{len(url_status)} unique URLs alive.")

asyncio.run(main())
