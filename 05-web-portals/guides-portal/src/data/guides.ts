import communityGuidesRaw from './generated/community-guides.json';

export interface GuideWorkbook {
  id: string;
  serial: string;
  category: string;
  level: string;
  title: string;
  titleAr?: string;
  summary: string;
  summaryAr?: string;
  steps: string[];
  stepsAr?: string[];
  pitfallsEn?: string[];
  pitfallsAr?: string[];
  unknownUnknownsEn?: string[];
  unknownUnknownsAr?: string[];
  verifiedLinks?: string[];
  sourceTag?: 'STEM Syllabus' | 'Community Intelligence';
}

export const ROADMAPS: GuideWorkbook[] = [
  {
    id: 'isef-blueprint',
    serial: 'GD-01',
    category: 'Research & ISEF',
    level: '12 Weeks',
    title: 'Regeneron ISEF Complete Research Blueprint',
    titleAr: 'الدليل الكامل للبحث العلمي ومسابقة Regeneron ISEF',
    summary:
      'From literature gap identification and experimental design to SRC forms, statistical validation, and Grand Award judging defense.',
    summaryAr:
      'من اختيار الفجوة البحثية وتصميم التجربة العلمية إلى استمارات المراجعة SRC والتحليل الإحصائي ومناقشة لجنة التحكيم.',
    steps: [
      'Screen 15–20 peer-reviewed papers on Google Scholar & PubMed to lock a testable hypothesis.',
      'Draft Research Plan & complete ISEF Checklist (1, 1A, 1B) before starting lab work.',
      'Run baseline & experimental trials with controlled variables and log raw datasets.',
      'Perform t-test / ANOVA statistical significance analysis and build high-contrast plots.',
      'Design trifold poster typography & rehearse 2-minute elevator + Q&A defense.',
    ],
    stepsAr: [
      'اقرأ 15–20 ورقة بحثية محكّمة على Google Scholar أو PubMed لتحديد فرضية قابلة للاختبار.',
      'اكتب خطة البحث وأكمل استمارات ISEF (1 و 1A و 1B) قبل بدء أي تجارب معملية.',
      'نفّذ التجارب الضابطة والتجريبية وسجّل جميع القياسات الخام بدقة.',
      'أجرِ التحليل الإحصائي (t-test / ANOVA) وأنشئ رسوماً بيانية واضحة الدلالة.',
      'صمّم لوحة العرض وتدرّب على شرح مشروعك في دقيقتين والرد على أسئلة المحكّمين.',
    ],
    sourceTag: 'STEM Syllabus',
  },
  {
    id: 'ioi-informatics',
    serial: 'GD-02',
    category: 'Olympiads',
    level: '6 Months',
    title: 'Competitive Programming & Egyptian Olympiad in Informatics (EOI)',
    titleAr: 'البرمجة التنافسية والأولمبياد المصري للمعلوماتية EOI',
    summary:
      'Progressive curriculum covering C++ STL, asymptotics, graph traversal, dynamic programming, and USACO Gold/Platinum tactics.',
    summaryAr:
      'منهج متدرج يشمل C++ STL، التعقيد الحسابي، خوارزميات الرسوم البيانية، البرمجة الديناميكية وتدريبات USACO.',
    steps: [
      'Master C++ fast I/O, STL vectors/maps/sets, and sorting/binary search patterns.',
      'Solve 120 Codeforces problems rated 900–1400 covering greedy & two pointers.',
      'Implement BFS, DFS, Dijkstra, DSU, and Minimum Spanning Trees from scratch.',
      'Learn knapsack, LIS, bitmask DP, and tree DP state transitions.',
      'Simulate full 5-hour 3-problem Olympiad contests weekly.',
    ],
    stepsAr: [
      'أتقن أساسيات C++ السريعة ومكتبة STL والبحث الثنائي Binary Search.',
      'حل 120 مسألة على Codeforces بتقييم 900–1400 حول الخوارزميات الجشعة والمؤشرين.',
      'اكتب خوارزميات BFS و DFS و Dijkstra و DSU من الصفر.',
      'تدرّب على مسائل البرمجة الديناميكية DP بأنواعها الأساسية والـ Bitmask.',
      'حاكِ مسابقة أولمبياد كاملة مدتها 5 ساعات لحل 3 مسائل أسبوعياً.',
    ],
    sourceTag: 'STEM Syllabus',
  },
  {
    id: 'us-eu-admissions',
    serial: 'GD-03',
    category: 'Global Admissions',
    level: '8 Months',
    title: 'International Scholarships & Financial Aid Dossier',
    titleAr: 'ملف المنح الدولية والمساعدات المالية للجامعات العالمية',
    summary:
      'How Egyptian high school students build competitive Common App honors, teacher recommendations, CSS Profile aid forms, and personal statements.',
    summaryAr:
      'كيف يبني الطالب المصري ملف Common App تنافسي وخطابات التوصية ونموذج الدعم المالي CSS Profile والمقال الشخصي.',
    steps: [
      'Shortlist 12–15 universities offering full-tuition or need-blind financial aid for international applicants.',
      'Compile Transcript translations, official school profile, and SAT/IELTS testing calendar.',
      'Structure a coherent Personal Essay centered on intellectual vitality and community impact.',
      'Prepare recommender brag sheets highlighting specific classroom & project initiatives.',
      'Audit CSS Profile & ISFAA family income documentation 3 weeks before deadlines.',
    ],
    stepsAr: [
      'اختر قائمة من 12–15 جامعة تقدم تمويلاً كاملاً أو قبولاً غير معتمد على القدرة المادية (Need-Blind).',
      'جهّز ترجمة بيان الدرجات الرسمي والملف التعريفي للمدرسة وجدول اختبارات SAT/IELTS.',
      'اكتب مقالاً شخصياً مترابطاً يبرز شغفك العلمي وأثرك المجتمعي الحقيقي.',
      'زوّد الأساتذة بملف إنجازات مختصر (Brag Sheet) لتوثيق مشاريعك في خطابات التوصية.',
      'راجع أوراق الدخل العائلي في CSS Profile أو ISFAA قبل الموعد النهائي بـ 3 أسابيع.',
    ],
    sourceTag: 'STEM Syllabus',
  },
  {
    id: 'capstone-engineering',
    serial: 'GD-04',
    category: 'Engineering',
    level: '10 Weeks',
    title: 'STEM Capstone & Hardware Prototype Methodology',
    titleAr: 'منهجية مشاريع الكابستون الهندسية والنماذج الأولية',
    summary:
      'Systematic engineering process: design requirements, sensor calibration, PCB/microcontroller wiring, EDP logbook documentation, and prototype testing.',
    summaryAr:
      'خطوات التصميم الهندسي المنهجي: متطلبات التصميم، معايرة الحساسات، الدوائر الإلكترونية، سجل التصميم واختبار الكفاءة.',
    steps: [
      'Define quantifiable design criteria (efficiency, cost ceiling, tolerance, safety).',
      'Select microcontroller & sensors (ESP32/Arduino), verify pin voltage levels and power budget.',
      'Build modular breadboard prototype and benchmark baseline accuracy.',
      'Conduct failure-mode testing across edge temperatures and loads; iterate v2 enclosure.',
      'Write formal IEEE-style technical report & live test demonstration.',
    ],
    stepsAr: [
      'حدّد معايير تصميم قابلة للقياس (الكفاءة، سقف التكلفة، هامش الخطأ، الأمان).',
      'اختر المتحكم والحساسات (ESP32/Arduino) وتأكد من توافق الجهد وميزانية الطاقة.',
      'ابنِ نموذجاً أولياً معيارياً وقِس الدقة المبدئية.',
      'اختبر الأعطال المحتملة تحت ظروف حرارة وحمل مختلفة وطوّر النسخة الثانية.',
      'حرّر تقريراً فنياً بأسلوب IEEE وجهّز عرضاً عملياً للاختبار المباشر.',
    ],
    sourceTag: 'STEM Syllabus',
  },
  {
    id: 'ipo-math-physics',
    serial: 'GD-05',
    category: 'Olympiads',
    level: '5 Months',
    title: 'Egyptian Physics & Mathematics Olympiad Foundation',
    titleAr: 'أساسيات أولمبياد الفيزياء والرياضيات المصري',
    summary:
      'Calculus-based mechanics, electromagnetism, Olympiad inequalities, combinatorics, and national camp problem sets.',
    summaryAr:
      'الميكانيكا المعتمدة على التفاضل، الكهرومغناطيسية، المتباينات الأولمبية، التوافيق ومسائل المعسكرات التأهيلية.',
    steps: [
      'Master Halliday Resnick core mechanics, rotational dynamics, and differential kinematics.',
      'Work through Irodov & Krotov selected problems with full symbolic derivations.',
      'Cover combinatorics (Pigeonhole, invariants, generating functions) and number theory.',
      'Practice timed proof-writing with rigorous justification for every lemma.',
    ],
    stepsAr: [
      'أتقن الميكانيكا الكلاسيكية والدورانية في مرجع Halliday Resnick.',
      'حل مسائل مختارة من Irodov و Krotov بالاشتقاقات الرمزية الكاملة.',
      'ادرس موضوعات التوافيق ونظرية الأعداد والمتباينات الأولمبية.',
      'تدرّب على كتابة البراهين الرياضية الكاملة في وقت محدد.',
    ],
    sourceTag: 'STEM Syllabus',
  },
  {
    id: 'arabic-paper-writing',
    serial: 'GD-06',
    category: 'Research & ISEF',
    level: '4 Weeks',
    title: 'Scientific Writing & LaTeX Preprint Preparation',
    titleAr: 'الكتابة العلمية وإعداد الأوراق البحثية عبر LaTeX',
    summary:
      'Turn lab notebooks into publication-grade IMRAD manuscripts using Overleaf, BibTeX citation hygiene, and ethical figure design.',
    summaryAr:
      'حوّل ملاحظاتك المختبرية إلى ورقة بحثية احترافية بتنسيق IMRAD باستخدام Overleaf وإدارة المراجع عبر BibTeX.',
    steps: [
      'Structure manuscript into Abstract, Introduction, Methodology, Results, and Discussion.',
      'Organize Zotero / BibTeX references consistently in IEEE or APA format.',
      'Export vector SVG/PDF figures with accessible color contrast and clear axis units.',
      'Run peer review checklist for reproducibility and limitation disclosure.',
    ],
    stepsAr: [
      'نظّم الورقة وفق هيكل الملخص، المقدمة، المنهجية، النتائج، والمناقشة.',
      'نسّق المراجع العلمية في Zotero / BibTeX وفق معيار IEEE أو APA.',
      'صدّر الرسوم البيانية بصيغ متجهية SVG/PDF عالية الوضوح والوحدات.',
      'راجع قائمة التحقق لضمان قابلية التكرار والإفصاح عن حدود الدراسة.',
    ],
    sourceTag: 'STEM Syllabus',
  },
];

