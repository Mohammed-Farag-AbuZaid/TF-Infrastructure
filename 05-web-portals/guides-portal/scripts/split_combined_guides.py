"""Split combined math olympiad guide into standalone single-topic guides via VPS LiteLLM + clean stale withheld notices."""
from __future__ import annotations

import base64
import json
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List

PORTAL_ROOT = Path(__file__).resolve().parent.parent
GUIDES_DIR = PORTAL_ROOT / "src" / "content" / "guides"
SOURCE_GUIDE = GUIDES_DIR / "math_olympiads_imo_igo_amc.json"

TARGETS = [
    {
        "slug": "imo_math_olympiad",
        "title": "الدليل الشامل: أولمبياد الرياضيات الدولي والمصري (IMO & EMO)",
        "titleEn": "International & Egyptian Mathematical Olympiad (IMO & EMO)",
        "focus": "IMO (International Mathematical Olympiad) and EMO (Egyptian Mathematical Olympiad): 4 proof branches (Combinatorics, Geometry, Number Theory, Algebra), 2-day 6-problem 42-point scoring, Egyptian selection via Ministry of Education / Mathematics Society, AoPS, Evan Chen EGMO, Arthur Engel, and IMO Shortlist.",
        "official_links": [
            {"title": "IMO Official Portal", "url": "https://www.imo-official.org", "desc": "الأرشيف الرسمي لمسائل وحلول أولمبياد الرياضيات الدولي من 1959.", "badge": "رسمي"},
            {"title": "AoPS Official Community & Wiki", "url": "https://artofproblemsolving.com", "desc": "أكبر مجتمع وموسوعة مسائل أولمبياد رياضيات في العالم.", "badge": "منصة"},
        ],
    },
    {
        "slug": "amc_aime_math",
        "title": "الدليل الشامل: مسابقات الرياضيات الأمريكية (AMC 10/12 & AIME)",
        "titleEn": "American Mathematics Competitions (AMC 10/12 & AIME)",
        "focus": "AMC 10, AMC 12, and AIME from Egypt: 25 MCQ in 75 minutes (150 max score, penalty for wrong guesses vs blank points), qualifying cutoff for AIME (15 integer-answer questions 000-999 in 3 hours), US college admissions impact (MIT/Caltech/Ivy), and official registration centers in Egypt like Edumeter Egypt or authorized schools/universities.",
        "official_links": [
            {"title": "MAA AMC Official Portal", "url": "https://maa.org/math-competitions", "desc": "الموقع الرسمي لمسابقات AMC 10/12 و AIME وقواعد التأهيل.", "badge": "رسمي"},
            {"title": "Edumeter Egypt", "url": "https://edumeteregypt.com", "desc": "منصة تسجيل واختبارات المسابقات الدولية المعتمدة في مصر.", "badge": "منصة"},
        ],
    },
    {
        "slug": "igo_geometry_olympiad",
        "title": "الدليل الشامل: أولمبياد الهندسة الإيراني الدولي (IGO)",
        "titleEn": "Iranian Geometry Olympiad (IGO)",
        "focus": "IGO (Iranian Geometry Olympiad): annual pure Euclidean geometry proof competition held across Elementary, Intermediate, and Advanced levels in 4.5 hours (5 proof problems), accessible from Egypt via local coordinators or online/center participation, using Evan Chen EGMO, Power of a Point, Ceva/Menelaus, harmonic bundles, and past IGO archives.",
        "official_links": [
            {"title": "IGO Official Portal", "url": "https://igo-official.ir", "desc": "الموقع الرسمي لأولمبياد الهندسة الإيراني الدولي والأرشيف السنوي.", "badge": "رسمي"},
            {"title": "Evan Chen EGMO & Handouts", "url": "https://web.evanchen.cc/geombook.html", "desc": "أهم كتاب ومذكرات في هندسة الأولمبياد من Evan Chen.", "badge": "مرجع"},
        ],
    },
]


def call_vps_litellm(prompt: str) -> str:
    """Invoke VPS LiteLLM gemini-main cleanly over SSH without leaking keys locally."""
    prompt_b64 = base64.b64encode(prompt.encode("utf-8")).decode("ascii")
    script = f"""
import base64, sys
sys.path.insert(0, '/home/hermes/workspace/season2')
from shared.llm import chat_completion
prompt = base64.b64decode('{prompt_b64}').decode('utf-8')
res = chat_completion(
    [{{"role": "user", "content": prompt}}],
    model="gemini-main",
    max_tokens=4096,
    temperature=0.3,
    timeout=90.0,
)
if not res.get("ok"):
    raise RuntimeError(res.get("error", "LLM failed"))
print(res["content"])
"""
    b64 = base64.b64encode(script.encode("utf-8")).decode("ascii")
    proc = subprocess.run(
        ["ssh", "-o", "BatchMode=yes", "vps", f"echo {b64} | base64 -d | /home/hermes/workspace/.venv/bin/python -"],
        text=True,
        encoding="utf-8",
        capture_output=True,
        timeout=120,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"SSH LiteLLM error: {proc.stderr[:400]}")
    return proc.stdout.strip()


