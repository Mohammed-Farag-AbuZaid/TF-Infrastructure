"""Enrich the 3 split math guides and split 8 flagship multi-topic bundles into 19 standalone single-topic guides."""
from __future__ import annotations

import base64
import json
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List

PORTAL_ROOT = Path(__file__).resolve().parent.parent
GUIDES_DIR = PORTAL_ROOT / "src" / "content" / "guides"

PILLAR_TITLES = {
    "p2": ("02_research_isef_and_olympiads", "البحث العلمي وآيسف والأولمبياد"),
    "p3": ("03_competitions_programs_and_fellowships", "المسابقات والبرامج الصيفية والزمالات"),
    "p5": ("05_scholarships_and_financial_aid", "المنح الدراسية والتمويل"),
}

SPLIT_SPECS: List[Dict[str, Any]] = [
    # Enrich 3 math guides (overwrite if under 3500 prose chars)
    {
        "parent": "math_olympiads_imo_igo_amc",
        "pillarId": "p2",
        "slug": "imo_math_olympiad",
        "title": "الدليل الشامل: أولمبياد الرياضيات الدولي والمصري (IMO & EMO)",
        "titleEn": "International & Egyptian Mathematical Olympiad (IMO & EMO)",
        "focus": "IMO and Egyptian Mathematical Olympiad (EMO): 4 proof branches (Combinatorics, Geometry, Number Theory, Algebra/Inequalities), 2 days x 3 problems (4.5h/day, 7 pts/problem, 42 total), how Egyptian students qualify through Ministry of Education / Egyptian Mathematical Society, AoPS, Evan Chen EGMO, Arthur Engel Problem-Solving Strategies, and IMO Shortlist.",
        "official_links": [
            {"title": "IMO Official Portal", "url": "https://www.imo-official.org", "desc": "الأرشيف الرسمي لمسائل وحلول أولمبياد الرياضيات الدولي منذ 1959.", "badge": "رسمي"},
            {"title": "AoPS Community & Wiki", "url": "https://artofproblemsolving.com", "desc": "أكبر مجتمع وموسوعة مسائل أولمبياد رياضيات في العالم.", "badge": "منصة"},
        ],
        "enrich_if_short": True,
    },
    {
        "parent": "math_olympiads_imo_igo_amc",
        "pillarId": "p2",
        "slug": "amc_aime_math",
        "title": "الدليل الشامل: مسابقات الرياضيات الأمريكية (AMC 10/12 & AIME)",
        "titleEn": "American Mathematics Competitions (AMC 10/12 & AIME)",
        "focus": "AMC 10, AMC 12, and AIME from Egypt: 25 MCQs in 75 minutes (150 max score, 6 pts correct, 1.5 pts blank, 0 wrong), qualifying cutoff for AIME (15 integer-answer 000-999 questions in 3 hours), impact on MIT/Caltech/US Ivy applications, and registering from Egypt via Edumeter Egypt or authorized schools/universities.",
        "official_links": [
            {"title": "MAA AMC Official Portal", "url": "https://maa.org/math-competitions", "desc": "الموقع الرسمي لمسابقات AMC 10/12 و AIME وقواعد التأهيل.", "badge": "رسمي"},
            {"title": "Edumeter Egypt", "url": "https://edumeteregypt.com", "desc": "منصة تسجيل واختبارات المسابقات الدولية المعتمدة في مصر.", "badge": "منصة"},
        ],
        "enrich_if_short": True,
    },
    {
        "parent": "math_olympiads_imo_igo_amc",
        "pillarId": "p2",
        "slug": "igo_geometry_olympiad",
        "title": "الدليل الشامل: أولمبياد الهندسة الإيراني الدولي (IGO)",
        "titleEn": "Iranian Geometry Olympiad (IGO)",
        "focus": "Iranian Geometry Olympiad (IGO): annual pure Euclidean geometry proof competition with Elementary (grades 7-8), Intermediate (9-10), and Advanced (11-12) levels, 5 proof problems in 4.5 hours, participating from Egypt via local coordinators/STEM hubs, mastering Evan Chen EGMO, Power of a Point, Ceva/Menelaus, radical axes, and harmonic bundles.",
        "official_links": [
            {"title": "IGO Official Portal", "url": "https://igo-official.ir", "desc": "الموقع الرسمي لأولمبياد الهندسة الإيراني الدولي وأرشيف السنوات السابقة.", "badge": "رسمي"},
            {"title": "Evan Chen EGMO", "url": "https://web.evanchen.cc/geombook.html", "desc": "أهم مرجع ومذكرات لهندسة الأولمبياد من Evan Chen.", "badge": "مرجع"},
        ],
        "enrich_if_short": True,
    },
    # 1. physics_astronomy_olympiads -> 2
    {
        "parent": "physics_astronomy_olympiads",
        "pillarId": "p2",
        "slug": "ipho_physics_olympiad",
        "title": "الدليل الشامل: أولمبياد الفيزياء الدولي والمصري (IPhO & EPhO)",
        "titleEn": "International & Egyptian Physics Olympiad (IPhO & EPhO)",
        "focus": "IPhO & Egyptian Physics Olympiad (EPhO / Physics Cup / IPhR): mechanics, electromagnetism, thermodynamics, optics, modern physics, experimental error analysis, calculus-based prep using Halliday-Resnick, Irodov, Krotov, Kalda handouts, and Egyptian qualification route.",
        "official_links": [
            {"title": "IPhO Official Portal", "url": "https://www.ipho-new.org", "desc": "البوابة الرسمية لأولمبياد الفيزياء الدولي والأرشيف والمناهج.", "badge": "رسمي"},
            {"title": "Jaan Kalda Physics Handouts", "url": "https://www.ioc.ee/~kalda/ipho/", "desc": "أفضل مذكرات تدريبية مجانية لمسائل IPhO في العالم.", "badge": "مرجع"},
        ],
    },
    {
        "parent": "physics_astronomy_olympiads",
        "pillarId": "p2",
        "slug": "iaac_astronomy_competition",
        "title": "الدليل الشامل: مسابقة الفلك والفيزياء الفلكية الدولية (IAAC & IOAA)",
        "titleEn": "International Astronomy & Astrophysics Competition (IAAC & IOAA)",
        "focus": "IAAC (online annual astrophysics contest for high school & university students: Qualification, Pre-Final, Final rounds) and IOAA (International Olympiad on Astronomy and Astrophysics): orbital mechanics, H-R diagrams, cosmology, observational astronomy, scientific paper reading, and registration from Egypt.",
        "official_links": [
            {"title": "IAAC Official Website", "url": "https://iaac.space", "desc": "الموقع الرسمي لمسابقة الفلك والفيزياء الفلكية الدولية IAAC.", "badge": "رسمي"},
            {"title": "IOAA Official Portal", "url": "https://www.ioaastrophysics.org", "desc": "الموقع الرسمي للأولمبياد الدولي للفلك والفيزياء الفلكية.", "badge": "رسمي"},
        ],
    },
    # 2. competitive_programming_eoi_ecpc -> 2
    {
        "parent": "competitive_programming_eoi_ecpc",
        "pillarId": "p2",
        "slug": "eoi_ioi_informatics",
        "title": "الدليل الشامل: أولمبياد المعلوماتية المصري والدولي لطلاب المدارس (EOI & IOI)",
        "titleEn": "Egyptian & International Olympiad in Informatics (EOI & IOI)",
        "focus": "EOI (Egyptian Olympiad in Informatics) & IOI for school students (prep & high school): C++ fundamentals, STL, recursion, DP, graphs, greedy, Codeforces rating roadmap, USACO Guide, Egyptian training camps at AAST / Ministry of Communications, and qualifying for IOI.",
        "official_links": [
            {"title": "IOI Official Portal", "url": "https://ioinformatics.org", "desc": "الموقع الرسمي للأولمبياد الدولي للمعلوماتية IOI.", "badge": "رسمي"},
            {"title": "USACO Guide", "url": "https://usaco.guide", "desc": "أفضل خريطة مذاكرة منظمة لمسائل الأولمبياد والبرمجة التنافسية.", "badge": "منصة"},
        ],
    },
    {
        "parent": "competitive_programming_eoi_ecpc",
        "pillarId": "p2",
        "slug": "ecpc_icpc_programming",
        "title": "الدليل الشامل: مسابقة البرمجة الجامعية المصرية والعالمية (ECPC & ICPC)",
        "titleEn": "Egyptian & International Collegiate Programming Contest (ECPC & ICPC)",
        "focus": "ECPC (Egyptian Collegiate Programming Contest), ACPC, and ICPC for university students (3-person team, 1 computer, 5 hours, 10-13 problems): university communities (Assiut Sheet, Coach Academy, PST), team strategy, number theory, segment trees, graph algorithms, and qualifying from Alexandria to ICPC World Finals.",
        "official_links": [
            {"title": "ICPC Official Global Portal", "url": "https://icpc.global", "desc": "البوابة الرسمية لمسابقة ICPC العالمية وقواعد الفرق.", "badge": "رسمي"},
            {"title": "Codeforces", "url": "https://codeforces.com", "desc": "المنصة الأساسية للتدريب الأسبوعي وشيتات الجامعات المصرية.", "badge": "منصة"},
        ],
    },
    # 3. biology_neuroscience_brain_bee -> 2
    {
        "parent": "biology_neuroscience_brain_bee",
        "pillarId": "p2",
        "slug": "ibo_biology_olympiad",
        "title": "الدليل الشامل: أولمبياد الأحياء الدولي والمصري (IBO & EBO)",
        "titleEn": "International & Egyptian Biology Olympiad (IBO & EBO)",
        "focus": "IBO & Egyptian Biology Olympiad (EBO): Campbell Biology mastery, cell & molecular biology, genetics, plant/animal physiology, ecology, biosystematics, lab practicals, and qualifying path for Egyptian high school & STEM students.",
        "official_links": [
            {"title": "IBO Official Portal", "url": "https://www.ibo-info.org", "desc": "الموقع الرسمي لأولمبياد الأحياء الدولي والأرشيف.", "badge": "رسمي"},
            {"title": "Biolympiads Prep", "url": "https://biolympiads.com", "desc": "مقالات وشروحات مجانية ومذكرات لأولمبياد الأحياء.", "badge": "مرجع"},
        ],
    },
    {
        "parent": "biology_neuroscience_brain_bee",
        "pillarId": "p2",
        "slug": "international_brain_bee",
        "title": "الدليل الشامل: مسابقة الأعصاب الدولية والمصرية (International Brain Bee)",
        "titleEn": "International Brain Bee (IBB Egypt & Global)",
        "focus": "International Brain Bee (Egypt Chapter & Global Finals) for high school students (ages 13-19): Brain Facts book, neuroanatomy, neurophysiology, clinical case diagnosis, memory/synaptic plasticity, and Egyptian national qualifier stages.",
        "official_links": [
            {"title": "International Brain Bee", "url": "https://www.thebrainbee.org", "desc": "البوابة الرسمية لمسابقة International Brain Bee العالمية.", "badge": "رسمي"},
            {"title": "Brain Facts Book (SfN)", "url": "https://www.brainfacts.org/the-brain-facts-book", "desc": "الكتاب الرسمي المجاني الأساسي لامتحانات Brain Bee.", "badge": "مرجع"},
        ],
    },
    # 4. robotics_rov_first_vex -> 2
    {
        "parent": "robotics_rov_first_vex",
        "pillarId": "p2",
        "slug": "rov_mate_underwater_robotics",
        "title": "الدليل الشامل: مسابقة الغواصات الآلية (MATE ROV Egypt & Global)",
        "titleEn": "MATE ROV Underwater Robotics Competition (Egypt & Global)",
        "focus": "MATE ROV Egypt Regional (AAST Alexandria) & Global Finals: building underwater remotely operated vehicles (Scout, Navigator, Ranger, Explorer classes), mechanical waterproofing, thrusters, Arduino/Raspberry Pi control, technical documentation, engineering presentation, and team fundraising/sponsorship in Egypt.",
        "official_links": [
            {"title": "MATE ROV Official Competition", "url": "https://materovcompetition.org", "desc": "الموقع الرسمي لمسابقة MATE ROV العالمية وقواعد المهام السنوية.", "badge": "رسمي"},
        ],
    },
    {
        "parent": "robotics_rov_first_vex",
        "pillarId": "p2",
        "slug": "first_vex_fll_robotics",
        "title": "الدليل الشامل: مسابقات الروبوتكس الدولية في مصر (FIRST FLL / FTC / FRC & VEX)",
        "titleEn": "FIRST (FLL, FTC, FRC) & VEX Robotics Competitions in Egypt",
        "focus": "FIRST LEGO League (FLL), FIRST Tech Challenge (FTC), FIRST Robotics Competition (FRC), and VEX Robotics in Egypt: Robot Game + Innovation Project + Core Values, age brackets, local Egyptian organizers/qualifiers, CAD/SolidWorks & PID control prep, and scholarships for FIRST alumni.",
        "official_links": [
            {"title": "FIRST Inspires Official", "url": "https://www.firstinspires.org", "desc": "البوابة الرسمية لبرامج FIRST العالمية (FLL / FTC / FRC).", "badge": "رسمي"},
            {"title": "REC Foundation VEX", "url": "https://www.roboticseducation.org", "desc": "الموقع الرسمي لمسابقات VEX Robotics الدولية.", "badge": "رسمي"},
        ],
    },
    # 5. conrad_diamond_earth_technovation -> 4
    {
        "parent": "conrad_diamond_earth_technovation",
        "pillarId": "p3",
        "slug": "conrad_challenge",
        "title": "الدليل الشامل: تحدي كونراد العالمي للابتكار (Conrad Challenge)",
        "titleEn": "Conrad Challenge (Global STEM & Entrepreneurship)",
        "focus": "Conrad Challenge (ages 13-18, teams of 2-5): 4 stages (Activation, Lean Canvas, Innovation Stage, Power Pitch), categories (Aerospace, Cyber-Technology, Energy & Environment, Health & Nutrition), Investor Pitch Deck, NASA/Kennedy Space Center finals, and winning tips from Egyptian STEM teams.",
        "official_links": [
            {"title": "Conrad Challenge Official", "url": "https://www.conradchallenge.org", "desc": "الموقع الرسمي لتحدي كونراد للابتكار وريادة الأعمال.", "badge": "رسمي"},
        ],
    },
    {
        "parent": "conrad_diamond_earth_technovation",
        "pillarId": "p3",
        "slug": "diamond_challenge",
        "title": "الدليل الشامل: تحدي دياموند لريادة الأعمال (Diamond Challenge)",
        "titleEn": "Diamond Challenge (University of Delaware)",
        "focus": "Diamond Challenge by Horn Entrepreneurship (University of Delaware) for high schoolers (14-18): Business Innovation vs Social Innovation tracks, concept pitch video & written deck, Limitless World Summit finals, and how Egyptian students pitch scalable startups.",
        "official_links": [
            {"title": "Diamond Challenge Official", "url": "https://diamondchallenge.org", "desc": "الموقع الرسمي لتحدي دياموند لريادة الأعمال للناشئين.", "badge": "رسمي"},
        ],
    },
    {
        "parent": "conrad_diamond_earth_technovation",
        "pillarId": "p3",
        "slug": "technovation_girls",
        "title": "الدليل الشامل: مسابقة تكنولوجيشن للبنات (Technovation Girls)",
        "titleEn": "Technovation Girls (Global Tech & AI Competition)",
        "focus": "Technovation Girls (free global program for girls ages 8-18, teams 1-5): building a real mobile app or AI solution for a community SDG problem, business plan, pitch video, working with mentors in Egypt, and World Summit.",
        "official_links": [
            {"title": "Technovation Girls Official", "url": "https://technovationchallenge.org", "desc": "الموقع الرسمي لمسابقة Technovation Girls ومناهجها المجانية.", "badge": "رسمي"},
        ],
    },
    {
        "parent": "conrad_diamond_earth_technovation",
        "pillarId": "p3",
        "slug": "earth_prize_sustainability",
        "title": "الدليل الشامل: جائزة الأرض الدولية للاستدامة (The Earth Prize)",
        "titleEn": "The Earth Prize (Environmental Sustainability Competition)",
        "focus": "The Earth Prize for teen students (ages 13-19, teams 1-5): environmental sustainability solutions, mentorship phase, regional & global cash prizes (to fund the project & school), submission structure, and Egyptian climate/water innovation examples.",
        "official_links": [
            {"title": "The Earth Prize Official", "url": "https://www.theearthprize.org", "desc": "الموقع الرسمي لجائزة Earth Prize العالمية للاستدامة.", "badge": "رسمي"},
        ],
    },
    # 6. elite_stem_camps_rsi_ssp_promys -> 3
    {
        "parent": "elite_stem_camps_rsi_ssp_promys",
        "pillarId": "p3",
        "slug": "rsi_mit_research",
        "title": "الدليل الشامل: برنامج RSI للبحث العلمي في معهد MIT",
        "titleEn": "Research Science Institute (RSI at MIT)",
        "focus": "Research Science Institute (RSI) by CEE at MIT: 6-week fully funded summer research program for rising high school seniors, ultra-competitive international selection, essay prompts, STEM research portfolio, recommendation letters, and international application route for Egyptian students.",
        "official_links": [
            {"title": "CEE RSI Official Page", "url": "https://www.cee.org/programs/research-science-institute", "desc": "الصفحة الرسمية لبرنامج RSI في مركز CEE ومعهد MIT.", "badge": "رسمي"},
        ],
    },
    {
        "parent": "elite_stem_camps_rsi_ssp_promys",
        "pillarId": "p3",
        "slug": "ssp_summer_science_program",
        "title": "الدليل الشامل: برنامج العلوم الصيفي (SSP — Summer Science Program)",
        "titleEn": "Summer Science Program (SSP — Astrophysics, Biochemistry & Genomics)",
        "focus": "SSP (Summer Science Program) for rising seniors: 5-week residential team research tracks (Astrophysics, Biochemistry, Genomics, Synthetic Chemistry), generous need-based financial aid (up to 100% + travel for international students), essays, and international admissions timeline.",
        "official_links": [
            {"title": "SSP Official Website", "url": "https://summerscience.org", "desc": "الموقع الرسمي لبرنامج Summer Science Program والمنح المالية.", "badge": "رسمي"},
        ],
    },
    {
        "parent": "elite_stem_camps_rsi_ssp_promys",
        "pillarId": "p3",
        "slug": "promys_ross_math_camps",
        "title": "الدليل الشامل: معسكرات الرياضيات المرموقة (PROMYS & Ross Mathematics Program)",
        "titleEn": "PROMYS & Ross Mathematics Program (Number Theory Summer Camps)",
        "focus": "PROMYS (Boston University) & Ross Mathematics Program (Ohio State / Rose-Hulman) for high school math lovers: 6-week immersive number theory exploration, solving the famous challenging Admission Problem Set (7-8 proof problems), full need-based financial aid for international students, and tips from Egyptian math alumni.",
        "official_links": [
            {"title": "PROMYS Official Website", "url": "https://promys.org", "desc": "الموقع الرسمي لبرنامج PROMYS ومسائل القبول السنوية.", "badge": "رسمي"},
            {"title": "Ross Mathematics Program", "url": "https://rossprogram.org", "desc": "الموقع الرسمي لبرنامج Ross للرياضيات ومسائل التقديم.", "badge": "رسمي"},
        ],
    },
    # 7. us_exchange_programs_yes_afs_susi_ugrad -> 2
    {
        "parent": "us_exchange_programs_yes_afs_susi_ugrad",
        "pillarId": "p3",
        "slug": "kennedy_lugar_yes",
        "title": "الدليل الشامل: منحة التبادل الثقافي الأمريكي لطلاب الثانوي (Kennedy-Lugar YES)",
        "titleEn": "Kennedy-Lugar YES Exchange Program (Egypt High School)",
        "focus": "Kennedy-Lugar Youth Exchange and Study (YES) in Egypt via AMIDEAST: full-year fully funded US high school exchange with American host family for Egyptian high school students (ages 15-17), application stages, ELTiS English test, interviews, host family adaptability, and Egyptian academic equivalency upon return.",
        "official_links": [
            {"title": "YES Program Official", "url": "https://www.yesprograms.org", "desc": "الموقع الرسمي لبرنامج Kennedy-Lugar YES.", "badge": "رسمي"},
            {"title": "AMIDEAST Egypt YES", "url": "https://www.amideast.org/egypt", "desc": "مكتب AMIDEAST مصر المسؤول عن التقديم والاختبارات.", "badge": "رسمي"},
        ],
    },
    {
        "parent": "us_exchange_programs_yes_afs_susi_ugrad",
        "pillarId": "p3",
        "slug": "susi_global_ugrad",
        "title": "الدليل الشامل: برامج التبادل الجامعي الأمريكي (SUSI & Global UGRAD)",
        "titleEn": "SUSI & Global UGRAD (US Exchange for Egyptian Undergraduates)",
        "focus": "Study of the U.S. Institutes (SUSI) for Student Leaders & Global UGRAD (check current US Embassy Cairo cycle status): fully funded summer/semester academic & leadership exchanges for Egyptian university undergrads (1st-3rd year), community service portfolio, essays, and US Embassy interviews.",
        "official_links": [
            {"title": "US Embassy Cairo Exchanges", "url": "https://eg.usembassy.gov/education-culture/exchange-programs/", "desc": "صفحة برامج التبادل الرسمية في السفارة الأمريكية بالقاهرة.", "badge": "رسمي"},
        ],
    },
    # 8. egyptian_uni_scholarships_guc_zewail_nu_ejust -> 2
    {
        "parent": "egyptian_uni_scholarships_guc_zewail_nu_ejust",
        "pillarId": "p5",
        "slug": "zewail_city_scholarships",
        "title": "الدليل الشامل: منح مدينة زويل للعلوم والتكنولوجيا (Zewail City Scholarships)",
        "titleEn": "Zewail City of Science and Technology Scholarships",
        "focus": "Zewail City (UST) full & partial merit/need scholarships for Thanaweya Amma, STEM Schools, and Azhar top students: admissions exam (Math, Physics, Chemistry, Biology, English), interview, maintaining GPA to keep tuition waiver, housing, and Sawiris/corporate partner scholarships inside Zewail City.",
        "official_links": [
            {"title": "Zewail City Official Admissions", "url": "https://www.zewailcity.edu.eg", "desc": "الموقع الرسمي لمدينة زويل وشروط القبول والمنح.", "badge": "رسمي"},
        ],
    },
    {
        "parent": "egyptian_uni_scholarships_guc_zewail_nu_ejust",
        "pillarId": "p5",
        "slug": "guc_nu_ejust_scholarships",
        "title": "الدليل الشامل: منح الجامعة الألمانية والنيل واليابانية (GUC, Nile University & E-JUST)",
        "titleEn": "GUC, Nile University (NU) & E-JUST Scholarships in Egypt",
        "focus": "Full and partial scholarships at GUC (Governorate top-student & Sawiris/STEM grants), Nile University (NU merit/STEM & Sawiris/Banque Misr scholarships), and E-JUST (Egypt-Japan University of Science and Technology in Borg El Arab: TICAD/STEM/top-governorate scholarships): eligibility, admission exams, GPA retention rules, and deadlines.",
        "official_links": [
            {"title": "GUC Official Website", "url": "https://www.guc.edu.eg", "desc": "الموقع الرسمي للجامعة الألمانية بالقاهرة والمنح.", "badge": "رسمي"},
            {"title": "Nile University Scholarships", "url": "https://www.nu.edu.eg", "desc": "الموقع الرسمي لجامعة النيل ومنح المتفوقين.", "badge": "رسمي"},
            {"title": "E-JUST Official Portal", "url": "https://www.ejust.edu.eg", "desc": "الموقع الرسمي للجامعة المصرية اليابانية للعلوم والتكنولوجيا.", "badge": "رسمي"},
        ],
    },
]


