import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const INFRA_ROOT = path.resolve(__dirname, '..', '..');

function readJsonFile(relPath) {
  const full = path.join(INFRA_ROOT, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing dataset file: ${full}`);
  }
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

function readJsonDir(relDir) {
  const full = path.join(INFRA_ROOT, relDir);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing dataset directory: ${full}`);
  }
  const files = fs
    .readdirSync(full)
    .filter((f) => f.endsWith('.json'))
    .sort((a, b) => a.localeCompare(b));

  return files.map((file) => {
    const data = JSON.parse(fs.readFileSync(path.join(full, file), 'utf8'));
    return { _file: file, ...data };
  });
}

const opportunities = readJsonFile('05-web-portals/news-portal/src/data/generated/opportunities.json');
const annualExtracurriculars = readJsonFile('05-web-portals/news-portal/src/data/annual-extracurriculars.json');
const universities = readJsonFile('05-web-portals/news-portal/src/data/generated/universities.json');
const ways = readJsonFile('05-web-portals/news-portal/src/data/generated/ways.json');

const guides = readJsonDir('05-web-portals/guides-portal/src/content/guides');
const countries = readJsonDir('05-web-portals/guides-portal/src/content/countries');
const guideUniversities = readJsonDir('05-web-portals/guides-portal/src/content/universities');
const scholarshipFacts = readJsonDir('05-web-portals/guides-portal/src/content/scholarship-facts');

const bundle = {
  meta: {
    generated_at: new Date().toISOString(),
    source: 'TF Unions Local Datasets Bundle',
    counts: {
      opportunities: opportunities.length,
      annual_extracurriculars: annualExtracurriculars.length,
      universities: universities.length,
      ways: ways.length,
      guides: guides.length,
      countries: countries.length,
      guide_universities: guideUniversities.length,
      scholarship_facts: scholarshipFacts.length,
      total:
        opportunities.length +
        annualExtracurriculars.length +
        universities.length +
        ways.length +
        guides.length +
        countries.length +
        guideUniversities.length +
        scholarshipFacts.length,
    },
  },
  opportunities,
  annual_extracurriculars: annualExtracurriculars,
  universities,
  ways,
  guides,
  countries,
  guide_universities: guideUniversities,
  scholarship_facts: scholarshipFacts,
};

const outPath = path.join(__dirname, 'tf_unions_raw_bundle.json');
fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2), 'utf8');

const sizeMb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
console.log('Packed TF Unions datasets successfully:');
console.table(bundle.meta.counts);
console.log(`Bundle file: ${outPath} (${sizeMb} MB)`);
