# The labels under the reserve bar are drawn as in the app: one size, under the middle of each segment

- **Status:** decided.
- **Decided by:** the project owner, on 2026-12-26, for the same bar in the app: a coin's percentage gets the font size of its name, and stays clear of the marks.
  Where the labels sit was chosen by the agent that fixed the app, and the agent that then checked the site's bar carried both over, open to the owner's review.

## Question

The home page's reserve bar shows each coin's name and percentage under its segment.
A percentage was drawn larger than its name, and both began at the left end of the segment.
Measured on diversifi.tech on 2026-12-26, labels lay on each other or on a mark in windows 320, 360, 390, 430 and 1024 pixels wide, and were clear at 768, 1280, 1440 and 1920.
The app copied this bar from the site and fixed the same fault (`2026-12-26-backing-bar-labels-in-one-size-under-each-segment.md` in the `v1-interface` repo).
How are the labels drawn here?

## Decision

As in the app:

- A coin's percentage has its name's font size, 12px, or 11px where the segments are narrowest.
- A coin's mark and label stand under the middle of its segment.
  The first coin's keep to the bar's left end and the last coin's to its right end, in line with the text around the bar.
- Where the segments are too narrow for one row, the labels take two rows that never share a line, with the last coin's in the lower one.

This holds at every width, so wide windows, where nothing overlapped, get the new positions and size too.

## Reasoning

- The site and the app show the same reserve with the same bar, so the bar looks the same in both.
- Under the middle of its segment, a label can reach into half of the segment on either side.
  That is enough down to a 320px window while the basket is on target: the closest two labels there are 5.7px apart.

## Alternatives considered

- **Only the smaller percentages, with the labels left at their segments' left ends:** ruled out; in the app, labels still touched on a phone and on a computer.
- **Labels smaller than 11px on a phone:** ruled out; too small to read.

## Consequences

- On a 320px window, labels can still touch when a coin falls well below its target: GHO's and frxUSD's names meet once FDUSD or frxUSD, each with a target of 10%, falls below about 7% of the reserve.
  On a 390px window one coin has to fall below about 1.5%.
  Both were measured on the page with what the coin lost moved to USDC.
  In 25 readings of the contract between September 2025 and December 2026, the basket was on target in every one.
- A change to these labels in the site or the app is made in both.

## Plain version

Under the colored bar, each coin's percentage is now as small as its name, and both sit under the middle of the coin's own color.
The first and last coins' labels sit at the ends of the bar.
Nothing is drawn on top of anything else any more, on a computer or a phone.
