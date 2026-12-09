/**
 * Functional (browser) tests for the Product-facing UI. They drive the real app in Chrome against the
 * real API (mock provider) and save the screenshots used in the README.
 *
 * Usage (servers running): CHROME_PATH=/usr/bin/google-chrome npm run e2e
 * Env: E2E_URL (default http://127.0.0.1:5173), CHROME_PATH (default /usr/bin/google-chrome).
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';

const URL_ = process.env.E2E_URL ?? 'http://127.0.0.1:5173';
const SHOTS = new URL('../docs/screenshots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const shot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}${name}.png`, fullPage: true });
const results: string[] = [];
async function step(name: string, fn: () => Promise<void>): Promise<void> {
  await fn();
  results.push(`PASS ${name}`);
  console.log(`PASS ${name}`);
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const pageErrors: string[] = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));

try {
  await page.goto(URL_);

  await step('FT-1 empty state shows the form and no result', async () => {
    await page.getByRole('button', { name: /generate plan/i }).waitFor();
    assert.equal(await page.getByRole('tablist').count(), 0);
    await shot(page, '01-empty');
  });

  await step('FT-2 a story that is too short is rejected with a visible message', async () => {
    await page.getByLabel(/user story/i).fill('too short');
    await page.getByRole('button', { name: /generate plan/i }).click();
    await page.getByRole('alert').waitFor();
    assert.equal(await page.getByRole('tablist').count(), 0);
    await shot(page, '02-validation-error');
  });

  await step('FT-3 the sample story produces a plan the user can read', async () => {
    await page.getByRole('button', { name: /sample story/i }).click();
    await page.getByRole('button', { name: /generate plan/i }).click();
    await page.getByRole('tablist').waitFor({ timeout: 20000 });
    const glance = page.getByText(/at a glance/i);
    await glance.waitFor();
    assert.match(await page.locator('body').innerText(), /person-days/i);
    for (const label of ['Finding what is unclear', 'Estimating time', 'Choosing the team']) {
      await page.getByText(label).first().waitFor();
    }
    assert.equal(await page.getByText(/^Done$/).count() >= 5, true, 'all five steps show Done');
    await shot(page, '03-result-summary');
  });

  await step('FT-4 each tab shows its content in plain language', async () => {
    const expectations: [RegExp, RegExp, string][] = [
      [/still need to know/i, /Questions to answer before building/i, '04-tab-questions'],
      [/work and time/i, /Realistic estimate/i, '05-tab-work-and-time'],
      [/what each person builds/i, /Done when/i, '06-tab-per-person'],
      [/who we need/i, /Senior|Experienced|Junior/i, '07-tab-team'],
    ];
    for (const [tab, content, file] of expectations) {
      await page.getByRole('tab', { name: tab }).click();
      assert.match(await page.getByRole('tabpanel').innerText(), content);
      await shot(page, file);
    }
  });

  await step('FT-5 the handoff can be exported for engineers', async () => {
    const md = page.getByRole('link', { name: /download for engineers/i });
    const href = await md.getAttribute('href');
    assert.match(href ?? '', /\/api\/runs\/[^/]+\/export\?format=md/);
    const body = await (await page.request.get(new URL(href as string, URL_).toString())).text();
    for (const heading of ['## Discovery', '## Tasks', '## Estimates', '## Developer Specs', '## Team']) {
      assert.ok(body.includes(heading), `markdown has ${heading}`);
    }
  });

  assert.deepEqual(pageErrors, [], 'no uncaught page errors');
  console.log(`\n${results.length} functional tests passed`);
} finally {
  await browser.close();
}