def call_vps_litellm(prompt: str) -> str:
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
    temperature=0.35,
    timeout=110.0,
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
        timeout=130,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"SSH LiteLLM error: {proc.stderr[:400]}")
    return proc.stdout.strip()


def dedup_resources(res: Dict[str, Any]) -> Dict[str, Any]:
    seen = set()
    out = {}
    for tier in ("tier1", "tier2", "tier3", "tier4", "tier5"):
        kept = []
        for it in res.get(tier) or []:
            u = (it.get("url") or "").strip().rstrip("/").lower()
            if not u or u in seen:
                continue
            seen.add(u)
            kept.append(it)
        out[tier] = kept
    return out


def generate_guide(spec: Dict[str, Any]) -> None:
    slug = spec["slug"]
    out_path = GUIDES_DIR / f"{slug}.json"
    parent_path = GUIDES_DIR / f"{spec['parent']}.json"
    parent = json.loads(parent_path.read_text(encoding="utf-8"))

    if out_path.exists():
        existing = json.loads(out_path.read_text(encoding="utf-8"))
        prose_len = sum(len(s.get("html", "")) for s in existing.get("sections", [])[:5])
        if not spec.get("enrich_if_short") or prose_len >= 4200:
            print(f"  [SKIP] {slug}.json already flagship ({prose_len} html chars)")
            return
        print(f"  [ENRICH] {slug}.json ({prose_len} -> flagship)...")
    else:
        print(f"  [CREATE] {slug}.json from {spec['parent']}...")

    prompt = f"""أنت محرر تعليمي مصري خبير في مجتمع TF Unions. المطلوب كتابة دليل شامل عميق ومستقل 100% بصوت طالب مصري حقيقي (عامية مصرية واضحة ومباشرة وعملية بدون حشو أو لغة بروشورات) عن هذا الموضوع المحدد فقط:
- Slug: {slug}
- العنوان العربي: {spec['title']}
- العنوان الإنجليزي: {spec['titleEn']}
- النطاق الدقيق للموضوع: {spec['focus']}

أرجع كائن JSON صريح فقط (بدون أي كلام قبل أو بعد الـ JSON، وبدون ```):
{{
  "sec1_html": "<p>خلاصة غنية في 60 ثانية: ما هو البرنامج/المسابقة، لمين في مصر (ثانوي/جامعة)، نظامه/تقييمه، وهل بيفيد في المنح والسيرة الذاتية.</p><ul><li>نقطة 1</li><li>نقطة 2</li><li>نقطة 3</li></ul>",
  "sec2_html": "<p>مقدمة الخطة.</p><h3>مسار من الصفر (8-12 أسبوع)</h3><ul><li>أسبوع 1-3: ...</li><li>أسبوع 4-6: ...</li><li>أسبوع 7-8: ...</li></ul><h3>مسار التطوير السريع (4-6 أسابيع)</h3><ul><li>أسبوع 1-2: ...</li><li>أسبوع 3-4: ...</li></ul>",
  "sec3_html": "<h3>أهم التكات والتفاصيل العملية للمصريين</h3><p>شرح عملي عميق لكل مرحلة/فرع أو معيار تقييم.</p><ul><li>تكة 1</li><li>تكة 2</li><li>تكة 3</li></ul>",
  "sec4_html": "<p>إزاي المصريين بيقدموا خطوة بخطوة، المواعيد السنوية المعتادة، الشروط والأوراق، والرسوم أو التمويل (وضح مراجعة البوابة الرسمية للسعر/الموعد النهائي المحدث).</p>",
  "sec5_html": "<ul><li><strong>خطأ قاتل 1:</strong> ...</li><li><strong>خطأ قاتل 2:</strong> ...</li><li><strong>خطأ قاتل 3:</strong> ...</li><li><strong>نصيحة ذهبية من اللي سبقوك:</strong> ...</li></ul>",
  "faqs": [
    {{"q": "سؤال 1 عملي يخص المصريين", "aHtml": "<p>إجابة وافية عملية.</p>"}},
    {{"q": "سؤال 2", "aHtml": "<p>إجابة وافية عملية.</p>"}},
    {{"q": "سؤال 3", "aHtml": "<p>إجابة وافية عملية.</p>"}},
    {{"q": "سؤال 4", "aHtml": "<p>إجابة وافية عملية.</p>"}},
    {{"q": "سؤال 5", "aHtml": "<p>إجابة وافية عملية.</p>"}},
    {{"q": "سؤال 6", "aHtml": "<p>إجابة وافية عملية.</p>"}}
  ],
  "nodes": {{
    "start_overview": ["فقرة 1 تلخص المسار والشروط", "فقرة 2 عن الفائدة الحقيقية والبدء الصح"],
    "fz_1": ["الخطوة الأولى للتأسيس من الصفر", "المصدر الأساسي للمبتدئ"],
    "fz_2": ["مرحلة التدريب المتوسط وبناء البورتفوليو/حل المسائل", "إزاي تتأكد إنك ماشي صح"],
    "fz_3": ["المراجعة النهائية وتجهيز الأوراق قبل الديدلاين"],
    "ft_1": ["تقييم مستواك الحالي وبداية المسار السريع", "ما تركزش على الأساسيات اللي عارفها"],
    "ft_2": ["التكات المتقدمة لحسم القبول أو الميدالية"],
    "sec_3_node": ["ملخص أهم نقطة عملية في التنفيذ أو الامتحان"],
    "deadly_mistakes": ["أخطر 3 غلطات بتضيع مجهود المصريين وكيف تتفاداها"]
  }}
}}

تعليمات صارمة:
1. داخل أي HTML استخدم single quotes مثل <a href='...'> فقط ولا تستخدم double quotes داخل HTML أبداً.
2. لا تخترع أسعاراً أو تواريخ وهمية غير متأكدة، ووضح ضرورة مراجعة الموقع الرسمي.
3. اكتب محتوى عميق حقيقي (كل قسم sec1..sec5 لا يقل عن 120 كلمة عربية غنية بالتفاصيل).
4. لا تذكر أي عبارة عن إخفاء روابط Drive أو Dropbox."""

    gen = None
    last_err = ""
    for attempt in range(3):
        try:
            raw = call_vps_litellm(prompt)
            s_i = raw.find("{")
            e_i = raw.rfind("}")
            if s_i == -1 or e_i <= s_i:
                raise RuntimeError(f"No JSON found: {raw[:200]}")
            gen = json.loads(raw[s_i : e_i + 1])
            break
        except Exception as exc:
            last_err = str(exc)
            print(f"    Retry {attempt+1} for {slug}: {last_err[:120]}")
            time.sleep(1.5)
    if gen is None:
        raise RuntimeError(f"Failed generating {slug}: {last_err}")

    pid = spec["pillarId"]
    pslug, ptitle = PILLAR_TITLES[pid]
    faqs = gen.get("faqs") or []
    np = gen.get("nodes") or {}
    p_res = parent.get("resources") or {}

    merged_res = dedup_resources(
        {
            "tier1": spec["official_links"] + (p_res.get("tier1") or [])[:2],
            "tier2": p_res.get("tier2") or [],
            "tier3": p_res.get("tier3") or [],
            "tier4": p_res.get("tier4") or [],
            "tier5": p_res.get("tier5") or [],
        }
    )

    guide_obj = {
        "slug": slug,
        "pillarId": pid,
        "pillarSlug": pslug,
        "pillarTitle": ptitle,
        "title": spec["title"],
        "titleEn": spec["titleEn"],
        "subtitle": f"{ptitle} · دليل طلابي مصري مستقل (تحديث 2026)",
        "updatedLabel": "تحديث 2026",
        "fromZeroLabel": "مسار من الصفر",
        "fastTrackLabel": "مسار التطوير السريع",
        "sections": [
            {"id": "sec-1", "title": "1. الخلاصة في 60 ثانية", "badge": "أساسي", "badgeKind": "required", "html": gen["sec1_html"]},
            {"id": "sec-2", "title": "2. خطة التحضير والتنفيذ", "badge": "أساسي", "badgeKind": "required", "html": gen["sec2_html"]},
            {"id": "sec-3", "title": "3. التكات العملية وتفاصيل التقييم", "badge": "أساسي", "badgeKind": "required", "html": gen["sec3_html"]},
            {"id": "sec-4", "title": "4. التقديم من مصر، المواعيد، والتمويل", "badge": "أساسي", "badgeKind": "required", "html": gen["sec4_html"]},
            {"id": "sec-5", "title": "5. أخطاء قاتلة ونصايح من تجارب حقيقية", "badge": "أساسي", "badgeKind": "required", "html": gen["sec5_html"]},
            {"id": "sec-6", "title": "6. أشهر أسئلة الطلاب (س و ج)", "badge": "اختياري", "badgeKind": "optional", "html": f"<p>جمعنا {len(faqs)} أسئلة عملية وإجاباتها من واقع تجارب الطلاب المصريين.</p>", "jumpTab": "faqs", "jumpLabel": f"فتح تبويب س و ج ({len(faqs)} أسئلة) ←"},
            {"id": "sec-7", "title": "7. خريطة المصادر والأدوات (5 مستويات)", "badge": "اختياري", "badgeKind": "optional", "html": "<p>كل المصادر الرسمية وروابط Google Drive و Dropbox المجمعة متاحة ومفحوصة مباشرة في تبويب المصادر.</p>", "jumpTab": "resources", "jumpLabel": "فتح تبويب المصادر (5 مستويات) ←"},
        ],
        "nodes": {
            "start_overview": {"id": "start_overview", "title": "1. الخلاصة ونظام المسار", "kind": "required", "path": "shared", "group": "البداية", "prose": np.get("start_overview") or ["ابدأ بفهم الشروط والهدف قبل التجهيز."], "links": spec["official_links"]},
            "fz_1": {"id": "fz_1", "title": "التأسيس المنهجي من الصفر", "kind": "required", "path": "from_zero", "group": "مسار من الصفر", "prose": np.get("fz_1") or ["ابدأ بأساسيات المسار خطوة بخطوة."], "links": []},
            "fz_2": {"id": "fz_2", "title": "التدريب العملي وبناء المستوى", "kind": "required", "path": "from_zero", "group": "مسار من الصفر", "prose": np.get("fz_2") or ["طبّق على أمثلة وامتحانات سابقة."], "links": []},
            "fz_3": {"id": "fz_3", "title": "المراجعة النهائية قبل التقديم", "kind": "required", "path": "from_zero", "group": "مسار من الصفر", "prose": np.get("fz_3") or ["راجع أوراقك ومتطلبات التسجيل قبل الموعد."], "links": []},
            "ft_1": {"id": "ft_1", "title": "تقييم المستوى وبداية المسار السريع", "kind": "required", "path": "fast_track", "group": "مسار التطوير السريع", "prose": np.get("ft_1") or ["اختبر مستواك فوراً وحدد نقاط القوة."], "links": []},
            "ft_2": {"id": "ft_2", "title": "تكات الحسم والتميز", "kind": "required", "path": "fast_track", "group": "مسار التطوير السريع", "prose": np.get("ft_2") or ["ركز على معايير التقييم الأعلى وزناً."], "links": []},
            "sec_3_node": {"id": "sec_3_node", "title": "3. التكات العملية", "kind": "required", "path": "shared", "group": "التنفيذ", "prose": np.get("sec_3_node") or ["التزم بالتدريب العملي والانضباط."], "links": []},
            "deadly_mistakes": {"id": "deadly_mistakes", "title": "5. أخطاء قاتلة", "kind": "required", "path": "shared", "group": "التحذيرات", "prose": np.get("deadly_mistakes") or ["تجنب التأخير والتشتت بين المصادر."], "links": []},
        },
        "resources": merged_res,
        "faqs": faqs,
    }

    out_path.write_text(json.dumps(guide_obj, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"    Saved {out_path.name} cleanly.")


def update_parent_hub_links() -> None:
    by_parent: Dict[str, List[Dict[str, Any]]] = {}
    for spec in SPLIT_SPECS:
        by_parent.setdefault(spec["parent"], []).append(spec)

    for pslug, children in by_parent.items():
        if pslug == "math_olympiads_imo_igo_amc":
            continue  # already has hub box
        ppath = GUIDES_DIR / f"{pslug}.json"
        pd = json.loads(ppath.read_text(encoding="utf-8"))
        sec1 = pd["sections"][0]["html"]
        links_html = " · ".join(f'<a href="/guide/{c["slug"]}">{c["titleEn"].split("(")[0].strip()}</a>' for c in children)
        hub_box = f'<div class="info-box"><strong>أدلة منفصلة لكل برنامج/مسابقة:</strong> لعمق أكبر وتجنب تداخل التفاصيل، تم فصل هذا المحور إلى أدلة مستقلة: {links_html}.</div>'
        if children[0]["slug"] not in sec1:
            pd["sections"][0]["html"] = hub_box + sec1
            ppath.write_text(json.dumps(pd, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"  Updated hub links in {pslug}.json")


def main() -> None:
    print(f"Processing {len(SPLIT_SPECS)} flagship standalone guides...")
    for spec in SPLIT_SPECS:
        generate_guide(spec)
        time.sleep(0.5)
    update_parent_hub_links()
    total = len(list(GUIDES_DIR.glob("*.json")))
    print(f"SPLIT_ALL_DONE total_guides_on_disk={total}")


if __name__ == "__main__":
    main()
