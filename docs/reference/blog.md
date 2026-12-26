# Blog: blog.diversifi.tech

This file owns the blog: how a post is written and published, the Markdown the blog accepts, the blog's pages and their metadata, the RSS feed and the sitemap, how the Worker serves the blog host and redirects `diversifi.tech/blog`, the blog's custom domain and its go-live checks, and the blog's end-to-end test.
Plain version: this explains how to put a post or a press release on blog.diversifi.tech, what the build checks, and how the address reaches the pages.

Decided in: [2026-12-19-blog-in-the-site.md](../decisions/2026-12-19-blog-in-the-site.md) and [2026-12-19-blog-markdown-subset.md](../decisions/2026-12-19-blog-markdown-subset.md).

## Addresses

The blog is built with the rest of the site, under `/blog` in the static export, and served at the root of its own host.

| Address | What it is | Built from |
|---|---|---|
| `https://blog.diversifi.tech/` | The index: every post, newest first | `app/blog/[[...slug]]/page.tsx` |
| `https://blog.diversifi.tech/press-releases` | Press releases only | `app/blog/press-releases/page.tsx` |
| `https://blog.diversifi.tech/posts` | Ordinary posts only | `app/blog/posts/page.tsx` |
| `https://blog.diversifi.tech/<slug>` | One post | `content/blog/<slug>.md`, through `app/blog/[[...slug]]/page.tsx` |
| `https://blog.diversifi.tech/feed.xml` | The RSS feed | `app/blog/feed.xml/route.ts` |
| `https://blog.diversifi.tech/sitemap.xml` | The blog's sitemap | `app/blog/sitemap.xml/route.ts` |
| `https://diversifi.tech/blog` and anything under it | A 301 redirect to the same path on the blog host | `worker/index.ts` |

A post's address is its canonical address and the one the press release workflow publishes, so a published post's slug never changes.
The index and the posts share one route because Next.js refuses an empty `generateStaticParams` under `output: 'export'`, and the blog has no posts until the first one is published; the index is always generated, so a build with no posts passes and the index says "No posts yet."

## Writing a post

A post is one file, `content/blog/<slug>.md`: a front matter block between two `---` lines, then the text in Markdown.
`content/blog/README.md` is skipped; any other file in that folder that is not a `.md` file stops the build.

```markdown
---
title: "DiversiFi announces something"
slug: diversifi-announces-something
date: 2026-12-19
kind: press-release
summary: "One or two sentences, shown on the index, in search results, in link previews and in the feed."
dateline: NEW YORK
media_contact_name: A Person
media_contact_email: press@diversifi.tech
---

The first paragraph of the release.
```

| Field | Needed | What it holds |
|---|---|---|
| `title` | Always | The headline, shown as the page's heading and title |
| `slug` | Always | Lowercase words joined by hyphens, starting with a letter; must equal the file name; `press-releases` and `posts` are taken |
| `date` | Always | The publication date, `YYYY-MM-DD`, a real calendar date |
| `kind` | Always | `press-release` or `post` |
| `summary` | Always | One or two sentences; not shown on the post page itself |
| `dateline` | Press releases | The city, written as it should appear (`NEW YORK`); the page adds the date |
| `media_contact_name`, `media_contact_email` | Press releases | Both or neither; a post may carry a media contact too |

Each value is plain text, or in `"double quotes"` (with JSON escapes such as `\"`) or `'single quotes'` (with `''` for a quote).
Quotes are needed when a value starts with one of `- ? : , [ ] { } # & * ! | > ' " % @` or a backtick, contains `: ` or ` #`, or ends with `:`; the build says so when they are missing.
Lines starting with `#` inside the block are comments.

The build (`lib/blog/posts.ts`) reads every post and checks all of them before stopping, so one run of `npm run build` lists every problem in every post as `content/blog/<file>:<line>: <what is wrong>`.
It refuses an unknown field, a field set twice, a missing required field, a press release without its dateline or media contact, a slug that does not match its file name, a date that is not a real date, a malformed email address, control characters, an empty body, and any Markdown outside the subset below.

To publish:

1. Add `content/blog/<slug>.md`, and any image to `public/blog/`.
2. Run `npm run preview` and open `http://localhost:8787/blog/<slug>` to read the post as it will look.
   Local and preview hosts serve the blog under `/blog`; links on the page point at blog.diversifi.tech.
3. Open a pull request; once it merges, the production build publishes it (pushes start no builds at the moment, see "Stack" in [HANDOVER.md](../../HANDOVER.md)).

A correction edits the post in place and adds a dated note at the end of its text, such as `## Correction, December 20, 2026`; the `date` stays the original publication date.

## Markdown

Posts use a restricted subset of CommonMark, rendered by the blog's own code (`lib/blog/markdown.ts`) with no dependency.
Every character of a post is escaped unless it is part of a construct below, so a post cannot carry HTML of its own, and anything outside the subset stops the build with the line it is on, instead of rendering in a way the author did not expect.

