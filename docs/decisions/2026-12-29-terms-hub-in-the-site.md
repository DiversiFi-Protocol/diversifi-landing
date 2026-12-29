# One footer entry opens a page of every legal document

- **Status:** decided.
- **Decided by:** the project owner, who asked on 2026-12-29 for all the terms, licensing and agreements to sit under one entry in the footer that leads to their categories.
  The address, the category names and the order were chosen by the implementing agent.

## Question

The footer linked only the General Terms.
How does a visitor find the other terms, the agreements and the licenses?

## Context

The app publishes five documents: the General Terms, the USD Prime Terms, the DFiUSD Terms, the Mint User Agreement and the Privacy Notice.
The public `v1-contracts` repository holds the license of the V1 contracts, the Business Source License 1.1.

## Decision

- The footer has one entry, "terms and legal", on the home page, the FAQ and the blog.
- It opens `/legal`, which sorts the documents into terms, agreements, privacy and licensing, and links each one to where its text is kept.
- `lib/legal.ts` holds the list, and `/legal` is in the sitemap.
- Only documents that are already public are listed.
- `/terms` and `/terms/` still lead to the General Terms in the app, as decided in [2026-12-26-terms-only-in-the-app.md](2026-12-26-terms-only-in-the-app.md).

## Alternatives considered

- **Link the footer to the app's own `/terms` list.**
  Ruled out: it has no categories and no licenses, and visitors from the countries the app blocks cannot open it.
- **Make `/terms` on this site the category page.**
  Ruled out: old links to `/terms` mean the General Terms, and would stop leading to them.
- **Link the DFiUSD Terms and the Mint User Agreement on the documentation site.**
  Ruled out: they are second copies, and the app holds the text that applies.

## Consequences

- The General Terms are one click further away than before.
- A document that is published, moved or withdrawn needs a change to `lib/legal.ts`.
- A visitor from a country the app blocks can see which documents exist and read the license, but still cannot open the documents in the app.

## Plain version

The footer has one link for everything legal.
It opens a page that lists the documents by kind.
Each one opens where its words are kept.
