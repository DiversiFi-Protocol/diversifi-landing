// End-to-end test of what the main site says: a normal build served by the real Worker (served-site.mjs), read at
// diversifi.tech the way a visitor's browser or an AI assistant reads it.
// Run with `npm run test:e2e`. It builds the site once and starts wrangler dev.

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { serveSite } from './served-site.mjs';

/** The words of a page as a reader sees them: no scripts, styles or tags, entities decoded, spaces collapsed. */
const wordsOf = html => html
  .replace(/<(script|style)\b.*?<\/\1>|<!--.*?-->/gs, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ');

describe('the main site served by the Worker', () => {
  let served;
  const read = async pathname => {
    const response = await served.request('diversifi.tech', pathname);
    assert.equal(response.status, 200, pathname);
    return response.body;
  };

  before(async () => { served = await serveSite(); });
  after(() => served?.stop());

  // docs/decisions/2026-12-26-general-terms-copied-from-the-app.md: /terms carries the app's December 2026 General Terms.
  test('/terms shows the December 2026 General Terms and links each product\'s terms in the app', async () => {
    const page = await read('/terms');
    const words = wordsOf(page);
    assert.match(words, /LAST UPDATED · DECEMBER 2026/);
    assert.match(words, /general terms and conditions\./);
    for (const [label, address] of [
      ['DFiUSD Terms and Conditions', 'https://app.diversifi.tech/terms/DFiUSDTerms'],
      ['DFiUSD Mint User Agreement', 'https://app.diversifi.tech/terms/DFiUSDMintUserTerms'],
      ['USD Prime Vault Terms and Conditions', 'https://app.diversifi.tech/terms/USDPrimeTerms'],
    ]) assert.match(page, new RegExp(`<a href="${address}"[^>]*>${label}</a>`));
    assert.doesNotMatch(words, /\]\(|\*\*/, 'the link and bold marks of content.json are drawn, not shown');
  });

  // docs/decisions/2026-12-26-no-offer-to-mint.md: nothing on the site offers to mint DFiUSD.
  test('the home page, the FAQ and llms.txt offer no minting, and the FAQ says it is off', async () => {
    const notOffers = [
      'Minting DFiUSD is off',
      // The reserve contract's safeguards.
      'minting can be paused', 'New mints can be stopped', 'New mints can pause', 'MINT · PAUSED',
      'A frozen address cannot transfer, mint or redeem',
    ];
    for (const pathname of ['/', '/faq', '/llms.txt']) {
      const words = notOffers.reduce((text, sentence) => text.replaceAll(sentence, ''), wordsOf(await read(pathname)));
      assert.doesNotMatch(words, /.{0,60}\bmint.{0,60}/i, pathname);
    }
    assert.doesNotMatch(wordsOf(await read('/')), /get DFiUSD/, 'the home page buttons open the app without promising DFiUSD');
    assert.match(wordsOf(await read('/faq')), /how do I get DFiUSD\? Minting DFiUSD is off/);
  });
});
