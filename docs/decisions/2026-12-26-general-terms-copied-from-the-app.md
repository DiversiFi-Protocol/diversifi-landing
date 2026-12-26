# The site's terms page is a copy of the app's General Terms

- **Status:** decided.
- **Decided by:** the project owner asked on 2026-12-26 for the old terms on diversifi.tech to be replaced.
  Showing a copy, rather than sending visitors to the app's page, was chosen by the implementing agent.

## Question

diversifi.tech/terms still showed the September 2025 terms after the app published the December 2026 General Terms.
Should the page carry the new text itself, or send visitors to the app's copy?

## Context

The app publishes the General Terms at `https://app.diversifi.tech/terms/GeneralTerms`, from `src/pages/Terms/GeneralTermsPage.tsx` in the `v1-interface` repo.
Their first sentence names https://diversifi.tech as the website they govern.
The app's Worker sends every visitor from a country on its blocked list, the United States among them, to a "Blocked" page, whatever address they open.
diversifi.tech blocks no country.

## Decision

`/terms` carries the app's General Terms word for word, in this site's own layout.
The text is in `app/terms/content.json`.
The DFiUSD Terms, the DFiUSD Mint User Agreement and the USD Prime Vault terms stay only in the app, and the page links them there.

## Reasoning

The terms govern this website, so everyone who can open the website has to be able to read them.
A redirect or a bare link to the app would show a visitor from a blocked country no terms at all.
The product terms are different: they cover products that are used only through the app.

## Alternatives considered

- **Redirect `/terms` to the app's page, or replace it with a link.**
  It would leave one copy of the text and nothing to keep in step.
  Ruled out because visitors from the countries the app blocks could not read the terms of the site they are on.
- **Copy the product terms too.**
  Ruled out: more text to keep in step, for products nobody can use from this site.

## Consequences

- The text lives in two repos: a change to the app's General Terms must be made in `app/terms/content.json` in the same piece of work.
- A visitor from a blocked country can read the General Terms here, but the links to the product terms lead them to the app's "Blocked" page.

## Plain version

The terms on this site are now the same words as the terms in the app.
They are shown here, not only linked, because the app turns away people from some countries and this site does not.
Whoever changes the terms in the app has to change them here too.