interface RawCommunityGuide {
  slug?: string;
  serial?: string;
  category?: string;
  title_en?: string;
  title_ar?: string;
  summary_en?: string;
  summary_ar?: string;
  estimated_duration?: string;
  steps_en?: string[];
  steps_ar?: string[];
  common_pitfalls_en?: string[];
  common_pitfalls_ar?: string[];
  unknown_unknowns_en?: string[];
  unknown_unknowns_ar?: string[];
  top_verified_resources?: string[];
}

const rawCommunity = Array.isArray(communityGuidesRaw)
  ? (communityGuidesRaw as RawCommunityGuide[])
  : [];

export const COMMUNITY_GUIDES: GuideWorkbook[] = rawCommunity
  .filter((g) => g && g.slug && g.title_en)
  .map((g, i) => ({
    id: String(g.slug),
    serial: g.serial || `GD-${String(ROADMAPS.length + i + 1).padStart(2, '0')}`,
    category: g.category || 'Community Playbook',
    level: g.estimated_duration || 'Self-Paced',
    title: g.title_en || '',
    titleAr: g.title_ar || '',
    summary: g.summary_en || '',
    summaryAr: g.summary_ar || '',
    steps: Array.isArray(g.steps_en) ? g.steps_en : [],
    stepsAr: Array.isArray(g.steps_ar) ? g.steps_ar : [],
    pitfallsEn: Array.isArray(g.common_pitfalls_en) ? g.common_pitfalls_en : [],
    pitfallsAr: Array.isArray(g.common_pitfalls_ar) ? g.common_pitfalls_ar : [],
    unknownUnknownsEn: Array.isArray(g.unknown_unknowns_en) ? g.unknown_unknowns_en : [],
    unknownUnknownsAr: Array.isArray(g.unknown_unknowns_ar) ? g.unknown_unknowns_ar : [],
    verifiedLinks: Array.isArray(g.top_verified_resources) ? g.top_verified_resources : [],
    sourceTag: 'Community Intelligence',
  }));

export const ALL_GUIDES: GuideWorkbook[] = [...ROADMAPS, ...COMMUNITY_GUIDES];
export const ALL_CATEGORIES: string[] = Array.from(new Set(ALL_GUIDES.map((g) => g.category)));
