# Teltrip Dashboard

Next.js app that shows a Teltrip table:
ICCID, lastUsageDate, prepaidpackagetemplatename, activationDate, tsactivationutc,
tsexpirationutc, prepaidpackagetemplateid, pckdatabyte, useddatabyte, subscriberUsageOverPeriod (summarized).

## Setup
1) Copy `.env.example` to `.env.local` and fill values.
2) `npm i`
3) `npm run dev` (http://localhost:3000)

## Deploy
- Push to GitHub, import in Vercel.
- Add env vars:
  - OCS_BASE_URL
  - OCS_TOKEN
  - OCS_ACCOUNT_ID
  - USAGE_DAYS (optional)

## Notes
- If API operation names differ from your tenant, edit `/lib/teltrip.js` where marked.
