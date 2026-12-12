import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('app.js', 'utf8') + '\n' + readFileSync('app-experience.js', 'utf8') + '\n' + readFileSync('app-extended.js', 'utf8');
const html = readFileSync('index.html', 'utf8') + '\n' + readFileSync('sections/dashboard.html', 'utf8') + '\n' + readFileSync('sections/opportunities.html', 'utf8') + '\n' + readFileSync('sections/search.html', 'utf8') + '\n' + readFileSync('sections/cv.html', 'utf8') + '\n' + readFileSync('sections/motivation.html', 'utf8') + '\n' + readFileSync('sections/recommendation.html', 'utf8') + '\n' + readFileSync('sections/interview.html', 'utf8') + '\n' + readFileSync('sections/profile.html', 'utf8') + '\n' + readFileSync('sections/quality.html', 'utf8') + '\n' + readFileSync('sections/quality-cv.html', 'utf8') + '\n' + readFileSync('sections/quality-letters.html', 'utf8') + '\n' + readFileSync('sections/quality-interview.html', 'utf8') + '\n' + readFileSync('sections/quality-pres.html', 'utf8') + '\n' + readFileSync('sections/quality-opps.html', 'utf8') + '\n' + readFileSync('sections/quality-collab.html', 'utf8') + '\n' + readFileSync('sections/quality-ai.html', 'utf8') + '\n' + readFileSync('sections/command.html', 'utf8') + '\n' + readFileSync('sections/journey.html', 'utf8') + '\n' + readFileSync('sections/account.html', 'utf8');
const css = readFileSync('styles.css', 'utf8') + '\n' + readFileSync('styles-workspaces.css', 'utf8');

test('eligibility URL is fetched through the Worker, not treated as decorative input', () => {
  assert.match(app, /async function fetchScholarshipPage\(url\)/);
  assert.match(app, /\/api\/fetch-page/);
  assert.match(app, /fetchedPage = await fetchScholarshipPage\(url\)/);
  assert.match(app, /محتوى الصفحة المستخرج من المصدر/);
});

test('eligibility PDF contains applicant, source, and analysis sections', () => {
  assert.match(app, /function printEligibilityReport\(\)/);
  assert.match(app, /بيانات المتقدم/);
  assert.match(app, /بيانات الإعلان/);
  assert.match(app, /نتيجة تحليل الأهلية/);
  assert.match(app, /وقت جلب المصدر/);
  assert.match(app, /minhati_analysis_source_v1/);
  assert.match(app, /تنزيل تحليل الأهلية PDF/);
});

test('fetched source metadata survives restoring a saved analysis', () => {
  assert.match(app, /put\('minhati_analysis_source_v1', lastEligibilitySource\)/);
  assert.match(app, /lastEligibilitySource = get\('minhati_analysis_source_v1', null\)/);
  assert.match(app, /savedSource\.url/);
  assert.match(app, /savedSource\.title/);
});

test('professional workflow features remain present in the UI', () => {
  for (const id of [
    'professionalEmailBuilder',
    'cmdWeeklyFocus',
    'appPreflight',
    'starStoryBuilder',
    'cmdFundingExplorer'
  ]) assert.ok(html.includes('id="' + id + '"'), 'Missing UI feature: ' + id);
  assert.match(css, /cmd-week-grid/);
  assert.match(css, /professional-email-builder/);
  assert.match(css, /cmd-star-builder/);
  assert.match(css, /cmd-funding-grid/);
});

test('CV evidence guide and ATS/Europass tools remain present', () => {
  assert.match(html, /cv-evidence-guide/);
  assert.match(app, /Europass/i);
  assert.match(app, /ATS/i);
});
