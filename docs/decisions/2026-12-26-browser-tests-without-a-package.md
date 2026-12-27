# Layout tests drive an installed Chromium without a browser automation package

- **Status:** decided.
- **Decided by:** the agent that fixed the reserve bar's labels, on 2026-12-26, open to the project owner's review.

## Question

Whether two labels overlap can only be seen once a browser has laid out the page, and the end-to-end tests only read the served files.
How do they open a page in a browser?

## Decision

`e2e/browser.mjs` starts a Chromium that is already on the computer and talks to it over its DevTools protocol, with the WebSocket built into Node 22.
It opens a page at a window size, runs a function in it, and waits for a condition; nothing more.

## Reasoning

The site's rule for dependencies is to write a small piece of code rather than add a package for it (the `dependency-management` skill, see [dependencies.md](../reference/dependencies.md)).
The tests need only to set a window size, open an address and run a function in the page, which is about a hundred lines.

## Alternatives considered

- **`@playwright/test`, as in the app's repo, or `playwright-core`:** ruled out; each release would need its own audit, for a small part of what it does.
  To be looked at again if the tests come to need clicks, typing or several browsers.
- **Checking the sizes and positions in the served HTML:** ruled out; the bar's width, the font and the letters' widths are only known in a browser.

## Consequences

- The tests need Node 22 or later and a Chromium: one that Playwright downloaded, an installed Chrome, or the one `CHROMIUM_PATH` names.
- The tests check the layout in Chromium only.

## Plain version

To see whether words sit on top of each other, a test has to open the page in a real browser.
The site does that with a small piece of its own code and the browser that is already installed, instead of adding someone else's package.
