#!/usr/bin/env node
import 'dotenv/config';
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = join(__dirname, '..', 'auth');

const EMAIL = process.env.LINKEDIN_EMAIL;
const PASSWORD = process.env.LINKEDIN_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error('Set LINKEDIN_EMAIL and LINKEDIN_PASSWORD in .env or as env vars.');
  process.exit(1);
}

async function main() {
  console.log('Opening browser for LinkedIn login...');
  const browser = await chromium.launchPersistentContext(AUTH_DIR, {
    headless: false,
    viewport: { width: 1280, height: 800 },
  });

  const page = browser.pages()[0] || await browser.newPage();
  await page.goto('https://www.linkedin.com/login');
  await page.waitForTimeout(2000);

  try {
    const btn = page.locator('button').filter({ hasText: /^Accetta$|^Accept$/ }).first();
    if (await btn.count() > 0) await btn.click({ force: true });
    await page.waitForTimeout(1000);
  } catch {}

  await page.locator('input#username').fill(EMAIL);
  await page.waitForTimeout(300);
  await page.locator('input#password').fill(PASSWORD);
  await page.waitForTimeout(300);
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(8000);

  const url = page.url();
  if (url.includes('/feed') || url.includes('/mynetwork') || url.includes('/in/')) {
    console.log('\nLogin OK! Session saved.');
    await browser.close();
    console.log('Run: npm run clean');
  } else {
    console.log('\nVerification required (CAPTCHA/code). Complete it in the browser, then press ENTER.');
    process.stdin.resume();
    await new Promise(r => process.stdin.once('data', r));
    await browser.close();
    console.log('Session saved. Run: npm run clean');
  }
}

main().catch(e => { console.error('Error:', e.message); process.exit(1); });
