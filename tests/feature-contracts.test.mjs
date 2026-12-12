import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('app.js', 'utf8');
const html = readFileSync('index.html', 'utf8');
const css = readFileSync('styles.css', 'utf8');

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

test('temporary auth verification failures preserve the signed-in session and workspace', () => {
  const start = app.indexOf('async function accountRefresh()');
  const end = app.indexOf('async function accountInit()', start);
  assert.ok(start >= 0 && end > start, 'account refresh handler should exist');
  const refresh = app.slice(start, end);
  assert.match(refresh, /if \(Number\(e\?\.status\) === 401\)/,
    'only an explicit unauthorized response should invalidate the session');
  assert.match(refresh, /accountSetToken\(''\)/,
    'an invalid session should clear its token');
  assert.match(refresh, /accountReadCachedUser\(\)/,
    'temporary failures should retain the cached account identity');
  assert.match(refresh, /لم يتم تسجيل خروجك ولم تُحذف بياناتك/,
    'temporary failures should preserve the local workspace');
  assert.match(app, /const MINHATI_CACHED_USER_KEY = 'minhati_account_user_v1'/,
    'account identity should survive a page reload while the session is rechecked');
});