Supported:

- paragraphs (lines run together; a line ending in `\` is a line break);
- headings `##`, `###` and `####` (the title comes from the front matter, so `#` is refused);
- bulleted (`-`, `*`, `+`) and numbered (`1.`) lists, one level deep;
- `>` quotes holding plain paragraphs;
- code fences (```` ``` ````, with an optional language name) and `` `inline code` ``;
- `---` rules;
- `*emphasis*`, `_emphasis_`, `**strong**`;
- links `[text](https://...)` and `[text](mailto:...)`, autolinks `<https://...>`, and bare `https://` addresses and email addresses, which become links;
- images `![what the image shows](/blog/picture.png)`: the alt text is required, and the file must exist in `public/`;
- `\` before any punctuation character, which keeps it as text.

Refused, each with its own message: raw HTML, HTML entities, `#` headings and headings below `####`, a lone `###` (a press release page adds its end mark itself), underlined headings, indented code, nested lists, nested quotes, tables, a code fence that never closes, a link inside a link, and links that are not full addresses.
Links must be full addresses because a post is served at `blog.diversifi.tech/<slug>` but, on preview hosts, at `/blog/<slug>`, so a path such as `/faq` would point at a different page on each; write `https://diversifi.tech/faq`.
Images keep their paths as written on the page, since every host serves the files from `public/` at the same path, and get full blog-host addresses in the feed.

## Pages and metadata

The pages are plain links throughout (`app/blog/blog-shell.tsx`), with full addresses: on the blog host, `/` is the blog and not the home page, and plain links need none of the client-navigation payloads, which the Worker does not map for that host.
The index and the two kind pages show each post's kind, date, title and summary, newest first (posts of the same day by slug).

A post page shows the kind and date above the title, then the text.
A press release's text opens with its dateline in bold, `NEW YORK, December 19, 2026 - `, and ends with the `###` end mark (read by screen readers as "End of press release") and a "Media contact" block with the name and a mailto link.

Every blog page carries:

- a canonical link to its blog.diversifi.tech address;
- Open Graph and X card tags, with the site's social card image; posts are `og:type` `article` with `article:published_time` and `article:section`;
- a link to the RSS feed (`<link rel="alternate" type="application/rss+xml">`);
- the root layout's Organization and WebSite data.

A post page also carries schema.org `NewsArticle` data: headline, description, `datePublished`, URL, section, image, the full dateline for a press release, DiversiFi as author and publisher, and the blog as the `Blog` it is part of.
The JSON is escaped (`<`, `>`, `&`, U+2028 and U+2029 as `\u` escapes) so no text in a post can end its script element.

## Feed and sitemap

`/feed.xml` is RSS 2.0 (`lib/blog/feed.ts`): the blog's title, address and description, an `atom:link rel="self"`, and per post the title, link, permanent `guid`, `pubDate`, kind as `category`, the summary as `description`, and the whole text as `content:encoded`.
`lastBuildDate` is the newest post's date, so the feed changes only when a post does.
The Worker serves it as `application/rss+xml; charset=utf-8`.

`/sitemap.xml` lists the index, the two kind pages and every post; a post's `lastmod` is its date, and a list page's is the date of its newest post.
On the blog host, `robots.txt` names this sitemap, and page responses carry `Link` headers to it and to `llms.txt`.
`llms.txt`, the same on both hosts, links the blog, the press releases and the feed.

## How the Worker serves the blog host

The Worker (`worker/index.ts`) tells the hosts apart by the `Host` header (`isSiteHost` and `isBlogHost` in `lib/site.ts`, both derived from `NEXT_PUBLIC_SITE_URL`):

| Host | Path | Served from |
|---|---|---|
| diversifi.tech, www.diversifi.tech | `/blog`, `/blog/<anything>` | 301 to `https://blog.diversifi.tech/<anything>`, query kept, trailing slash dropped, in one redirect |
| blog.diversifi.tech | `/` | `out/blog.html` |
| blog.diversifi.tech | `/feed.xml`, `/sitemap.xml` | `out/blog/feed.xml`, `out/blog/sitemap.xml` |
| blog.diversifi.tech | A path without a dot (`/<slug>`, `/press-releases`) | `out/blog/<path>.html`, or the 404 page |
| blog.diversifi.tech | `/robots.txt`, `/llms.txt` | Built per host, as for the main site |
| blog.diversifi.tech | Any other file (`/_next/...`, images) | The same file the main site serves |
| Any other host (workers.dev, preview URLs, localhost) | `/blog`, `/blog/<anything>` | Served as ordinary pages, with `X-Robots-Tag: noindex, nofollow` |

So `blog.diversifi.tech/faq` is a 404: the main site's pages stay on the main host.
The trailing-slash rule, the security headers and the 404 page are the same as on the main host (see "Requests" and "Headers" in [serving.md](serving.md)).
Blog pages and the feed keep the assets' revalidating cache headers (`public, max-age=0, must-revalidate` with an ETag), not the year-long `s-maxage` of `/terms`: a new post changes the index and the feed, and a correction must reach readers.

## Custom domain

`wrangler.jsonc` lists the worker's custom domains: `diversifi.tech`, `www.diversifi.tech` and `blog.diversifi.tech`.
`wrangler deploy` sends that list as the worker's whole set of custom domains, so a domain missing from it could be detached at the next deploy; the two older domains, attached by hand at the cutover, are listed for that reason.
Listing routes would also turn the workers.dev address and preview URLs off, so `workers_dev` and `preview_urls` are set to `true`.
Because of the routes, `wrangler dev` would rewrite every local request's host to `diversifi.tech`; `npm run preview` and the end-to-end test pass `--infer-origin-from-routes=false` so each request keeps its own `Host` header.

The production deploy of 2026-12-19, the first after this config merged, attached blog.diversifi.tech and created its DNS record.
The name had no DNS record of any kind before, so nothing was replaced, and the Workers Builds token was allowed to create the record, so nothing was attached by hand.
Workers Builds runs wrangler without a terminal, so wrangler does not ask before it replaces an existing DNS record for a listed domain; before a new custom domain is added to `routes`, make sure its name has no DNS record that must be kept.

Blog go-live checks, on the real hosts:

| Check | Expected |
|---|---|
| `https://blog.diversifi.tech/`, `/press-releases`, `/posts`, `/feed.xml`, `/sitemap.xml`, `/robots.txt` | 200, with no `X-Robots-Tag` |
| `https://blog.diversifi.tech/robots.txt` | `Sitemap: https://blog.diversifi.tech/sitemap.xml` |
| `https://blog.diversifi.tech/no-such-post` and `https://blog.diversifi.tech/faq` | 404 |
| `https://diversifi.tech/blog/x?y=1` | 301 to `https://blog.diversifi.tech/x?y=1` |
| `https://diversifi.tech/`, `/faq`, `/terms` | Still 200, as in "Go-live checks" in [serving.md](serving.md) |
| `https://diversifi.bravo-labs-admin.workers.dev/` | Still answers, with `X-Robots-Tag` |
| The certificate for blog.diversifi.tech | Valid, issued for the host |

The run on 2026-12-19:

- The production build of `main` at `24b329e` ran on the "Deploy default branch" trigger, started by hand (see "Stack" in [HANDOVER.md](../../HANDOVER.md)), and its `wrangler deploy` listed workers.dev and all three custom domains.
- Every check above passed within three minutes of the deploy.
  For the first minute, one resolver still answered "no such name" for blog.diversifi.tech from before the record existed.
- The certificate served for blog.diversifi.tech is the zone's Google Trust Services certificate for `diversifi.tech` and `*.diversifi.tech`.
- Every one of the "Go-live checks" in [serving.md](serving.md) still passed on https://diversifi.tech.
  Read through the version preview addresses of the old and the new version, the main site's pages, `robots.txt`, `sitemap.xml`, 404 page and files had the same status, headers and text, apart from the live figures.
- `llms.txt` on the real hosts kept its text from before the deploy, without the blog links, until its cached copy ran out up to an hour later (see "Edge cache" in [serving.md](serving.md)); the new version's own preview address served the blog links at once.

Plain version: on 2026-12-19 the site was rebuilt from `main` and the blog address was switched on.
Every blog check passed a few minutes later, and the main site answered exactly as it did before.

## End-to-end test

`npm run test:e2e` runs `e2e/blog.test.mjs` with Node's built-in test runner, beside the main site's test (see "End-to-end tests" in [serving.md](serving.md)).
It builds the site four times and serves it with the real Worker under `wrangler dev`, in under a minute:

1. a build with the broken posts in `e2e/fixtures/blog-invalid/` must fail and name each problem with its file and line;
2. a build with an empty posts folder must pass, with "No posts yet." and an empty feed;
3. a build with the two test posts in `e2e/fixtures/blog/`, with `NEXT_PUBLIC_SITE_URL=http://diversifi.localhost:<port>`, so the blog host is `blog.diversifi.localhost:<port>`, is read through the Worker as the blog host, the main host and a preview host: the index, a press release, a post, the kind pages, the feed, the sitemap, `robots.txt`, `llms.txt`, the redirects, 404s, a shared image and a `HEAD` request;
4. a plain `npm run build` at the end leaves `out/` and the Worker's build settings as a normal build makes them.

`BLOG_CONTENT_DIR` points the build at another posts folder; the test uses it for its fixtures, and nothing else should set it.
