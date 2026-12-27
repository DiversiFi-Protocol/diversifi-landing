# The site does not offer minting

- **Status:** decided.
- **Decided by:** the project owner, on 2026-12-26, asked for diversifi.tech to stop offering minting while it is off on Ethereum.
  The replacement words, and writing them into the pages rather than following the contract's switch, were chosen by the implementing agent.

## Question

Minting DFiUSD v1 is off in the ReserveManagerV1 contract, and buying and minting are off in the app.
The site still showed "mint" as the first step of how DFiUSD works, and offered minting in the home page's last section, the FAQ and `llms.txt`.
What do those places say instead?

## Decision

- The home page's three steps are hold, redeem and stake; the mint step is gone and a redeem step takes its place.
- The home page's "get DFiUSD" buttons read "open app", and the line above the last one reads "SELL OR REDEEM IN THE APP".
- The FAQ says that minting is off, that the app no longer sells DFiUSD, and that holders can still sell or redeem it there.
  The fees answer quotes only the redeem fee.
- `llms.txt`, which repeats the FAQ, describes the app as the place to sell and redeem DFiUSD.
- The sentences about pausing mints when an issuer fails, and about frozen wallets, stay: they describe what the contract can do and offer nothing.

## Reasoning

The words are fixed text, not a reading of the contract's `getIsMintEnabled`.
The app keeps buying and minting off for v1 whatever that switch says, so a page that followed the switch could offer something the app refuses.
"Get DFiUSD" promised what neither the app's buy screen nor its mint screen does any more.

## Alternatives considered

- **Show or hide the mint step from the live `getIsMintEnabled` reading.**
  Ruled out for the reason above, and because every such place would need both versions in the page template.
- **Keep the mint step, marked as paused.**
  Ruled out: it still presents minting as how DFiUSD works, and v1 minting is not expected back.

## Consequences

- If minting is offered again, for example with DFiUSD v2, these texts are changed by hand.
- The site no longer reads the mint fee from the contract.

## Plain version

Nobody can create new DFiUSD right now, so the site no longer invites people to.
It explains how to hold DFiUSD and how to turn it back into the coins behind it.
