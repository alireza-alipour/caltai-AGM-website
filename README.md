# CaltAI website

Approved AGM marketing page with illustrative product journey. The early-access form POSTs to /api/early-access, which validates input and forwards it to the existing Google Apps Script. Only the server receives the registration secret. An HTTP success is returned to the browser only when Apps Script reports success.

## Vercel configuration

Set AGM_REGISTRATION_URL and REGISTRATION_SECRET in Preview and Production. Do not commit credentials. Deploy and test in Preview before binding calt.ai; verify a test registration in Google Sheets and both emails, duplicate behavior, and validation failure. Existing mail DNS records must not change.

Run `npm test` to execute isolated mock-backend tests. Apps Script duplicate handling and notification delivery must be checked end-to-end before launch. The honeypot and validation are basic spam mitigations; review Vercel rate-limiting options before opening public registration.
