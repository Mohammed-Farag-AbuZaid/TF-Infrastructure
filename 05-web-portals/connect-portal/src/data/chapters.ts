export interface ChapterEntry {
  id: string;
  serial: string;
  type: 'School Chapter' | 'Project Guild' | 'Research Lab';
  gov: string;
  name: string;
  desc: string;
  focus: string;
}

export interface GovernorateMeta {
  name: string;
  nameAr: string;
  region: 'Greater Cairo' | 'Alexandria & Coast' | 'Nile Delta' | 'Canal & Sinai' | 'Upper Egypt' | 'Frontier';
  regionAr: string;
}

export const EGYPT_GOVERNORATES: GovernorateMeta[] = [
  { name: 'Cairo', nameAr: 'القاهرة', region: 'Greater Cairo', regionAr: 'القاهرة الكبرى' },
  { name: 'Giza', nameAr: 'الجيزة', region: 'Greater Cairo', regionAr: 'القاهرة الكبرى' },
  { name: 'Qalyubia', nameAr: 'القليوبية', region: 'Greater Cairo', regionAr: 'القاهرة الكبرى' },

  { name: 'Alexandria', nameAr: 'الإسكندرية', region: 'Alexandria & Coast', regionAr: 'الإسكندرية والساحل' },
  { name: 'Beheira', nameAr: 'البحيرة', region: 'Alexandria & Coast', regionAr: 'الإسكندرية والساحل' },
  { name: 'Matrouh', nameAr: 'مطروح', region: 'Alexandria & Coast', regionAr: 'الإسكندرية والساحل' },

  { name: 'Dakahlia', nameAr: 'الدقهلية', region: 'Nile Delta', regionAr: 'الدلتا' },
  { name: 'Sharqia', nameAr: 'الشرقية', region: 'Nile Delta', regionAr: 'الدلتا' },
  { name: 'Gharbia', nameAr: 'الغربية', region: 'Nile Delta', regionAr: 'الدلتا' },
  { name: 'Monufia', nameAr: 'المنوفية', region: 'Nile Delta', regionAr: 'الدلتا' },
  { name: 'Kafr El-Sheikh', nameAr: 'كفر الشيخ', region: 'Nile Delta', regionAr: 'الدلتا' },
  { name: 'Damietta', nameAr: 'دمياط', region: 'Nile Delta', regionAr: 'الدلتا' },

  { name: 'Ismailia', nameAr: 'الإسماعيلية', region: 'Canal & Sinai', regionAr: 'القناة وسيناء' },
  { name: 'Port Said', nameAr: 'بورسعيد', region: 'Canal & Sinai', regionAr: 'القناة وسيناء' },
  { name: 'Suez', nameAr: 'السويس', region: 'Canal & Sinai', regionAr: 'القناة وسيناء' },
  { name: 'North Sinai', nameAr: 'شمال سيناء', region: 'Canal & Sinai', regionAr: 'القناة وسيناء' },
  { name: 'South Sinai', nameAr: 'جنوب سيناء', region: 'Canal & Sinai', regionAr: 'القناة وسيناء' },

  { name: 'Fayoum', nameAr: 'الفيوم', region: 'Upper Egypt', regionAr: 'صعيد مصر' },
  { name: 'Beni Suef', nameAr: 'بني سويف', region: 'Upper Egypt', regionAr: 'صعيد مصر' },
  { name: 'Minya', nameAr: 'المنيا', region: 'Upper Egypt', regionAr: 'صعيد مصر' },
  { name: 'Assiut', nameAr: 'أسيوط', region: 'Upper Egypt', regionAr: 'صعيد مصر' },
  { name: 'Sohag', nameAr: 'سوهاج', region: 'Upper Egypt', regionAr: 'صعيد مصر' },
  { name: 'Qena', nameAr: 'قنا', region: 'Upper Egypt', regionAr: 'صعيد مصر' },
  { name: 'Luxor', nameAr: 'الأقصر', region: 'Upper Egypt', regionAr: 'صعيد مصر' },
  { name: 'Aswan', nameAr: 'أسوان', region: 'Upper Egypt', regionAr: 'صعيد مصر' },

  { name: 'Red Sea', nameAr: 'البحر الأحمر', region: 'Frontier', regionAr: 'المحافظات الحدودية' },
  { name: 'New Valley', nameAr: 'الوادي الجديد', region: 'Frontier', regionAr: 'المحافظات الحدودية' },
];

export const GOVERNORATES: string[] = [
  ...EGYPT_GOVERNORATES.map((g) => g.name),
  'Nationwide',
];

export const GOVERNORATE_REGIONS = [
  { id: 'All', label: 'All 27', labelAr: 'الـ ٢٧ محافظة' },
  { id: 'Greater Cairo', label: 'Greater Cairo', labelAr: 'القاهرة الكبرى' },
  { id: 'Alexandria & Coast', label: 'Alexandria & Coast', labelAr: 'الإسكندرية والساحل' },
  { id: 'Nile Delta', label: 'Nile Delta', labelAr: 'الدلتا' },
  { id: 'Canal & Sinai', label: 'Canal & Sinai', labelAr: 'القناة وسيناء' },
  { id: 'Upper Egypt', label: 'Upper Egypt', labelAr: 'صعيد مصر' },
  { id: 'Frontier', label: 'Frontier', labelAr: 'الحدودية' },
] as const;

export const BASELINE_CHAPTERS: ChapterEntry[] = [
  {
    id: 'c1',
    serial: 'CN-01',
    type: 'School Chapter',
    gov: 'Giza',
    name: 'STEM 6th of October Union Chapter',
    desc: 'Flagship student research & Olympiad study circle coordinating ISEF mentorship and weekly peer reviews.',
    focus: 'ISEF & Olympiad Mentorship',
  },
  {
    id: 'c2',
    serial: 'CN-02',
    type: 'School Chapter',
    gov: 'Cairo',
    name: 'STEM Maadi Research Collective',
    desc: 'Student-led scientific writing and international summer programs advising circle for young women in STEM.',
    focus: 'Scientific Writing & Summer Aid',
  },
  {
    id: 'c3',
    serial: 'CN-03',
    type: 'School Chapter',
    gov: 'Alexandria',
    name: 'Alexandria STEM Robotics & AI Club',
    desc: 'Autonomous robotics, CAD hardware design, and competitive informatics practice group.',
    focus: 'Robotics & Informatics',
  },
  {
    id: 'c4',
    serial: 'CN-04',
    type: 'School Chapter',
    gov: 'Dakahlia',
    name: 'Dakahlia STEM Scholars Guild',
    desc: 'Connecting Delta governorates with chemistry, biology, and international admissions workshops.',
    focus: 'Regional Study Circles',
  },
];
