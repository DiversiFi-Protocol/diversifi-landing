# The terms live only in the app

- **Status:** decided.
- **Decided by:** the project owner, who asked on 2026-12-26 for the old terms on diversifi.tech to be replaced, and approved the same day that this site links to the app's copy instead of keeping its own.
  The temporary redirect was chosen by the implementing agent.
- **Changed in part:** on 2026-12-29 the footer's terms link moved to a terms page, `/legal`, that links to the app's copy; see [2026-12-29-terms-hub-in-the-site.md](2026-12-29-terms-hub-in-the-site.md).
  The rest of this record still holds.

## Question

diversifi.tech/terms still showed the September 2025 terms after the app published the December 2026 General Terms.
Should the page carry the new text itself, or send visitors to the app's copy?

## Context

The app publishes the General Terms at `https://app.diversifi.tech/terms/GeneralTerms`, from `src/pages/Terms/GeneralTermsPage.tsx` in the `v1-interface` repo.
Their first sentence names https://diversifi.tech as the website they govern.
The app's Worker turns away every visitor from a country on its blocked list, the United States among them, whatever address they open.
diversifi.tech blocks no country.

## Decision

- This site holds no terms text.
- The footer's terms entry on the home page, the FAQ and the blog opens `/legal`, which links to the app's General Terms (`TERMS_URL` in `lib/coins.ts`); the link in `llms.txt` goes there directly.
- The Worker answers `/terms` and `/terms/` with a 302 to the same address, so old links keep working.
- `/terms` is no longer in the sitemap.

## Reasoning

A version of the terms is identified by its exact text, so there has to be one text.
A second copy has to be changed by hand each time the app's terms change, and it is wrong until someone does; that is how this site came to show terms more than a year old.
The redirect is temporary (302) because a browser keeps a permanent one, and would go on sending visitors to the app's address after it changes.

## Alternatives considered

- **A word-for-word copy on this site, in its own layout.**
  Visitors from the countries the app blocks could read it.
  Ruled out because two copies can differ, and then nobody can say which text applies.
- **A short page here that only links to the app.**
  Ruled out on 2026-12-26: one more click for everyone, and nothing a blocked visitor can use.
  Adopted on 2026-12-29 as `/legal`, for the owner's request to gather every kind of terms under one footer entry; see [2026-12-29-terms-hub-in-the-site.md](2026-12-29-terms-hub-in-the-site.md).

## Consequences

- A change to the terms in the app needs no change here.
- A visitor from a country the app blocks cannot read the terms from this site: the link and `/terms` end at the app's refusal, although the terms also govern this site.
- If the app moves its General Terms page, `TERMS_URL` changes with it.

## Plain version

The terms are kept in one place, the app.
Every terms link on this site opens them there.
People in countries the app turns away cannot open them.