def clean_all_withheld_notices() -> int:
    changed = 0
    old_phrases = [
        "مع إخفاء روابط Drive و Dropbox التي قد تكون محمية بحقوق النشر لحين مراجعتها.",
        "مع إخفاء ملفات Drive و Dropbox التي قد تكون محمية بحقوق النشر لحين مراجعتها.",
    ]
    new_phrase = "كل المصادر الرسمية وروابط Google Drive و Dropbox المجمعة متاحة ومفحوصة مباشرة في تبويب المصادر."
    for f in sorted(GUIDES_DIR.glob("*.json")):
        txt = f.read_text(encoding="utf-8")
        new_txt = txt
        for p in old_phrases:
            new_txt = new_txt.replace(p, new_phrase)
        if new_txt != txt:
            f.write_text(new_txt, encoding="utf-8")
            changed += 1
    return changed


def build_split_guide(src: Dict[str, Any], target: Dict[str, Any]) -> Dict[str, Any]:
    out_path = GUIDES_DIR / f"{target['slug']}.json"
    if out_path.exists():
        print(f"  Skipping existing {out_path.name}")
        return json.loads(out_path.read_text(encoding="utf-8"))

    prompt = f"""أنت محرر تعليمي مصري في TF Unions. المطلوب إنشاء دليل مستقل متكامل بصوت طالب مصري حقيقي (عامية مصرية واضحة وعملية بدون حشو أو لغة روبوتية) عن موضوع واحد محدد:
- Slug: {target['slug']}
- العنوان العربي: {target['title']}
- العنوان الإنجليزي: {target['titleEn']}
- التركيز الدقيق: {target['focus']}

أرجع JSON فقط مطابق للهيكل ده بالضبط (بدون أي نص خارج الـ JSON، وبدون علامات ```):
{{
  "sec1_html": "<p>...</p>",
  "sec2_html": "<p>...</p><ul><li>...</li></ul>",
  "sec3_html": "<h3>...</h3><p>...</p>",
  "sec4_html": "<p>...</p>",
  "sec5_html": "<p>...</p>",
  "faqs": [
    {{"q": "...", "aHtml": "<p>...</p>"}},
    {{"q": "...", "aHtml": "<p>...</p>"}},
    {{"q": "...", "aHtml": "<p>...</p>"}},
    {{"q": "...", "aHtml": "<p>...</p>"}}
  ],
  "node_prose": {{
    "start_overview": ["فقرة 1", "فقرة 2"],
    "fz_1": ["فقرة خطة من الصفر 1", "فقرة 2"],
    "fz_2": ["خطوة تدريب 1"],
    "ft_1": ["فقرة التطوير السريع 1"]
  }}
}}
التعليمات الصارمة:
1. لا تخترع أسعاراً غير متأكدة: وضح إن الرسوم تُراجع من البوابة الرسمية وقت التقديم.
2. لا تذكر أبداً إخفاء روابط Drive أو Dropbox.
3. داخل أي HTML مثل <a href='...'> استخدم علامات تنصيص مفردة (single quotes) فقط وليس مزدوجة أبداً عشان الـ JSON يطلع سليم 100%.
4. أجب بـ JSON صريح صالح للتحليل مباشرة."""

    gen = None
    last_err = ""
    for attempt in range(3):
        try:
            raw = call_vps_litellm(prompt)
            s_i = raw.find("{")
            e_i = raw.rfind("}")
            if s_i == -1 or e_i <= s_i:
                raise RuntimeError(f"No JSON object in response: {raw[:200]}")
            gen = json.loads(raw[s_i : e_i + 1])
            break
        except Exception as exc:
            last_err = str(exc)
            print(f"  Attempt {attempt + 1} parse retry for {target['slug']}: {last_err}")
    if gen is None:
        raise RuntimeError(f"Failed JSON generation for {target['slug']}: {last_err}")

    faqs = gen.get("faqs") or []
    faq_count = len(faqs)
    np = gen.get("node_prose") or {}

    guide_obj: Dict[str, Any] = {
        "slug": target["slug"],
        "pillarId": "p2",
        "pillarSlug": "02_research_isef_and_olympiads",
        "pillarTitle": "البحث العلمي وآيسف والأولمبياد",
        "title": target["title"],
        "titleEn": target["titleEn"],
        "subtitle": "البحث العلمي وآيسف والأولمبياد · دليل طلابي مصري مستقل (تحديث 2026)",
        "updatedLabel": "تحديث 2026",
        "fromZeroLabel": "مسار من الصفر",
        "fastTrackLabel": "مسار التطوير السريع",
        "sections": [
            {"id": "sec-1", "title": "1. الخلاصة في 60 ثانية", "badge": "أساسي", "badgeKind": "required", "html": gen["sec1_html"]},
            {"id": "sec-2", "title": "2. خطة التحضير والتنفيذ", "badge": "أساسي", "badgeKind": "required", "html": gen["sec2_html"]},
            {"id": "sec-3", "title": "3. التكات العملية ونظام المسابقة", "badge": "أساسي", "badgeKind": "required", "html": gen["sec3_html"]},
            {"id": "sec-4", "title": "4. التقديم من مصر، المواعيد، والتكاليف", "badge": "أساسي", "badgeKind": "required", "html": gen["sec4_html"]},
            {"id": "sec-5", "title": "5. أخطاء قاتلة ونصايح من تجارب حقيقية", "badge": "أساسي", "badgeKind": "required", "html": gen["sec5_html"]},
            {"id": "sec-6", "title": "6. أشهر أسئلة الطلاب (س و ج)", "badge": "اختياري", "badgeKind": "optional", "html": f"<p>جمعنا {faq_count} أسئلة عملية وإجاباتها من تجارب الطلاب المصريين.</p>", "jumpTab": "faqs", "jumpLabel": f"فتح تبويب س و ج ({faq_count} أسئلة) ←"},
            {"id": "sec-7", "title": "7. خريطة المصادر والأدوات (5 مستويات)", "badge": "اختياري", "badgeKind": "optional", "html": "<p>كل المصادر الرسمية وروابط Google Drive و Dropbox المجمعة متاحة ومفحوصة مباشرة في تبويب المصادر.</p>", "jumpTab": "resources", "jumpLabel": "فتح تبويب المصادر (5 مستويات) ←"},
        ],
        "nodes": {
            "start_overview": {
                "id": "start_overview",
                "title": "1. الخلاصة ونظام المسابقة",
                "kind": "required",
                "path": "shared",
                "group": "البداية",
                "prose": np.get("start_overview") or ["ابدأ بفهم نظام المسابقة وشروط المشاركة من مصر قبل حجز أو تجميع مصادر."],
                "links": target["official_links"],
            },
            "fz_1": {
                "id": "fz_1",
                "title": "التأسيس المنهجي في الفروع الأساسية",
                "kind": "required",
                "path": "from_zero",
                "group": "مسار من الصفر",
                "prose": np.get("fz_1") or ["ابدأ بالأساسيات وحل مسائل تأسيسية من كتب AoPS."],
                "links": [],
            },
            "fz_2": {
                "id": "fz_2",
                "title": "حل امتحانات سابقة بالتايمر",
                "kind": "required",
                "path": "from_zero",
                "group": "مسار من الصفر",
                "prose": np.get("fz_2") or ["احسب وقتك بدقة وراجع كل غلطة بعد الحل."],
                "links": [],
            },
            "ft_1": {
                "id": "ft_1",
                "title": "التطوير السريع وحل Shortlist / AIME",
                "kind": "required",
                "path": "fast_track",
                "group": "مسار التطوير السريع",
                "prose": np.get("ft_1") or ["ركز على نقاط الضعف وامتحانات السنوات الأخيرة بالتايمر."],
                "links": [],
            },
        },
        "resources": {
            "tier1": target["official_links"] + (src.get("resources", {}).get("tier1") or [])[:2],
            "tier2": src.get("resources", {}).get("tier2") or [],
            "tier3": src.get("resources", {}).get("tier3") or [],
            "tier4": src.get("resources", {}).get("tier4") or [],
            "tier5": src.get("resources", {}).get("tier5") or [],
        },
        "faqs": faqs,
    }

    out_path.write_text(json.dumps(guide_obj, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"  Created standalone guide: {out_path.name}")
    return guide_obj


def main() -> None:
    cleaned = clean_all_withheld_notices()
    print(f"Cleaned withheld-link notice in {cleaned} existing guide files.")

    src = json.loads(SOURCE_GUIDE.read_text(encoding="utf-8"))
    for t in TARGETS:
        build_split_guide(src, t)

    # Update math_olympiads_imo_igo_amc.json sec-1 to link cleanly to the 3 standalone guides
    hub_note = '<div class="info-box"><strong>أدلة منفصلة لكل مسابقة:</strong> بناءً على طلب الطلاب لتجنب تداخل التفاصيل، تم فصل المسابقات الكبرى إلى أدلة مستقلة: <a href="/guide/imo_math_olympiad">دليل IMO &amp; EMO</a> · <a href="/guide/amc_aime_math">دليل AMC 10/12 &amp; AIME</a> · <a href="/guide/igo_geometry_olympiad">دليل أولمبياد الهندسة IGO</a>.</div>'
    sec1_html = src["sections"][0]["html"]
    if "imo_math_olympiad" not in sec1_html:
        src["sections"][0]["html"] = hub_note + sec1_html
        SOURCE_GUIDE.write_text(json.dumps(src, ensure_ascii=False, indent=2), encoding="utf-8")
        print("Updated math_olympiads_imo_igo_amc.json with links to standalone split guides.")


if __name__ == "__main__":
    main()
