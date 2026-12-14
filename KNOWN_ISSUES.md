# Known issues (open problems to fix)

Problems found and not fixed yet. Read this before starting work, and update it
when you fix one (move it to "Fixed" with the PR) or find a new one.
Last updated: 2026-12-14 (after PR #30).

Repo rules still apply: the giving/money path is frozen, every endpoint change
needs tests, migrations are additive only (see `CONTRIBUTING.md`).

## Open

### 1. `GET /api/wishlist` returns 500 in production
- Seen 2026-12-14 on https://light-of-jesus-ministry-contributions.pages.dev/api/wishlist
  (the page calls it with `?_t=<timestamp>`). It was failing before PR #30 too, so the deploy change did not cause it.
- Shows up on the home page load as a failed request; the wishlist section gets no data.
- Not investigated yet. Start with `functions/api/wishlist.js` against the live D1 schema
  (migration `0010_wishlist_images.sql` adds image columns; check the query matches the
  production table) and `npx wrangler pages deployment tail` for the error.
- Fix where the bad state is created (query or schema), not with a catch that hides the 500.

### 2. Pages load `purchases-mock.js`, which is not in the repo
- `public/index.html` and `public/impact.html` have `<script src="purchases-mock.js">`, but the
  file is listed in `.gitignore` and was never committed.
- The browser gets the index.html fallback and logs
  "Refused to execute script ... MIME type ('text/html')". No feature depends on it today.
- Fix: remove the two script tags (or commit the file if it is really needed).

### 3. Script/style Content-Security-Policy is not enforced
- `public/_headers` sets HSTS, nosniff, X-Frame-Options DENY, `frame-ancestors 'none'` and
  Referrer-Policy only.
- A real CSP (`script-src`, `style-src`, `connect-src`) is missing because pages use inline
  `<script>` blocks and inline event handlers, and the Razorpay checkout, Google sign-in,
  Google Fonts, YouTube embeds and Apps Script URLs must keep working.
- Fix: move inline scripts and handlers to files, list the real external sources, ship as
  `Content-Security-Policy-Report-Only` first, then enforce. Test the give flow end to end.

### 4. Wildcard CORS on every API endpoint
- About 25 files in `functions/api/` send `Access-Control-Allow-Origin: *`.
- Low risk today: no endpoint sends `Access-Control-Allow-Credentials`, so browsers do not
  attach cookies to cross-origin calls.
- Fix: one shared helper in `functions/api/_lib.js` that returns the site's own origin, used by
  every endpoint, with a test in `tests/regression/cors-options.test.mjs`. Do not hand-edit
  each file.

### 5. Member personal data is in the public GitHub history
- `backup-pre-0002-2026-07-08.sql` (members, contributions, purchases, member_roles: names,
  emails, phone numbers, payment proof ids) and `migrations/0014_backfill_missed_webhook_payments.sql`
  (names, emails, phones) are committed, and the GitHub repo is public.
- The website no longer serves them (PR #30, only `public/` is deployed), and all old Pages
  deployments that did serve them were deleted on 2026-12-14.
- Albert accepted this for now (internal site). Options when it matters: make the GitHub repo
  private (Pages deploys keep working), delete the backup file, purge history with
  `git filter-repo` (forks and clones keep copies).
- Never add new data dumps or real member data to the repo. `0014` is an applied migration:
  do not edit it.

### 6. Unknown URLs return the home page with status 200
- There is no `public/404.html`, so Pages serves `index.html` for any missing path (SPA fallback).
- Side effects: typos and removed files look like 200s in monitoring and tests; a missing
  script is served as HTML (see issue 2).
- Fix: add a small `public/404.html`. Check first that no route relies on the fallback
  (`functions/_middleware.js` maps `/`, `/index.html`, `/our-giving.html`, `/events.html`,
  `/give-flow.html`, `/my-giving.html` to `v2/` explicitly).

### 7. Unused files still deployed from `public/`
- Nothing references these files: `public/ fundData.js` (the name starts with a space),
  `public/fund-dashboard.js`, `public/verify-portal.js` (a console health-check script),
  `public/preloader.html`, `public/motto-banner-2026.jpeg`, `public/v2/assets/logo/ljm-logo-source.png`.
- PR #30 kept them so that no URL changed.
- Fix: confirm no D1 content or bookmark uses them, then delete or move them out of `public/`.

## Fixed

- 2026-12-14, PR #30: the deploy uploaded the whole repo root (`pages deploy .`), so the SQL
  backup, migrations, `.gs` sources, workflows and configs were public URLs. Now only
  `public/` is deployed, and `tests/regression/public-deploy-folder.test.mjs` keeps non-site
  files out of it. Rule: site files go in `public/`, everything else stays outside it.
