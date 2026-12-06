"""Audit guides-portal JSON files for combined multi-topic guides and copyright-withheld notices."""
from __future__ import annotations

import glob
import json
import os
import re
from pathlib import Path

GUIDES_DIR = Path(__file__).resolve().parent.parent / "src" / "content" / "guides"

WITHHELD_MARKERS = [
    "إخفاء روابط Drive",
    "محمية بحقوق النشر",
    "محجوب مؤقت",
    "withheld",
]


def main() -> None:
    files = sorted(GUIDES_DIR.glob("*.json"))
    print(f"Auditing {len(files)} guide JSON files in {GUIDES_DIR}...")

    combined = []
    withheld = []
    for f in files:
        d = json.loads(f.read_text(encoding="utf-8"))
        slug = f.stem
        ten = d.get("titleEn", "")
        tar = d.get("title", "")

        # Detect multi-competition / multi-program mashups
        if (
            "/" in tar
            or "," in ten
            or any(
                k in slug
                for k in [
                    "imo_igo_amc",
                    "physics_astronomy",
                    "conrad_diamond",
                    "rsi_ssp_promys",
                    "yes_afs_susi",
                    "millennium_mckinsey",
                ]
            )
        ):
            combined.append((slug, d.get("pillarId", ""), ten))

        raw_txt = json.dumps(d, ensure_ascii=False)
        if any(m in raw_txt for m in WITHHELD_MARKERS):
            withheld.append(slug)

    print(f"\nCombined / Multi-Topic Candidates ({len(combined)}):")
    for slug, pid, ten in combined:
        print(f"  - {slug} ({pid}): {ten}")

    print(f"\nGuides with leftover withheld-link notices ({len(withheld)}):")
    for slug in withheld[:25]:
        print(f"  - {slug}")
    if len(withheld) > 25:
        print(f"  ... and {len(withheld) - 25} more")


if __name__ == "__main__":
    main()
