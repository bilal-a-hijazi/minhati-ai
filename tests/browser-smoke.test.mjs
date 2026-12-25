import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    const name = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    if (!['index.html', 'countries-data.js', 'intro.js', 'app.js', 'app-experience.js', 'app-extended.js', 'europass-studio.js', 'startup-recovery.js', 'styles.css', 'styles-workspaces.css', 'pg-builder.css', 'pg-polish.css', 'pg-pipeline.css', 'pipeline-board.js', 'pg-steps.js', 'pg-studio.css', 'pg-studio.js', 'pg-apply.css', 'pg-apply.js', 'pg-select.css', 'pg-select.js', 'pg-assistant.css', 'pg-assistant.js', 'pg-stage.js', 'pg-cv.js', 'pg-builder.js', 'html-sections-loader.js', 'privacy.html', 'sections/dashboard.html', 'sections/opportunities.html', 'sections/search.html', 'sections/cv.html', 'sections/motivation.html', 'sections/recommendation.html', 'sections/interview.html', 'sections/profile.html', 'sections/quality.html', 'sections/command.html', 'sections/account.html', 'sections/quality-cv.html', 'sections/quality-letters.html', 'sections/quality-interview.html', 'sections/quality-pres.html', 'sections/quality-opps.html', 'sections/quality-collab.html', 'sections/quality-ai.html'].includes(name)) { res.writeHead(404).end(); return; }
    const body = await readFile(path.join(root, name));
    res.writeHead(200, { 'content-type': mime[path.extname(name)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(500).end(); }
});

test('mobile startup opens the workspace and profile navigation works', async () => {
  await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.route('https://**/*', route => route.abort());
  try {
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(7000);
    assert.equal(await page.locator('#minhatiSplash').evaluate(el => el.classList.contains('is-hidden')), true,
      'splash should automatically reveal the workspace');
    await page.locator('[data-mpage="profile"]').click();
    await page.waitForFunction(() => document.querySelector('#profile')?.classList.contains('active'));
    assert.equal(await page.locator('.section.active').count(), 1, 'only one workspace section should be active');
    assert.equal(await page.locator('#profile').isVisible(), true);
    assert.doesNotMatch(await page.locator('#toast').textContent(), /خطأ أثناء تهيئة/, 'startup must finish without errors');

    await page.locator('.mobile-nav button').last().click();
    await page.locator('#mobileSheet [data-page="cv"]').click();
    await page.waitForFunction(() => document.querySelector('#cv')?.classList.contains('active'));
    assert.equal(await page.locator('#mobileSheet').evaluate(el => el.classList.contains('open')), false,
      'choosing a tool should close the phone menu');
    assert.deepEqual(pageErrors, [], 'no uncaught browser JavaScript errors');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
