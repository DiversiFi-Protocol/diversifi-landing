# One terms entry in the footer, opening a terms page

- **Status:** decided.
- **Decided by:** the project owner, who asked on 2026-12-29 for all the terms, licensing and agreements to sit under one entry in the footer, which opens a page that sorts them into their categories.

## Question

The footer listed "terms of service" as its own link.
Where should the terms and agreements be found, and how many clicks does a visitor need?

## Context

The app keeps the only copy of the General Terms (see [2026-12-26-terms-only-in-the-app.md](2026-12-26-terms-only-in-the-app.md)).
The site holds no other terms, licence or agreement text, so the page has one category today.

## Decision

- The footer has one terms entry, "terms and legal", on the home page, the FAQ and the blog.
- It opens `/legal` on diversifi.tech, a page that lists the terms by category and links each one to where its text is kept.
  Today that is the General Terms in the app (`TERMS_URL` in `lib/coins.ts`).
- `/legal` is in the sitemap.
- `/terms` and `/terms/` still send visitors straight to the app, as decided on 2026-12-26.

## Reasoning

The owner asked for one place in the footer that gathers every terms, licensing and agreement link, so a visitor sees one entry and then chooses the kind they want.
A category page is the place where later terms (licensing, agreements) can be added as sections without changing the footer again.

## Alternatives considered

- **Keep the footer link straight to the app's General Terms.**
  Ruled out by the owner's request: it does not gather the terms into one entry for later categories.
- **Make `/terms` the category page.**
  Ruled out for now: it would turn a link that has been a redirect to the app since 2026-12-26 into a page on this site, and would change every old link's destination.
  `/legal` keeps the redirect as it is.

## Consequences

- A change to the terms in the app still needs no change here.
- The page is one extra click for a visitor who wants the General Terms, which the 2026-12-26 record already named as a cost.
- A visitor from a country the app blocks still cannot read the terms from this site, as before.
- Each new kind of terms (for example licensing or agreements) is one new section on `/legal`, linking to where its text lives, and needs its own decision if the text moves onto this site.

## Plain version

The footer has one link for terms.
It opens a page that lists each kind of terms.
Each one opens where its words are kept.
