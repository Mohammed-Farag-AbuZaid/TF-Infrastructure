import type { Lang } from './i18n';

export interface GuideLink {
  url: string;
  labelEn: string;
  labelAr: string;
}

const GUIDES_ORIGIN = 'https://guides.tfunions.com';

function guideHref(slug: string, lang: Lang): string {
  return `${GUIDES_ORIGIN}${lang === 'en' ? '/en' : ''}/guide/${slug}`;
}

function universityHref(slug: string, lang: Lang): string {
  return `${GUIDES_ORIGIN}${lang === 'en' ? '/en' : ''}/university/${slug}`;
}

function countryHref(slug: string, lang: Lang): string {
  return `${GUIDES_ORIGIN}${lang === 'en' ? '/en' : ''}/country/${slug}`;
}

const KEYWORD_TO_GUIDE_SLUG: Array<[RegExp, string]> = [
  [/isef|science and engineering fair/i, 'isef'],
  [/nasa space apps/i, 'nasa_space_apps'],
  [/brain bee/i, 'international_brain_bee'],
  [/technovation/i, 'technovation_girls'],
  [/yyas|young african scholars/i, 'yale_yyas'],
  [/yygs|young global scholars/i, 'yale_yygs'],
  [/united nations volunteers|\bunv\b/i, 'un_volunteers_unv'],
  [/gdg|gdsc|google developer/i, 'gdg_gdsc_tech_communities'],
  [/techgirls/i, 'techgirls'],
  [/hult/i, 'hult_prize'],
  [/mathematical olympiad|\bimo\b/i, 'imo_math_olympiad'],
  [/afs global stem/i, 'afs_global_stem'],
  [/aiesec/i, 'aiesec_egypt'],
  [/launchx/i, 'launchx'],
  [/imagine cup/i, 'microsoft_imagine_cup'],
  [/junior academy|nyas/i, 'nyas_junior_academy'],
  [/european solidarity corps|\besc\b/i, 'european_solidarity_corps_esc'],
  [/pioneer research|pioneer academics/i, 'pioneer_academics'],
  [/biology olympiad|\bibo\b/i, 'ibo_biology_olympiad'],
  [/lumiere/i, 'lumiere_research_program'],
  [/non[- ]trivial/i, 'non_trivial_fellowship'],
  [/girls who code/i, 'girls_who_code'],
  [/earth prize/i, 'earth_prize_sustainability'],
  [/amc|aime/i, 'amc_aime_math'],
  [/promys/i, 'promys_math_camp'],
  [/ross math/i, 'ross_math_program'],
  [/\brsi\b|research science institute/i, 'rsi_mit_research'],
  [/summer science program|\bssp\b/i, 'ssp_summer_science_program'],
  [/diamond challenge/i, 'diamond_challenge'],
  [/chemistry olympiad|\bicho\b/i, 'chemistry_olympiads_icho'],
  [/olympiad in informatics|\bioi\b|\beoi\b/i, 'eoi_ioi_informatics'],
  [/conrad challenge/i, 'conrad_challenge'],
  [/first robotics|first lego/i, 'first_robotics'],
  [/vex robotics/i, 'vex_robotics'],
  [/genius olympiad/i, 'genius_olympiad'],
  [/google summer of code|\bgsoc\b/i, 'google_summer_of_code_gsoc'],
  [/aspire leaders/i, 'aspire_leaders_harvard'],
  [/google solution challenge/i, 'google_solution_challenge'],
  [/one young world/i, 'one_young_world'],
  [/breakthrough junior/i, 'breakthrough_junior_challenge'],
  [/physics olympiad|\bipho\b/i, 'ipho_physics_olympiad'],
  [/chevening/i, 'chevening_scholarship'],
  [/\bdaad\b/i, 'daad_scholarships'],
  [/fulbright/i, 'fulbright_egypt_usa'],
  [/erasmus/i, 'erasmus_mundus'],
  [/stipendium hungaricum/i, 'stipendium_hungaricum'],
  [/turkiye burslari|türkiye bursları/i, 'turkiye_burslari'],
  [/\bmext\b/i, 'mext_japan'],
  [/\bgks\b|global korea/i, 'gks_south_korea'],
  [/\bcsc\b|chinese government scholarship/i, 'csc_china_scholarship'],
  [/gates cambridge/i, 'gates_cambridge_scholarship'],
  [/rhodes/i, 'rhodes_scholarship'],
  [/uwc|united world college/i, 'uwc_colleges'],
  [/sawiris/i, 'sawiris_foundation_egypt_scholarships'],
  [/zewail/i, 'zewail_city_scholarships'],
  [/model united nations|\bmun\b/i, 'model_united_nations_mun'],
  [/enactus/i, 'enactus_egypt'],
  [/ieee/i, 'ieee_student_branches'],
  [/tks|the knowledge society/i, 'tks_the_knowledge_society'],
  [/climatescience/i, 'climatescience_olympiad'],
  [/john locke/i, 'john_locke_essay_competition'],
];

