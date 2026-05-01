# GTA Gas Price Tracker

Production-ready Next.js app for tracking Toronto and GTA gas prices from a single CityNews source, persisting structured history in Firestore, and sending low-noise Firebase Cloud Messaging alerts only when the forecast materially changes.

## Stack

- Next.js App Router with TypeScript
- Cloudflare Workers hosting via OpenNext
- Playwright scraping with Cloudflare Browser Run binding
- Firestore via Google REST APIs
- FCM via Firebase client SDK on the frontend and FCM HTTP v1 on the backend
- GitHub Actions scheduled scrape trigger every two hours

## Project Structure

```text
app/
  api/
    cron/scrape/route.ts
    current/route.ts
    history/route.ts
    scrape/route.ts
    settings/route.ts
  firebase-messaging-sw.js/route.ts
  globals.css
  layout.tsx
  page.tsx
components/
  dashboard.tsx
  history-chart.tsx
  settings-panel.tsx
lib/
  firebase-client.ts
  firestore.ts
  format.ts
  google-auth.ts
  notifications.ts
  parser.ts
  scrape-job.ts
  scraper.ts
  types.ts
.github/workflows/scrape.yml
open-next.config.ts
wrangler.jsonc
```

## Environment Variables

Create `.env.local` with:

```bash
NEXT_PUBLIC_APP_URL=https://your-app-domain.example

NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
NEXT_PUBLIC_FIREBASE_VAPID_KEY=...

FIREBASE_PROJECT_ID=...
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

SCRAPE_SECRET=choose-a-long-random-string
```

## Firebase Setup

1. Create a Firebase project.
2. Enable Firestore in native mode.
3. Enable Cloud Messaging.
4. Generate a web push certificate and copy the VAPID key into `NEXT_PUBLIC_FIREBASE_VAPID_KEY`.
5. Create a service account with Firestore and Firebase Cloud Messaging permissions.
6. Add the service account email and private key to the server environment variables above.

Firestore collections used by the app:

- `forecast_events`
- `price_history`
- `device_tokens`
- `app_settings`

## Local Development

```bash
npm install
npm run dev
```

For a production-like Cloudflare preview:

```bash
npm run preview
```

## Cloudflare Deployment

1. Install dependencies with `npm install`.
2. Authenticate Wrangler with `npx wrangler login`.
3. In Cloudflare, enable Browser Run and bind it as `BROWSER`.
4. Add the app environment variables in the Cloudflare dashboard or via Wrangler secrets.
5. Deploy with `npm run deploy`.

Cloudflare reference:

- Cloudflare recommends deploying full-stack Next.js to Workers with the OpenNext adapter: [Next.js on Workers](https://developers.cloudflare.com/workers/frameworks/framework-guides/nextjs/)
- Browser Run supports Playwright in Workers via `@cloudflare/playwright`: [Playwright on Cloudflare](https://developers.cloudflare.com/browser-rendering/playwright/)

## Scheduled Scraping

The repository includes `.github/workflows/scrape.yml`, which calls `POST /api/cron/scrape` every two hours.

Required GitHub Actions secrets:

- `GTA_GAS_TRACKER_URL`
- `GTA_GAS_SCRAPE_SECRET`

## API Endpoints

- `GET /api/current`
- `GET /api/history?range=30|60|90`
- `POST /api/scrape`
- `POST /api/cron/scrape`
- `GET /api/settings`
- `POST /api/settings`

## Notes

- Forecast alerts are deduplicated by `change_cents` plus `effective_date`.
- `remain unchanged` is supported as a defensive `flat` forecast direction because CityNews sometimes publishes that phrase.
- The chart includes an optional 7-day rolling average as the stretch feature.
