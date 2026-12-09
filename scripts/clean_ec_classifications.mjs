import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve(
  'd:/Work/TF-Unions/season 2/TF-Infrastructure/05-web-portals/news-portal/src/data/annual-extracurriculars.json'
);

const OVERRIDES = {
  'kadir-has-university-scholarships': { category: 'Summer & Pre-College Programs', common_app_type: 'Academic', uc_category: 'Scholarship' },
  'aalto-university-scholarships': { category: 'Summer & Pre-College Programs', common_app_type: 'Academic', uc_category: 'Scholarship' },
  'sabanci-university-scholarship': { category: 'Summer & Pre-College Programs', common_app_type: 'Academic', uc_category: 'Scholarship' },
  'deakin-university-scholarships': { category: 'Summer & Pre-College Programs', common_app_type: 'Academic', uc_category: 'Scholarship' },
  'au-emerging-global-leader-scholarship': { category: 'Summer & Pre-College Programs', common_app_type: 'Academic', uc_category: 'Scholarship' },
  't-rkiye-scholarships-research-scholarship': { category: 'Science & Research', common_app_type: 'Research', uc_category: 'Scholarship' },
  'erasmus-mundus-emmir': { category: 'Summer & Pre-College Programs', common_app_type: 'Academic', uc_category: 'Scholarship' },
  'sheikh-khalid-bin-nasser-scholarship': { category: 'Summer & Pre-College Programs', common_app_type: 'Academic', uc_category: 'Scholarship' },
  'enactus-egypt': { category: 'Entrepreneurship & Pitch', common_app_type: 'Career-Oriented', uc_category: 'Extracurricular Activity' },
  'science-without-borders-challenge': { category: 'Science & Research', common_app_type: 'Environmental', uc_category: 'Award or Honor' },
  'start-and-improve-your-business-siyb': { category: 'Entrepreneurship & Pitch', common_app_type: 'Career-Oriented', uc_category: 'Educational Preparation Program' },
  'salzburg-global-internship': { category: 'Leadership, Diplomacy & MUN', common_app_type: 'Career-Oriented', uc_category: 'Work Experience' },
  'black-shark-marketing-committee': { category: 'Volunteering & Community Service', common_app_type: 'Career-Oriented', uc_category: 'Volunteering / Community Service' },
  'black-shark-public-relations-committee': { category: 'Volunteering & Community Service', common_app_type: 'Career-Oriented', uc_category: 'Volunteering / Community Service' },
  'engineering-club-bns': { category: 'Robotics & Hardware', common_app_type: 'Robotics', uc_category: 'Extracurricular Activity' },
  'african-leadership-academy': { category: 'Summer & Pre-College Programs', common_app_type: 'Academic', uc_category: 'Educational Preparation Program' },
  'non-trivial-fellowship-challenges': { category: 'Science & Research', common_app_type: 'Research', uc_category: 'Educational Preparation Program' },
  'zaka-ai-fellowship': { category: 'Coding & Cybersecurity', common_app_type: 'Computer/Technology', uc_category: 'Educational Preparation Program' },
  'international-geography-olympiad-igeo': { category: 'Math & Science Olympiads', common_app_type: 'Academic', uc_category: 'Award or Honor' },
  'hansen-leadership-institute-summer-program': { category: 'Leadership, Diplomacy & MUN', common_app_type: 'Career-Oriented', uc_category: 'Educational Preparation Program' },
  'women2women-mentoring-program': { category: 'Leadership, Diplomacy & MUN', common_app_type: 'Social Justice', uc_category: 'Extracurricular Activity' },
  'arab-reading-challenge': { category: 'Essays, Writing & Humanities', common_app_type: 'Academic', uc_category: 'Extracurricular Activity' },
  'international-student-travel-video-contest': { category: 'Essays, Writing & Humanities', common_app_type: 'Art', uc_category: 'Award or Honor' },
  'tedx-youth': { category: 'Leadership, Diplomacy & MUN', common_app_type: 'Debate/Speech', uc_category: 'Extracurricular Activity' },
  'tedxdokkiyouth': { category: 'Leadership, Diplomacy & MUN', common_app_type: 'Debate/Speech', uc_category: 'Extracurricular Activity' },
  'zooniverse-citizen-science-volunteering': { category: 'Volunteering & Community Service', common_app_type: 'Community Service (Volunteer)', uc_category: 'Volunteering / Community Service' },
  'epfl-summer-epfl-research-internship': { category: 'Summer & Pre-College Programs', common_app_type: 'Research', uc_category: 'Work Experience' },
  'cern-summer-student-programme': { category: 'Summer & Pre-College Programs', common_app_type: 'Research', uc_category: 'Work Experience' },
};