const UNI_NAME_TO_SLUG: Array<[RegExp, string]> = [
  [/massachusetts institute of technology|\bmit\b/i, 'mit'],
  [/harvard university/i, 'harvard'],
  [/stanford university/i, 'stanford'],
  [/yale university/i, 'yale'],
  [/university of oxford|\boxford\b/i, 'oxford'],
  [/university of cambridge|\bcambridge\b/i, 'cambridge'],
  [/imperial college london/i, 'imperial'],
  [/university college london|\bucl\b/i, 'ucl'],
  [/technical university of munich|\btum\b/i, 'tum'],
  [/rwth aachen/i, 'rwth_aachen'],
  [/lmu munich|ludwig maximilian/i, 'lmu_munich'],
  [/heidelberg university/i, 'heidelberg'],
  [/politecnico di milano/i, 'polimi'],
  [/politecnico di torino/i, 'polito'],
  [/sapienza/i, 'sapienza'],
  [/university of bologna/i, 'bologna'],
  [/university of toronto/i, 'utoronto'],
  [/university of british columbia|\bubc\b/i, 'ubc'],
  [/mcgill university/i, 'mcgill'],
  [/sciences po/i, 'sciences_po'],
  [/sorbonne/i, 'sorbonne'],
  [/polytechnique/i, 'ecole_polytechnique'],
  [/middle east technical|\bmetu\b/i, 'metu'],
  [/istanbul technical|\bitu\b/i, 'itu'],
  [/koç university|koc university/i, 'koc'],
  [/eötvös loránd|\belte\b/i, 'elte'],
  [/budapest university of technology|\bbme\b/i, 'bme'],
  [/university of debrecen/i, 'debrecen'],
  [/delft university|tu delft/i, 'tu_delft'],
  [/university of amsterdam/i, 'uva'],
  [/university of barcelona/i, 'ub_barcelona'],
  [/autonomous university of madrid/i, 'uam'],
  [/university of warsaw/i, 'warsaw_university'],
  [/warsaw university of technology/i, 'wut_warsaw'],
  [/university of bucharest/i, 'bucharest_university'],
  [/politehnica of bucharest/i, 'upb_bucharest'],
  [/university of tokyo/i, 'utokyo'],
  [/kyoto university/i, 'kyoto_university'],
  [/kaist/i, 'kaist'],
  [/seoul national/i, 'snu'],
  [/tsinghua/i, 'tsinghua'],
  [/peking university/i, 'peking_university'],
  [/university of malaya/i, 'um_malaya'],
  [/albukhary/i, 'aiu_malaysia'],
  [/king abdullah university|\bkaust\b/i, 'kaust'],
  [/king fahd university|\bkfupm\b/i, 'kfupm'],
  [/king saud university/i, 'ksu'],
  [/new york university abu dhabi|\bnyuad\b/i, 'nyuad'],
  [/mohamed bin zayed|\bmbzuai\b/i, 'mbzuai'],
  [/khalifa university/i, 'khalifa_university'],
  [/qatar university/i, 'qatar_university'],
  [/hamad bin khalifa|\bhbku\b/i, 'hbku'],
  [/university of jordan/i, 'university_of_jordan'],
  [/jordan university of science|\bjust\b/i, 'just_jordan'],
  [/american university in cairo|\bauc\b/i, 'auc'],
  [/zewail city/i, 'zewail_city'],
  [/german university in cairo|\bguc\b/i, 'guc'],
  [/nile university/i, 'nile_university'],
  [/egypt-japan university|\be-just\b|\bejust\b/i, 'ejust'],
  [/british university in egypt|\bbue\b/i, 'bue'],
];

const COUNTRY_NAME_TO_SLUG: Array<[RegExp, string]> = [
  [/united states|usa/i, 'usa'],
  [/united kingdom|\buk\b/i, 'uk'],
  [/germany/i, 'germany'],
  [/italy/i, 'italy'],
  [/canada/i, 'canada'],
  [/france/i, 'france'],
  [/turkey|türkiye/i, 'turkey'],
  [/hungary/i, 'hungary'],
  [/netherlands/i, 'netherlands'],
  [/spain/i, 'spain'],
  [/poland/i, 'poland'],
  [/romania/i, 'romania'],
  [/japan/i, 'japan'],
  [/south korea|korea/i, 'south_korea'],
  [/china/i, 'china'],
  [/malaysia/i, 'malaysia'],
  [/saudi arabia/i, 'saudi_arabia'],
  [/united arab emirates|\buae\b/i, 'uae'],
  [/qatar/i, 'qatar'],
  [/jordan/i, 'jordan'],
  [/egypt/i, 'egypt'],
];

export function findGuideForText(text: string, lang: Lang): GuideLink | null {
  for (const [re, slug] of KEYWORD_TO_GUIDE_SLUG) {
    if (re.test(text || '')) {
      return {
        url: guideHref(slug, lang),
        labelEn: 'Prep Guide on TF Guides',
        labelAr: 'دليل التحضير على TF Guides',
      };
    }
  }
  return null;
}

export function findUniversityOnlyGuide(name: string, lang: Lang): GuideLink | null {
  for (const [re, slug] of UNI_NAME_TO_SLUG) {
    if (re.test(name || '')) {
      return {
        url: universityHref(slug, lang),
        labelEn: 'University Guide',
        labelAr: 'دليل الجامعة',
      };
    }
  }
  return null;
}

export function findCountryGuide(country: string, lang: Lang): GuideLink {
  for (const [re, cSlug] of COUNTRY_NAME_TO_SLUG) {
    if (re.test(country || '')) {
      return {
        url: countryHref(cSlug, lang),
        labelEn: 'Country Admissions Guide',
        labelAr: 'دليل التقديم للدولة',
      };
    }
  }
  const fallbackSlug = String(country || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return {
    url: countryHref(fallbackSlug || 'global', lang),
    labelEn: 'Country Admissions Guide',
    labelAr: 'دليل التقديم للدولة',
  };
}

export function findGuideForUniversity(name: string, country: string, lang: Lang): GuideLink | null {
  const uniGuide = findUniversityOnlyGuide(name, lang);
  if (uniGuide) return uniGuide;
  for (const [re, cSlug] of COUNTRY_NAME_TO_SLUG) {
    if (re.test(country || '')) {
      return {
        url: countryHref(cSlug, lang),
        labelEn: 'Country Admissions Guide',
        labelAr: 'دليل التقديم للدولة',
      };
    }
  }
  return null;
}
