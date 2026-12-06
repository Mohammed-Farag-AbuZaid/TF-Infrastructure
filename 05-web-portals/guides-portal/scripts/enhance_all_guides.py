"""Enhance all existing guides: replace generic roadmap node stubs with grounded sec-2/sec-3/sec-4 prose, deduplicate resource URLs, and clean duplicate sec-2 headers."""
from __future__ import annotations

import html
import json
import re
from pathlib import Path
from typing import Dict, List

GUIDES_DIR = Path(__file__).resolve().parent.parent / "src" / "content" / "guides"

GENERIC_STUBS = {
    "ابدأ بالخطوات العملية الأولى في الخطة وبناء الأساس بهدوء.",
    "تأكد من جاهزية ملفك أو مستواك قبل الخطوة الرسمية.",
    "ركز مباشرة على نقاط القوة والتفاصيل الحاسمة في التقييم.",
    "أنهِ التجهيزات والتقديم قبل الموعد النهائي.",
}


def html_to_paragraphs(raw_html: str) -> List[str]:
    txt = re.sub(r"<br\s*/?>", "\n", raw_html)
    txt = re.sub(r"</li>", "\n", txt)
    txt = re.sub(r"<li>", "• ", txt)
    txt = re.sub(r"</(p|h1|h2|h3|div|tr)>", "\n", txt)
    txt = re.sub(r"<[^>]+>", "", txt)
    txt = html.unescape(txt)
    out = []
    for ln in txt.splitlines():
        s = " ".join(ln.split()).strip()
        if len(s) >= 25 and not s.startswith("2. خطة"):
            out.append(s)
    return out


def dedup_resources(res: Dict) -> int:
    seen = set()
    removed = 0
    for tier in ("tier1", "tier2", "tier3", "tier4", "tier5"):
        items = res.get(tier) or []
        kept = []
        for it in items:
            u = (it.get("url") or "").strip().rstrip("/").lower()
            if not u or u in seen:
                if u in seen:
                    removed += 1
                continue
            seen.add(u)
            kept.append(it)
        res[tier] = kept
    return removed


def enhance_guide(path: Path) -> Dict[str, int]:
    d = json.loads(path.read_text(encoding="utf-8"))
    nodes_fixed = 0
    sec_cleaned = 0

    secs = {s.get("id"): s for s in d.get("sections", [])}

    # Clean duplicate sec-2 header inside html
    if "sec-2" in secs:
        h = secs["sec-2"].get("html", "")
        new_h = re.sub(r"^<p>2\.\s*خطة[^<]+</p>", "", h).strip()
        if new_h != h:
            secs["sec-2"]["html"] = new_h
            sec_cleaned += 1

    p2 = html_to_paragraphs((secs.get("sec-2") or {}).get("html", ""))
    p3 = html_to_paragraphs((secs.get("sec-3") or {}).get("html", ""))
    p4 = html_to_paragraphs((secs.get("sec-4") or {}).get("html", ""))
    p5 = html_to_paragraphs((secs.get("sec-5") or {}).get("html", ""))

    nodes = d.get("nodes") or {}
    replacement_map = {
        "fz_2": p2[2:5] or p3[:2] or p2[:2],
        "fz_3": p4[:2] or p5[:2] or p2[-2:],
        "ft_2": p3[:3] or p2[2:4],
        "ft_3": p5[:2] or p4[:2] or p2[-2:],
    }

    for nid, n in nodes.items():
        prose = n.get("prose") or []
        is_generic = len(prose) == 0 or all(p.strip() in GENERIC_STUBS for p in prose)
        if is_generic and nid in replacement_map and replacement_map[nid]:
            n["prose"] = replacement_map[nid]
            nodes_fixed += 1

    dups_removed = dedup_resources(d.get("resources") or {})

    if nodes_fixed or dups_removed or sec_cleaned:
        path.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")

    return {"nodes_fixed": nodes_fixed, "dups_removed": dups_removed, "sec_cleaned": sec_cleaned}


def main() -> None:
    files = sorted(GUIDES_DIR.glob("*.json"))
    tot_nodes = 0
    tot_dups = 0
    tot_sec = 0
    touched = 0
    for f in files:
        r = enhance_guide(f)
        if any(r.values()):
            touched += 1
        tot_nodes += r["nodes_fixed"]
        tot_dups += r["dups_removed"]
        tot_sec += r["sec_cleaned"]
    print(f"ENHANCE_DONE files={len(files)} touched={touched} nodes_fixed={tot_nodes} dups_removed={tot_dups} sec2_headers_cleaned={tot_sec}")


if __name__ == "__main__":
    main()
