# The blog is part of the site, at blog.diversifi.tech

- **Status:** decided.
- **Decided by:** Stephen, on 2026-12-19, approving the plan for the blog (platform: in the DiversiFi site; host name: blog.diversifi.tech).

## Question

Where should DiversiFi publish its blog, and with it the canonical copy of each press release?

## Context

DiversiFi needed one official place for its press releases: the full text, the dateline, the media contact and any later correction, at an address that does not change.
The press release workflow in the marketing materials repository already names `https://blog.diversifi.tech/<slug>` as that address.
The site is a static export served by a hand-written Cloudflare Worker (see [2026-11-21-drop-opennext.md](2026-11-21-drop-opennext.md)), and it has no email sign-up (see [2026-11-21-no-email-sign-up.md](2026-11-21-no-email-sign-up.md)).

## Decision

Build the blog into this site: posts are Markdown files in the repository, built into the same static export under `/blog`, and the same Worker serves them at the root of blog.diversifi.tech.
The blog has an index, a page per post with a press release label, a filter by kind, an RSS feed and its own sitemap, with Open Graph tags and NewsArticle data on every post.
`diversifi.tech/blog` and everything under it redirect to the blog host.
There is no email sign-up; readers follow the blog through its RSS feed.

## Reasoning

- One codebase, one deploy and one set of security headers: the blog gets the site's content security policy, HSTS and noindex handling for preview hosts with no new service.
- Posts live in git, so every press release and every correction is reviewed in a pull request and its history is kept.
- The address is ours: the canonical URL depends on no outside platform staying in business or keeping its URL scheme.
- The cost is a small amount of new code in the site, which the end-to-end test covers (see "End-to-end test" in [docs/reference/blog.md](../reference/blog.md)).

## Alternatives considered

- **Substack on a custom domain** (about $50 once): ruled out.
  It gives less control over the page, its metadata and its headers, puts the canonical copy on an outside platform, and its main draw, email delivery, is the email sign-up the site already ruled out.
- **A path on the main host, diversifi.tech/blog:** not chosen; the press release workflow and the approved plan name the blog host, and the path now redirects there.

## Consequences

- Publishing a post means merging a pull request and running a production build (pushes start no builds at the moment; see "Stack" in [HANDOVER.md](../../HANDOVER.md)).
- The worker gains a third custom domain, blog.diversifi.tech, listed in `wrangler.jsonc` with the other two (see "Custom domain" in [docs/reference/blog.md](../reference/blog.md)).
- The site still collects no email addresses.

## Plain version

DiversiFi's blog and its official press releases are part of the diversifi.tech website, shown at blog.diversifi.tech.
Each post is a text file in the website's code, so every post and every fix to a post is checked before it goes live.
Stephen picked this over Substack, which would have cost a little and put the official copies on someone else's website.
