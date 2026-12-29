# Serving: the static export and the Worker in front of it

This file owns how the site is built and served: the static export, what the Worker (`worker/`) does with each request, how the live reserve figures get into the pages, the edge cache, the response headers, the build-time settings the Worker needs, the site's icons, how the end-to-end tests run, and the operational steps that moved the production domain onto the Worker: the cutover runbook and its record, the rollback and the go-live checks.
Plain version: this explains what happens between someone opening a page and the page arriving, how the fresh reserve numbers get into it, and the exact steps that switched diversifi.tech from the old site to this one, and how to switch back if needed.

Decided in: [2026-11-21-drop-opennext.md](../decisions/2026-11-21-drop-opennext.md) and [2026-11-21-live-figures-in-static-pages.md](../decisions/2026-11-21-live-figures-in-static-pages.md).

## Build

`npm run build` runs `next build` with `output: 'export'` (`next.config.ts`), which writes the whole site as files to `out/`: one `.html` file per page (`index.html`, `faq.html`, `terms.html`, `404.html`, and the blog's `blog.html` and `blog/*.html`), the client-navigation payloads (`*.txt`), `sitemap.xml`, the blog's `blog/feed.xml` and `blog/sitemap.xml`, the files from `public/` and the `_next/static/` assets.
The blog's pages come from the Markdown posts in `content/blog/` (see [blog.md](blog.md)).
It then runs `scripts/write-worker-build-env.mjs` (see "Build-time settings").
`wrangler` bundles `worker/index.ts` and uploads it together with `out/` as Workers Static Assets (`wrangler.jsonc`).
No page reads the chain during the build; the pages hold a template instead (see "Live figures").

Plain version: the build makes plain files, plus one small program that runs in front of them.

## Requests

The Worker runs first for every request (`run_worker_first`), with the assets' own HTML and 404 handling turned off, and fetches the files itself through the `ASSETS` binding:

| Request | Response |
|---|---|
| `/blog` or `/blog/*` on diversifi.tech or www.diversifi.tech | 301 to the same path on blog.diversifi.tech (see "How the Worker serves the blog host" in [blog.md](blog.md)) |
| `/terms` or `/terms/` on any host but the blog's | 302 to the General Terms in the app (`TERMS_URL` in `lib/coins.ts`); decided in [2026-12-26-terms-only-in-the-app.md](../decisions/2026-12-26-terms-only-in-the-app.md) |
| `/legal` | The legal page (`app/legal/`): the documents in `lib/legal.ts` by category, each linked to where its text is kept; decided in [2026-12-29-terms-hub-in-the-site.md](../decisions/2026-12-29-terms-hub-in-the-site.md) |
| Any other path ending in `/` except `/` | 308 to the same path without the trailing slash, query kept (`/faq/` → `/faq`) |
| `/robots.txt` | Built per request from the `Host` header by `lib/robots.ts`: preview hosts get `Disallow: /`, and the blog host names the blog's sitemap |
| `/llms.txt` | Built by `lib/llms.ts` from the cached reading, rebuilt at most hourly; without a reading it carries the static facts and no reserve table |
| A path without a dot (`/`, `/faq`) | That page's `.html` file, with the live figures filled in when it has any |
| `*.txt` client-navigation payloads | The file, with the live reading filled in when it has one |
| Any `*.html` path, `/404`, `/_not-found`, or a missing file | `404.html` with status 404 |
| Everything else | The file from `out/` as Workers Static Assets serves it |

On blog.diversifi.tech, the Worker first maps the path to the blog's files under `/blog` (`blogFilePath`), then applies the rows above; the mapping is in "How the Worker serves the blog host" in [blog.md](blog.md).

A `HEAD` request for a file or page is answered as the matching `GET` (same status and headers, including the filled page's cache headers) with no body.

## Live figures

Every page output that depends on the reserve reading comes from the pure view functions in `lib/reserve-view.ts` (`panelView`, `rollView`, `barView`, `sectionView`, `faqView`), which the components render and the Worker also calls.

- The static build renders each view string as a token `@@r:<key>@@` (or `@@raw:<key>@@` for the FAQ's JSON-LD, which goes into a script element unescaped), and renders the elements of both first-render states, tagged `data-rm="live"` or `data-rm="unavailable"`.
- Each page passes its reading to the client components as the seed prop, which the build sets to `SEED_PLACEHOLDER` (`lib/reserve-seed.ts`).
- For a page or payload containing the placeholder, the Worker replaces it with the encoded reading (base64url of a compact JSON array, about 0.5 KB), replaces every token with `initialViewValues(seed)[key]` escaped the way React escapes text (`& < > " '`), and drops the elements tagged with the other state using HTMLRewriter.
- In the browser, `ReserveProvider` and the FAQ components decode the seed and render the same views from it, so their first render matches the HTML; the home page then re-reads the chain itself on mount, every 60 seconds and when the window regains focus, as before.
- The JavaScript bundle also contains the placeholder (as the constant that `decodeSeed` compares against), so the Worker only fills in `.html` and `.txt` responses.
- A token without a value is replaced by an empty string and logged (`reserve template tokens without a value`), which would also show up as a hydration error in the browser.

Limits:

- The rolling block number's cells are fixed to the 8-digit format (`dd,ddd,ddd`, `ROLL_DIGIT` in `components/home.tsx`), which holds until block 99,999,999.
- The template matches the hero bar's props only (`HERO_BAR` in `lib/reserve-view.ts`); a second `ReserveBar` with other props would need its own view keys.
- A new figure on a page needs a view entry, and a new element that exists in only one state needs a `data-rm` tag.

Plain version: the pages are built with blanks where the numbers go, the Worker fills the blanks with the latest reading, and the page in the browser works out the same numbers from the same reading, so nothing has to be corrected when it starts.

### The labels under the reserve bar

`barView` also gives the size of the names and percentages under the home page's bar (`labelSize`) and the length of the mark above each (`stemHeight`), from the bar's width and the smallest share; `components/ReserveBar.module.css` places them.

- A coin's percentage has its name's font size: 12px, or 11px where the narrowest segment is under 36px.
- A coin's mark and label stand under the middle of its segment, except the first coin's, which keep to the bar's left end, and the last coin's, which keep to its right end.
- Where the narrowest segment is under 52px, the labels take two rows, and the lower row's marks reach down past the upper row's text.
- The app's bar in the `v1-interface` repo is a copy of this one, so a change to these labels is made in both.

Decided in: [2026-12-26-reserve-bar-labels-like-the-app.md](../decisions/2026-12-26-reserve-bar-labels-like-the-app.md).

Plain version: each coin's name and percentage are the same size and sit under the middle of its color, on two lines where there is little room, so none covers another.

## Edge cache

`cached()` in `worker/index.ts` keeps two values, each in the isolate's memory and in the Cache API (cache `diversifi-worker`), with concurrent misses sharing one rebuild:

| Value | Lifetime | Cost per lifetime and location |
|---|---|---|
| The reserve reading (`readSeed()`: the reading, or `FALLBACK_READING` marked not live when every RPC fails) | 60 seconds | One reserve read: a block request and one multicall batch |
| The `llms.txt` body | 3600 seconds | One build from the cached reading |

A failed read is cached for the same 60 seconds, so a failing RPC is retried once a minute rather than on every request.
A deploy clears neither value, since the Cache API keys do not change between versions, so after a deploy that changes `llms.txt` the previous text is served until its hour runs out (seen after the blog's deploy on 2026-12-19).
The Cache API does nothing on `*.workers.dev`, so preview deploys there cache per isolate only.
Measured locally on 2026-11-21 with `wrangler dev`: 2,280 page requests over 125 seconds caused two reserve reads (four RPC requests).

## RPC settings

The Worker reads the chain through `lib/reserve.ts`, unchanged: the server's RPC list is `RPC_URL` (a Worker secret, read from `process.env` through `nodejs_compat`), then `NEXT_PUBLIC_RPC_URL`, then the public RPCs (publicnode, dRPC, llamarpc), each with a 4-second timeout and one retry.
The browser uses `NEXT_PUBLIC_RPC_URL`, publicnode and dRPC, inlined into the client bundle by Next.js at build time.

## Build-time settings

Next.js inlines `NEXT_PUBLIC_*` settings at build time into everything it builds; `wrangler` does not.
`scripts/write-worker-build-env.mjs` loads `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_RPC_URL` with Next.js's own loader (`@next/env`: the process environment, then the `.env*` files) and writes them to `worker/build-env.generated.ts` (git-ignored), and `worker/build-env.ts`, imported first by the Worker, applies them to `process.env` before `lib/site.ts` and `lib/reserve.ts` read them.
So the Worker always sees the values the pages were built with, and a runtime variable of the same name is overridden, as it was in the code Next.js built before.

## Headers

`worker/headers.ts` adds, to every page-like path (not under `/_next/` or `/api/`, and not ending in `.png`, `.svg`, `.ico`, `.woff2`, `.txt`, `.xml` or `.pdf`, the old middleware's matcher):

- the content security policy (own scripts, Cloudflare Web Analytics, the listed RPCs; `upgrade-insecure-requests`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin` and HSTS (two years, subdomains);
- `Link` headers to the sitemap and `llms.txt`, on the blog host to the blog's sitemap and `https://blog.diversifi.tech/llms.txt`;
- `X-Robots-Tag: noindex, nofollow` unless `X-Forwarded-Host`, or else `Host`, is the canonical host, its `www.` form or its `blog.` form (`isProdHost` in `lib/site.ts`).

Cache headers, matching what OpenNext sent:

| Response | `Cache-Control` |
|---|---|
| `/` and `/faq` (and their payloads) | `s-maxage=<seconds left on the cached reading>, stale-while-revalidate=2592000` |
| Blog pages, the feed and the blog's sitemap | as Workers Static Assets sends them (below), so a new post or a correction is seen at once |
| `/llms.txt` | `s-maxage=<seconds left on the cached body>, stale-while-revalidate=2592000` |
| `/robots.txt` | `public, max-age=3600` |
| Any 404 | `private, no-cache, no-store, max-age=0, must-revalidate` |
| Other files | as Workers Static Assets sends them (`public, max-age=0, must-revalidate` with an ETag) |

## Local preview

`npm run preview` builds and serves the site with `wrangler dev`, the real `workerd` runtime, with secrets from `.dev.vars`.
It passes `--infer-origin-from-routes=false`: with custom domains listed in `wrangler.jsonc`, `wrangler dev` would otherwise rewrite every request's host to `diversifi.tech`, so `localhost` would be treated as the production host.
`npm run dev` runs `next dev` for editing: the pages read the chain on the server there (`pageSeed`), but nothing from the Worker runs, so there are no security headers, no `robots.txt` and no `llms.txt`.

## Icons

| File | What it is | Who asks for it |
|---|---|---|
| `app/favicon.ico` | The ring mark on a dark rounded square, as PNG pictures of 16, 32, 48 and 256 pixels | Direct requests for `/favicon.ico`, and browsers that show no SVG icons; Next.js links it on every page, before the SVG and with a content hash after the `?` |
| `public/favicon.svg` | The same drawing as an SVG | Chrome, for its tabs, although the `.ico` is linked first (seen on 2026-12-28); linked by `icons` in `app/layout.tsx` |
| `public/app-icon-512.png` | The ring mark on a dark square | Apple devices that put the site on their home screen; linked by `icons` in `app/layout.tsx` |

`public/favicon.svg` has the same drawing as the app's icon, the file of the same name in the `v1-interface` repo: a square in `#0D0E10` with corners rounded by 22% of its width, and the mark of `public/diversifi-mark-dark.svg` at 88% in its middle.
The dark square keeps the off-white ring readable on a light browser tab, where the ring alone has a contrast of about 1.2 to 1.
To change the icon, change that SVG, draw it again at each of the four sizes and put the pictures into one `.ico` file; nothing in the build draws it.
Until 2026-12-28 the `.ico` was the triangle that a new Next.js project starts with, and the SVG icon was `public/diversifi-mark-dark.svg`, the ring alone, which no page links now.

Plain version: whichever icon a browser takes for its tab, it gets DiversiFi's ring on a dark square, the same as the app's icon, so the ring shows on light and dark tabs.

## End-to-end tests

`npm run test:e2e` runs the test files in `e2e/` one at a time, because each builds the site into the same `out/`.
`e2e/served-site.mjs` holds what they share: the build, and the built site served by the real Worker under `wrangler dev`.

`e2e/browser.mjs` opens pages in a Chromium that is already on the computer, for tests of how a page is laid out: the newest `chromium-headless-shell` that Playwright downloaded for this user, or else an installed Chrome.
Set `CHROMIUM_PATH` to use another one.
Decided in: [2026-12-26-browser-tests-without-a-package.md](../decisions/2026-12-26-browser-tests-without-a-package.md).

- `e2e/site.test.mjs` reads a normal build as diversifi.tech: `/terms` leads to the General Terms in the app, the footer's terms entry opens `/legal`, which links every document in its category, and the home page, the FAQ and `llms.txt` offer no minting.
  It also opens the home page in Chromium in windows 320, 390, 1024 and 1440 pixels wide, and checks that under the reserve bar every percentage has its name's font size and no name, percentage or mark touches another.
  In the same Chromium it draws `/favicon.ico` and every tab icon that the home page and the blog link, and checks that each is the ring mark on its dark square (see "Icons").
- `e2e/blog.test.mjs` covers the blog (see "End-to-end test" in [blog.md](blog.md)).

## Cutover runbook

This runbook was run on 2026-11-23, and since then diversifi.tech and www.diversifi.tech are served by the `diversifi` worker as Worker custom domains.
They were attached by hand; since the blog was added they are also listed in `wrangler.jsonc` with blog.diversifi.tech (see "Custom domain" in [blog.md](blog.md)).
Before that, they were served by the old Cloudflare Pages project `diversifi-landing`.
The runbook stays here as the record of how the switch was made, and the "Rollback" below undoes it.
The worker also answers at https://diversifi.bravo-labs-admin.workers.dev, which sends `X-Robots-Tag: noindex, nofollow` because it is not the production host (see "Headers").
Everything below is in the Bravo Labs Admin Cloudflare account (`8a77f361840c0e6dda6cae6a3002514c`), in the diversifi.tech zone.

Prepared beforehand: the zone has a single redirect rule, ref `www_to_apex`, which sends www.diversifi.tech to https://diversifi.tech with the same path, as a 301 that keeps the query string.
It was created disabled and is enabled in step 5.

Steps, in order:

1. Note the two CNAME records `diversifi.tech` and `www.diversifi.tech`, both pointing to `diversifi-landing.pages.dev` and proxied.
   The rollback needs them.
2. Remove both hostnames from the custom domains of the Pages project `diversifi-landing`.
3. Delete the two CNAME records.
   A Worker custom domain creates and owns its own DNS record, so the old records have to be gone before step 4.
4. Attach both hostnames as Worker custom domains of `diversifi`.
5. Enable the `www_to_apex` redirect rule.
6. Run the "Go-live checks" below on the real domain.

Rehearsed on 2026-11-22 on a throwaway host, `rehearsal.diversifi.tech`, set up exactly like production with the old Pages site behind it; the host was removed afterwards.
Measured in the rehearsal:

- the API calls for the steps took about 1.7 s in total;
- a probe sending a request twice a second saw zero failed requests;
- the old site answered until about 1.5 s in, and the new one from about 2.5 s.

The run on 2026-11-23:

- Before it, the worker's production version was rebuilt from `main` at `0911f76` by a production build on Workers Builds, started by hand because pushes to this repo started no builds then.
  That build carries the dedicated "DiversiFi Landing Site" Alchemy app key in `NEXT_PUBLIC_RPC_URL`.
- The two CNAME records were as step 1 describes, both `diversifi-landing.pages.dev` and proxied.
- Steps 2 to 5 were run: both hostnames removed from the Pages project, both CNAME records deleted, both hostnames attached as Worker custom domains of `diversifi`, and `www_to_apex` enabled.
- Every one of the "Go-live checks" passed on https://diversifi.tech, including the www redirect.

Plain version: the switch took the two addresses away from the old site, deleted the old address records, and gave the addresses to the new site.
In the practice run on a spare address, the steps took under two seconds, the new site answered within three seconds, and no visitor request failed.
On 2026-11-23 the same steps were done on the real addresses, right after a fresh build of the new site, and every check passed.

## Rollback

There are two ways back, and the first one is preferred.

- **For a problem in the new site's code:** roll the worker back to its previous version, in the Workers dashboard (`diversifi`, Deployments) or with `npx wrangler rollback`.
  That is instant and keeps the custom domains on the worker, so a version from before the blog serves the main site's pages at blog.diversifi.tech, with `X-Robots-Tag: noindex, nofollow` and a `robots.txt` that disallows everything.
  Fixing forward by merging to `main`, which starts a new production build, also works.
- **To go back to the old site:**
  1. Detach both hostnames from the worker's custom domains.
  2. Restore the two CNAME records noted in step 1 of the "Cutover runbook" (`diversifi-landing.pages.dev`, proxied).
  3. Re-add both hostnames to the custom domains of the Pages project `diversifi-landing`.
  4. On `main`, remove `diversifi.tech` and `www.diversifi.tech` from `routes` in `wrangler.jsonc`, keeping `blog.diversifi.tech`, and start no production build until that change is merged.
     Workers Builds runs `wrangler deploy` without a terminal, and in that mode wrangler attaches every listed domain and replaces its DNS records without asking, so the next production deploy would take both hostnames back from Pages.

  The rehearsal measured about 60 s of HTTP 522 errors while Pages re-validated the domain.
  So this is a last resort; fixing forward or rolling back the worker version is preferred.
  It works only while the Pages project `diversifi-landing` exists; it and the old repo `DiversiFi-Protocol/diversifi-landing-old` are kept for this until they are deleted and archived (see "Go-live checklist" in [HANDOVER.md](../../HANDOVER.md)).

Plain version: if the new site has a bug, switch the worker back to its last good version, which takes effect at once.
Moving the domain back to the old site also works while the old site is still kept, but the site is down for about a minute while that happens.
After that move, the two addresses must come out of the worker's settings file too, or the next update of the new site takes them back.

## Go-live checks

These checks were run on https://diversifi.tech right after the cutover on 2026-11-23, and all of them passed.
At that time `/terms` was a page of this site: it answered 200, and the trailing-slash check used `/terms/`.
Before that, all of them passed on rehearsal.diversifi.tech on 2026-11-22, except the last row, which the rehearsal had no www host for.

| Check | Expected |
|---|---|
| `/`, `/faq`, `/legal`, `/docs/whitepaper.pdf`, `/docs/diversifi-audit.pdf` | 200 |
| `/faq/` | 308 to `/faq` |
| `/terms` and `/terms/` | 302 to `https://app.diversifi.tech/terms/GeneralTerms` |
| `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/og-1200x630.png`, `/favicon.ico` | 200 |
| A path that does not exist, and `/api/subscribe` | 404 |
| `http://diversifi.tech/` | 301 to `https://diversifi.tech/` |
| A TLS 1.1 connection (`curl --tlsv1.1 --tls-max 1.1`) | Refused |
| Security headers on a page (see "Headers") | All present: the content security policy, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Strict-Transport-Security` |
| `X-Robots-Tag` | **Absent** on the real domain. The rehearsal host correctly sent it, because it is not the production host. |
| The page HTML, fetched with `Accept: text/html` as a browser sends it | Contains the Cloudflare Web Analytics beacon, which Cloudflare injects when the `Accept` header names `text/html` or is missing, whatever the `User-Agent`; a plain `curl`, which sends `Accept: */*`, gets the HTML without it |
| `/` and `/llms.txt` | Show live reserve figures |
| The certificate | Issued by Google Trust Services |
| `https://www.diversifi.tech/faq?x=1` | 301 to `https://diversifi.tech/faq?x=1` (the `www_to_apex` rule) |

## Before-and-after comparison (2026-11-21)

The switch from OpenNext was checked by recording the old site (main at `9945262`, `opennextjs-cloudflare preview`) and the new one (`wrangler dev`) with the same scripts:

- every route (25 paths, including every file in `public/`) and five host variants: status, content type, every header except framework-internal ones, and the page text with figures masked: identical;
- what a crawler and a browser get when every RPC fails (DNS blocked for the server and the browser): identical text and pixel-identical screenshots;
- screenshots at 1440 px and 375 px of `/`, `/faq` and `/terms`: pixel-identical except the figures' values and times;
- the browser console: no errors and no hydration warnings (a deliberately altered figure produced React error 418, confirming the check works);
- the browser's refresh on load, every 60 seconds and on focus, client-side navigation, and the Web Analytics beacon under the CSP: unchanged.

Intended differences: the framework-internal headers (`x-nextjs-*`, `x-opennext-*`, `x-powered-by`, Next.js's `Vary`) are gone; pages with live figures carry no ETag; the client-navigation payloads are static `*.txt` files instead of server-rendered `?_rsc` responses; and the figures are never older than 60 seconds, where OpenNext's stale-while-revalidate served a page up to about 100 seconds old once before regenerating it.