function main() {
  const arr = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  let changed = 0;

  for (const ec of arr) {
    const before = `${ec.category}|${ec.common_app_type}|${ec.uc_category}`;
    const text = `${ec.name_en || ''} ${ec.summary_en || ''} ${ec.program_type || ''}`.toLowerCase();

    if (OVERRIDES[ec.id]) {
      Object.assign(ec, OVERRIDES[ec.id]);
    } else {
      // Deterministic cleanup rules for remaining items
      if (!ec.common_app_type || ec.common_app_type === 'Other Club/Activity') {
        if (/robotics|iot|hardware|arduino|drone/i.test(text)) ec.common_app_type = 'Robotics';
        else if (/cyber|coding|programming|hackathon|software|ai\b|computing/i.test(text)) ec.common_app_type = 'Computer/Technology';
        else if (/research|laboratory|thesis/i.test(text)) ec.common_app_type = 'Research';
        else if (/volunteer|charity|ngo|community service/i.test(text)) ec.common_app_type = 'Community Service (Volunteer)';
        else if (/mun|model united nations|debate|speech|tedx|diplomacy|toastmasters/i.test(text)) ec.common_app_type = 'Debate/Speech';
        else if (/essay|writing|literature|journal|newspaper|poetry|magazine/i.test(text)) ec.common_app_type = 'Journalism/Publication';
        else if (/art|photo|film|design|video|music|theater/i.test(text)) ec.common_app_type = 'Art';
        else if (/climate|environment|sustainab|green|ocean|water/i.test(text)) ec.common_app_type = 'Environmental';
        else if (/startup|entrepreneur|business|pitch|leadership|fellowship|career/i.test(text)) ec.common_app_type = 'Career-Oriented';
        else if (/math|physics|chemistry|biology|science|neuroscience|astronomy/i.test(text)) ec.common_app_type = 'Science/Math';
        else ec.common_app_type = 'Academic';
      }

      if (!ec.uc_category) {
        if (/scholarship|tuition grant/i.test(ec.name_en || '')) ec.uc_category = 'Scholarship';
        else if (/volunteer|charity/i.test(ec.name_en || '')) ec.uc_category = 'Volunteering / Community Service';
        else if (/internship/i.test(ec.name_en || '')) ec.uc_category = 'Work Experience';
        else if (/summer|academy|school|fellowship|prep/i.test(ec.name_en || '')) ec.uc_category = 'Educational Preparation Program';
        else ec.uc_category = 'Extracurricular Activity';
      }

      if (!ec.category) {
        ec.category = 'Summer & Pre-College Programs';
      }

      // Align Scholarship / Work / Volunteer consistency
      if (/\b(red crescent|resala|life makers|baheya|57357|unv|aiesec|tarjimly|mersal|ahl masr|food bank|misr el kheir|banlastic|dar al orman|schoolhouse|upchieve|verynile|clear global)\b/i.test(ec.name_en || '')) {
        ec.uc_category = 'Volunteering / Community Service';
        ec.common_app_type = 'Community Service (Volunteer)';
        ec.category = 'Volunteering & Community Service';
      }
      if (ec.category === 'Robotics & Hardware' && ec.common_app_type !== 'Robotics') {
        ec.common_app_type = 'Robotics';
      }
      if (ec.uc_category === 'Scholarship' && !ec.common_app_type) {
        ec.common_app_type = 'Academic';
      }
    }

    const after = `${ec.category}|${ec.common_app_type}|${ec.uc_category}`;
    if (before !== after) changed++;
  }

  fs.writeFileSync(DATA_PATH, JSON.stringify(arr, null, 2) + '\n', 'utf8');

  const nullCount = arr.filter((x) => !x.category || !x.common_app_type || !x.uc_category).length;
  const otherCount = arr.filter((x) => x.common_app_type === 'Other Club/Activity').length;
  const byCat = {};
  const byUc = {};
  const byCa = {};
  for (const x of arr) {
    byCat[x.category] = (byCat[x.category] || 0) + 1;
    byUc[x.uc_category] = (byUc[x.uc_category] || 0) + 1;
    byCa[x.common_app_type] = (byCa[x.common_app_type] || 0) + 1;
  }
  console.log({ total: arr.length, changed, nullCount, otherCount, byCat, byUc, byCa });
}

main();
