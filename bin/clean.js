#!/usr/bin/env node
/**
 * LinkedIn Cleaner - Remove connections by location
 *
 * Logs in, searches for 1st-degree connections in a given location,
 * visits each profile, verifies the location, and removes the connection.
 *
 * Env vars (or .env file):
 *   LINKEDIN_EMAIL       (required)
 *   LINKEDIN_PASSWORD    (required)
 *   LOCATION_GEO         LinkedIn geo URN (default: 102713980 = India)
 *   LOCATION_KEYWORD     Text to match on profile (default: "india")
 *   MAX                  Max removals, 0 = unlimited (default: 0)
 *   DRY_RUN              true = simulate only (default: false)
 *   HEADLESS             true = no visible browser (default: true)
 *
 * Common geo URNs:
 *   India=102713980, Brazil=106057199, USA=103644278,
 *   UK=101165590, Germany=101282230, France=105015875
 */

import 'dotenv/config';
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = join(__dirname, '..', 'auth');

const EMAIL = process.env.LINKEDIN_EMAIL;
const PASSWORD = process.env.LINKEDIN_PASSWORD;
const GEO_URN = process.env.LOCATION_GEO || '102713980';
const LOCATION_KEYWORD = (process.env.LOCATION_KEYWORD || 'india').toLowerCase();
const MAX = parseInt(process.env.MAX || '0', 10);
const DRY_RUN = process.env.DRY_RUN === 'true';
const HEADLESS = process.env.HEADLESS !== 'false';

if (!EMAIL || !PASSWORD) {
  console.error('Set LINKEDIN_EMAIL and LINKEDIN_PASSWORD in .env or as env vars.');
  process.exit(1);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);

async function main() {
  console.log(`\n=== LINKEDIN CLEANER ===`);
  console.log(`Location: ${LOCATION_KEYWORD} (geo: ${GEO_URN})`);
  console.log(`Max: ${MAX || 'all'} | Dry: ${DRY_RUN} | Headless: ${HEADLESS}\n`);

  const browser = await chromium.launchPersistentContext(AUTH_DIR, {
    headless: HEADLESS,
    viewport: { width: 1280, height: 900 },
    args: ['--disable-blink-features=AutomationControlled'],
  });

  const page = browser.pages()[0] || await browser.newPage();
  page.setDefaultTimeout(30000);

  // --- LOGIN ---
  console.log('Login...');
  await page.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded' });
  await sleep(3000);

  if (!page.url().includes('/login')) {
    console.log('Already logged in.\n');
  } else {
    try {
      const cb = page.locator('button').filter({ hasText: /^Accetta$|^Accept$/ }).first();
      if (await cb.count() > 0) await cb.click({ force: true });
      await sleep(1000);
    } catch {}
    await page.locator('input#username').fill(EMAIL);
    await sleep(300);
    await page.locator('input#password').fill(PASSWORD);
    await sleep(300);
    await page.locator('button[type="submit"]').click();
    await sleep(8000);
    if (page.url().includes('/login') || page.url().includes('/checkpoint')) {
      console.log('Verification required. Complete it in the browser, then press ENTER.');
      process.stdin.resume();
      await new Promise(r => process.stdin.once('data', r));
    }
    console.log('Login OK.\n');
  }

  // --- CLEAN ---
  let removed = 0;
  let pageNum = 1;

  while (true) {
    if (MAX > 0 && removed >= MAX) break;

    const url = `https://www.linkedin.com/search/results/people/?geoUrn=%5B%22${GEO_URN}%22%5D&network=%5B%22F%22%5D&origin=FACETED_SEARCH&page=${pageNum}`;
    console.log(`--- Page ${pageNum} ---`);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await sleep(5000);

    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => window.scrollBy(0, 500));
      await sleep(700);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(1000);

    const profileUrls = await page.evaluate(() => {
      const set = new Set();
      const results = document.querySelectorAll('li.reusable-search__result-container');
      if (results.length > 0) {
        results.forEach(li => {
          const a = li.querySelector('a[href*="/in/"]');
          if (a) {
            const m = a.href.match(/(https:\/\/www\.linkedin\.com\/in\/[\w-]+)/);
            if (m) set.add(m[1]);
          }
        });
      } else {
        const mainList = document.querySelector('main ul, main [role="list"]');
        if (mainList) {
          for (const child of mainList.children) {
            const a = child.querySelector('a[href*="/in/"]');
            if (a) {
              const m = a.href.match(/(https:\/\/www\.linkedin\.com\/in\/[\w-]+)/);
              if (m) set.add(m[1]);
            }
          }
        }
      }
      return [...set];
    });

    if (profileUrls.length === 0) {
      console.log('No results. Done.\n');
      break;
    }
    console.log(`${profileUrls.length} profiles found.\n`);

    for (const profileUrl of profileUrls) {
      if (MAX > 0 && removed >= MAX) break;
      const user = profileUrl.split('/in/')[1];

      try {
        await page.goto(profileUrl, { waitUntil: 'domcontentloaded' });
        await sleep(3000 + rand(0, 1500));
        await page.evaluate(() => window.scrollTo(0, 300));
        await sleep(1000);

        // Verify location
        const pageText = await page.locator('main').first().textContent().catch(() => '');
        if (!pageText.toLowerCase().includes(LOCATION_KEYWORD)) {
          console.log(`  skip ${user}: location mismatch`);
          continue;
        }

        // Click last "More" / "Altro" button (profile one, not toolbar)
        let altroButtons = page.getByRole('button', { name: /^Altro$/i });
        let btnCount = await altroButtons.count();
        if (btnCount === 0) {
          altroButtons = page.getByRole('button', { name: /^More$/i });
          btnCount = await altroButtons.count();
        }
        if (btnCount === 0) {
          console.log(`  skip ${user}: no "More" button`);
          continue;
        }
        await altroButtons.nth(btnCount - 1).click();
        await sleep(1500);

        // Click "Remove connection" / "Rimuovi collegamento"
        const removeMenuItem = page.getByRole('menuitem', { name: /rimuovi collegamento|remove connection/i }).first();
        if (await removeMenuItem.count() === 0) {
          console.log(`  skip ${user}: no "Remove" in menu`);
          await page.keyboard.press('Escape');
          continue;
        }

        if (DRY_RUN) {
          removed++;
          console.log(`  [DRY ${removed}] ${user}`);
          await page.keyboard.press('Escape');
        } else {
          await removeMenuItem.click();
          await sleep(1500);

          const confirmBtn = page.locator('dialog button, [role="dialog"] button, .artdeco-modal button')
            .filter({ hasText: /rimuovi collegamento|remove connection/i }).first();
          if (await confirmBtn.count() > 0) {
            await confirmBtn.click();
          } else {
            const fb = page.locator('dialog button, [role="dialog"] button')
              .filter({ hasText: /^rimuovi$|^remove$/i }).first();
            if (await fb.count() > 0) await fb.click();
          }
          await sleep(1000);
          removed++;
          console.log(`  [${removed}] removed: ${user}`);
        }

        await sleep(3000 + rand(0, 4000));
      } catch (err) {
        console.log(`  err ${user}: ${err.message.split('\n')[0]}`);
        try { await page.keyboard.press('Escape'); } catch {}
        await sleep(2000);
      }
    }

    pageNum++;
    await sleep(5000 + rand(0, 5000));
  }

  console.log(`\n=== DONE: ${removed} removed ===\n`);
  await browser.close();
}

main().catch(e => { console.error('Error:', e.message); process.exit(1); });
