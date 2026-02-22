# linkedin-cleaner

Remove LinkedIn connections by location using Playwright browser automation.

## Setup

```bash
git clone https://github.com/lodetomasi/linkedin-cleaner.git
cd linkedin-cleaner
npm install
cp .env.example .env
# Edit .env with your LinkedIn credentials
```

## Usage

### 1. Login (first time, opens browser)

```bash
npm run login
```

### 2. Clean connections

```bash
npm run clean
```

### Options (env vars or .env)

| Variable | Default | Description |
|---|---|---|
| `LINKEDIN_EMAIL` | - | Your LinkedIn email (required) |
| `LINKEDIN_PASSWORD` | - | Your LinkedIn password (required) |
| `LOCATION_GEO` | `102713980` | LinkedIn geo URN |
| `LOCATION_KEYWORD` | `india` | Text to verify on profile page |
| `MAX` | `0` | Max removals (0 = all) |
| `DRY_RUN` | `false` | Simulate without removing |
| `HEADLESS` | `true` | Run without visible browser |

### Geo URNs

| Country | URN |
|---|---|
| India | `102713980` |
| Brazil | `106057199` |
| USA | `103644278` |
| UK | `101165590` |
| Germany | `101282230` |
| France | `105015875` |

### Examples

```bash
# Dry run, max 10
DRY_RUN=true MAX=10 npm run clean

# Remove connections in Brazil
LOCATION_GEO=106057199 LOCATION_KEYWORD=brazil npm run clean

# See the browser while it works
HEADLESS=false npm run clean
```

## How it works

1. Logs into LinkedIn using saved session
2. Searches for 1st-degree connections filtered by location
3. Visits each profile and verifies the location text
4. Clicks More > Remove connection > Confirm
5. Random delays (3-7s) between removals to avoid rate limiting

## License

MIT
