export const STAGES = [
  { ar: 'الكل', en: 'All' },
  { ar: 'ثانوية عامة', en: 'Thanaweya Amma' },
  { ar: 'STEM', en: 'STEM' },
  { ar: 'دبلومة أمريكية/IG', en: 'American / IG' },
  { ar: 'جامعة', en: 'University' },
  { ar: 'منح ودراسات عليا', en: 'Scholarships & Grad' },
  { ar: 'شغل وفريلانس', en: 'Careers & Freelance' },
] as const;

export interface PillarMeta {
  id: string;
  slug: string;
  title: string;
  titleEn: string;
  count: number;
  countText: string;
  countTextEn: string;
  stages: string[];
  stagesEn: string[];
  keywords: string;
}

export const PILLARS: PillarMeta[] = [
  {
    id: 'p1',
    slug: '01_standardized_tests',
    title: 'الاختبارات القياسية والقبول',
    titleEn: 'Standardized Tests & Admissions',
    count: 19,
    countText: '19 دليل',
    countTextEn: '19 guides',
    stages: ['ثانوية عامة', 'STEM', 'دبلومة أمريكية/IG', 'جامعة', 'منح ودراسات عليا'],
    stagesEn: ['Thanaweya Amma', 'STEM', 'American / IG', 'University', 'Scholarships & Grad'],
    keywords: 'ielts toefl sat act est duolingo gre gmat imat goethe اختبارات قبول لغة',
  },
  {
    id: 'p2',
    slug: '02_research_isef_and_olympiads',
    title: 'البحث العلمي وآيسف والأولمبياد',
    titleEn: 'Research, ISEF & Olympiads',
    count: 11,
    countText: '11 دليل',
    countTextEn: '11 guides',
    stages: ['ثانوية عامة', 'STEM', 'دبلومة أمريكية/IG'],
    stagesEn: ['Thanaweya Amma', 'STEM', 'American / IG'],
    keywords: 'isef imo ipho icho اولمبياد بحث علمي آيسف برمجة تنافسية روبوتكس',
  },
  {
    id: 'p3',
    slug: '03_competitions_programs_and_fellowships',
    title: 'المسابقات والبرامج الصيفية والزمالات',
    titleEn: 'Competitions, Summer Programs & Fellowships',
    count: 19,
    countText: '19 دليل',
    countTextEn: '19 guides',
    stages: ['ثانوية عامة', 'STEM', 'دبلومة أمريكية/IG', 'جامعة'],
    stagesEn: ['Thanaweya Amma', 'STEM', 'American / IG', 'University'],
    keywords: 'nasa space apps yygs techgirls lumiere pioneer مسابقات برامج صيفية زمالات',
  },
  {
    id: 'p4',
    slug: '04_volunteering_and_student_leadership',
    title: 'التطوع والقيادة الطلابية',
    titleEn: 'Volunteering & Student Leadership',
    count: 12,
    countText: '12 دليل',
    countTextEn: '12 guides',
    stages: ['ثانوية عامة', 'STEM', 'جامعة'],
    stagesEn: ['Thanaweya Amma', 'STEM', 'University'],
    keywords: 'تطوع الهلال الأحمر رسالة معرض الكتاب mun ieee enactus yly aiesec tedx',
  },
  {
    id: 'p5',
    slug: '05_scholarships_and_financial_aid',
    title: 'المنح الدراسية والتمويل',
    titleEn: 'Scholarships & Financial Aid',
    count: 21,
    countText: '21 دليل',
    countTextEn: '21 guides',
    stages: ['ثانوية عامة', 'STEM', 'دبلومة أمريكية/IG', 'جامعة', 'منح ودراسات عليا'],
    stagesEn: ['Thanaweya Amma', 'STEM', 'American / IG', 'University', 'Scholarships & Grad'],
    keywords: 'منح chevening daad fulbright mext hungaricum turkiye erasmus uwc ala ساويرس',
  },
  {
    id: 'p6',
    slug: '06_study_destinations_tracks_and_universities',
    title: 'الدراسة بالخارج والمسارات والجامعات',
    titleEn: 'Study Destinations, Tracks & Universities',
    count: 16,
    countText: '16 دليل',
    countTextEn: '16 guides',
    stages: ['ثانوية عامة', 'STEM', 'دبلومة أمريكية/IG', 'جامعة', 'منح ودراسات عليا'],
    stagesEn: ['Thanaweya Amma', 'STEM', 'American / IG', 'University', 'Scholarships & Grad'],
    keywords: 'المانيا امريكا بريطانيا ايطاليا تركيا جامعات تنسيق ثانوية عامة ازهر stem',
  },
  {
    id: 'p7',
    slug: '07_tech_careers_internships_and_skills',
    title: 'التكنولوجيا والتدريبات وسوق العمل',
    titleEn: 'Tech, Internships & Careers',
    count: 29,
    countText: '29 دليل',
    countTextEn: '29 guides',
    stages: ['جامعة', 'شغل وفريلانس'],
    stagesEn: ['University', 'Careers & Freelance'],
    keywords: 'cv linkedin برمجة فريلانس تدريبات بنوك iti depi flutter web ai تسويق جرافيك',
  },
  {
    id: 'p8',
    slug: '08_applications_visas_paperwork_and_student_life',
    title: 'التقديم والفيزا والورق وحياة الطالب',
    titleEn: 'Applications, Visas, Paperwork & Student Life',
    count: 12,
    countText: '12 دليل',
    countTextEn: '12 guides',
    stages: ['ثانوية عامة', 'جامعة', 'منح ودراسات عليا', 'شغل وفريلانس'],
    stagesEn: ['Thanaweya Amma', 'University', 'Scholarships & Grad', 'Careers & Freelance'],
    keywords: 'فيزا سفارات تصديقات ترجمة تجنيد خطاب دافع توصية gap year تنظيم وقت',
  },
];
