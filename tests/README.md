# EMARNI static test suite

Run from the project root (the folder that contains `01-USER-WEBSITE/`):

```bash
node 01-USER-WEBSITE/tests/static-audit.mjs .
```

Outputs `audit-results.json` in the project root and prints `PASS / FAIL / BLOCKED-LIVE` totals.

## What it checks

- JavaScript syntax on every `.js` file.
- Relative ES module imports resolve and named exports exist.
- HTML local asset references exist.
- App-level DOM ids referenced from JS exist in static markup or dynamic templates.
- Emoji-free interface code (flags, reaction glyphs, dingbats).
- Firebase rules JSON validity and closed admin OTP nodes.
- Cloud Functions: no reversible password persistence.
- PWA manifest/service worker and referenced icons.
- Media: no video Base64 path in RTDB layer.
- Geography dataset counts (≈195 countries; BD 8 divisions / 64 districts).
- Theme registry and Settings UI coverage.
- Weather FX guardrails (toggle, edge confinement, corner flash, sound off by default).
- Account export/delete implementation.
- Call screen-share/PiP feature detection and track cleanup.
- Reaction tokens are SVG icon names.

## Live tests

End-to-end messaging, calls, Functions, SMTP and storage tests require deployed credentials; see
`v29-UPGRADE-REPORTS/04-TESTING-REPORT-v29.md` for the manual matrix. Those items are reported as
**BLOCKED-LIVE**, not as PASS, when live services are unavailable.
