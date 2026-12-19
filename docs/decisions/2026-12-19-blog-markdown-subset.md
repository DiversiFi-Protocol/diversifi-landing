# Blog posts are a strict Markdown subset rendered by our own code

- **Status:** decided.
- **Decided by:** the agent that built the blog, on 2026-12-19, choosing between the two options the approved plan allowed ("one small pinned and audited Markdown library, or a restricted subset with no dependency; raw HTML not allowed"); open to review in the pull request that adds the blog.

## Question

How should the blog turn its Markdown posts into HTML, and read their front matter?

## Context

Posts are written by people at DiversiFi and published under the company's name, and the most important ones are press releases, which journalists quote.
The site has six runtime and build dependencies, each pinned and audited (see [docs/reference/dependencies.md](../reference/dependencies.md)), and the project's dependency rules prefer a small piece of our own code over a new package.
Press releases use a small part of Markdown: paragraphs, a few headings, lists, links, emphasis, and now and then a quote or an image.

## Decision

The blog renders posts with its own restricted Markdown renderer (`lib/blog/markdown.ts`) and reads front matter with its own strict parser (`lib/blog/posts.ts`), with no new dependency.
Everything in a post is escaped unless it is part of a supported construct, raw HTML is refused, and anything outside the subset stops the build with the file and line, instead of being rendered one way or another.
Links must be full addresses, and images must be files in `public/`.
The subset and the front matter format are in "Markdown" and "Writing a post" in [docs/reference/blog.md](../reference/blog.md).

## Reasoning

- No new package to pin, audit and keep up to date, and nothing from outside the repository runs during the build.
- A post can never carry HTML or script of its own, because the renderer builds every tag itself; that keeps the content security policy's protection intact without trusting a library's sanitizer.
- Refusing what it does not support means the author sees a build error, not a page that looks different from their preview; for a press release, a silent difference is worse than a stopped build.
- The cost is a few hundred lines of code, which the end-to-end test exercises through real builds and the running Worker.

## Alternatives considered

- **A Markdown library** (such as `marked` or `markdown-it`), pinned and audited: ruled out; a full CommonMark renderer with raw HTML support that would have to be turned off and trusted, for a subset this small.
- **A YAML library for the front matter:** ruled out; eight flat text fields need no YAML, and a strict parser can name each mistake.
- **Allowing raw HTML in posts:** ruled out by the approved plan.
- **Allowing root-relative links such as `/faq`:** ruled out; the same post is served at `blog.diversifi.tech/<slug>` and, on preview hosts, at `/blog/<slug>`, so such a link would point at different pages.

## Consequences

- An author who needs a construct outside the subset, such as a table, has to ask for it to be added to the renderer.
- Every problem in every post is reported in one build, so a broken post cannot reach production.

## Plain version

The blog turns posts into web pages with a short piece of code written for this site, instead of adding someone else's package.
It accepts only the simple formatting that posts need, and if a post uses anything else, the site refuses to build and says exactly which line is wrong.
That way nothing unexpected can appear on a press release page.
