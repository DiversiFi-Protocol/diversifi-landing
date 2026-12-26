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

  // docs/decisions/2026-12-26-terms-only-in-the-app.md: the app holds the only copy of the terms.
  test('/terms and every terms link lead to the General Terms in the app', async () => {
    const terms = 'https://app.diversifi.tech/terms/GeneralTerms';
    for (const pathname of ['/terms', '/terms/']) {
      const response = await served.request('diversifi.tech', pathname);
      assert.equal(response.status, 302, pathname);
      assert.equal(response.headers.location, terms, pathname);
    }
    for (const [host, pathname] of [['diversifi.tech', '/'], ['diversifi.tech', '/faq'], ['blog.diversifi.tech', '/']]) {
      const page = await served.request(host, pathname);
      assert.equal(page.body.match(/<a href="([^"]*)"[^>]*>terms of service<\/a>/)?.[1], terms, host + pathname);
    }
    assert.ok((await read('/llms.txt')).includes(`](${terms})`), 'llms.txt links the terms in the app');
    assert.doesNotMatch(await read('/sitemap.xml'), /\/terms\b/, 'the sitemap lists no address that redirects');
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
