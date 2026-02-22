#!/usr/bin/env node
const cmd = process.argv[2];

if (cmd === 'login') {
  import('./login.js');
} else if (cmd === 'clean') {
  import('./clean.js');
} else {
  console.log(`
linkedin-cleaner - Remove LinkedIn connections by location

Usage:
  npx linkedin-cleaner login   Open browser to save LinkedIn session
  npx linkedin-cleaner clean   Remove connections (headless)

Setup:
  1. cp .env.example .env
  2. Edit .env with your LinkedIn credentials
  3. npx linkedin-cleaner login
  4. npx linkedin-cleaner clean

Env vars:
  LINKEDIN_EMAIL       Your LinkedIn email (required)
  LINKEDIN_PASSWORD    Your LinkedIn password (required)
  LOCATION_GEO         LinkedIn geo URN (default: 102713980 = India)
  LOCATION_KEYWORD     Text to verify on profile (default: "india")
  MAX                  Max removals, 0 = all (default: 0)
  DRY_RUN              true to simulate (default: false)
  HEADLESS             false to see the browser (default: true)

Geo URNs:
  India=102713980  Brazil=106057199  USA=103644278
  UK=101165590     Germany=101282230 France=105015875
`);
}
