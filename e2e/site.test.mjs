// End-to-end test of the main site: a normal build served by the real Worker (served-site.mjs), its words read at
// diversifi.tech the way a visitor's browser or an AI assistant reads them, and its layout and icons read in a real
// browser (browser.mjs).
// Run with `npm run test:e2e`. It builds the site once and starts wrangler dev.

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser } from './browser.mjs';
import { serveSite } from './served-site.mjs';

/** The words of a page as a reader sees them: no scripts, styles or tags, entities decoded, spaces collapsed. */
const wordsOf = html => html
  .replace(/<(script|style)\b.*?<\/\1>|<!--.*?-->/gs, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ');

describe('the main site served by the Worker', () => {
  let served;
  let browser;
  const read = async pathname => {
    const response = await served.request('diversifi.tech', pathname);
    assert.equal(response.status, 200, pathname);
    return response.body;
  };

  before(async () => {
    served = await serveSite();
    browser = await startBrowser();
  });
  after(async () => {
    await browser?.close();
    served?.stop();
  });

  // docs/decisions/2026-12-26-terms-only-in-the-app.md: the app holds the only copy of the terms.
  // docs/decisions/2026-12-29-terms-hub-in-the-site.md: the owner asked for one footer entry that leads to every terms,
  // licensing and agreement document, sorted into categories.
  test('/terms leads to the app, and the one footer entry opens a page that sorts every legal document by category', async () => {
    const terms = 'https://app.diversifi.tech/terms/GeneralTerms';
    for (const pathname of ['/terms', '/terms/']) {
      const response = await served.request('diversifi.tech', pathname);
      assert.equal(response.status, 302, pathname);
      assert.equal(response.headers.location, terms, pathname);
    }
    for (const [host, pathname, href] of [
      ['diversifi.tech', '/', '/legal'],
      ['diversifi.tech', '/faq', '/legal'],
      ['blog.diversifi.tech', '/', 'https://diversifi.tech/legal'],
    ]) {
      const page = await served.request(host, pathname);
      assert.equal(page.body.match(/<a href="([^"]*)"[^>]*>terms and legal<\/a>/)?.[1], href, host + pathname);
    }
    const legal = await read('/legal');
    const categories = [...legal.matchAll(/<section[^>]*>(.*?)<\/section>/gs)].map(([, section]) => [
      section.match(/<h2[^>]*>([^<]*)</)?.[1],
      ...[...section.matchAll(/<a href="([^"]*)"/g)].map(([, href]) => href),
    ]);
    assert.deepEqual(categories, [
      ['terms', terms, 'https://app.diversifi.tech/terms/USDPrimeTerms', 'https://app.diversifi.tech/terms/DFiUSDTerms'],
      ['agreements', 'https://app.diversifi.tech/terms/DFiUSDMintUserTerms'],
      ['privacy', 'https://app.diversifi.tech/terms/PrivacyNotice'],
      ['licensing', 'https://github.com/DiversiFi-Protocol/v1-contracts/blob/main/LICENSE'],
    ]);
    assert.ok((await read('/llms.txt')).includes(`](${terms})`), 'llms.txt links the terms in the app');
    const sitemap = await read('/sitemap.xml');
    assert.match(sitemap, /\/legal</, 'the sitemap lists the terms page');
    assert.doesNotMatch(sitemap, /\/terms\b/, 'the sitemap lists no address that redirects');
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

  // The owner's asks: /favicon.ico serves DiversiFi's mark, not the triangle a new Next.js project starts with, and the
  // tabs of the site and the blog show the mark clearly in a light browser window, where the off-white ring needs its
  // dark square. Browsers differ in which of the linked icons they take, so all of them are read.
  test('every icon for a browser tab is the ring mark on its dark square, on the site and the blog', async () => {
    for (const pathname of ['/', '/blog']) {
      const page = await browser.open(`http://127.0.0.1:${served.port}${pathname}`, { width: 1024, height: 768 });
      await page.until(() => document.readyState === 'complete');
      const icons = await page.evaluate(async () => {
        const linked = [...document.querySelectorAll('link[rel="icon"]')].map(link => link.getAttribute('href'));
        return Promise.all(['/favicon.ico', ...linked].map(async address => {
          const icon = new Image();
          icon.src = address;
          await icon.decode();
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 256;
          const drawing = canvas.getContext('2d');
          drawing.drawImage(icon, 0, 0, 256, 256);
          const colorAt = (x, y) => [...drawing.getImageData(x, y, 1, 1).data];
          return { address, width: icon.naturalWidth, dot: colorAt(128, 128), betweenDotAndRing: colorAt(128, 80), ring: colorAt(192, 64), corner: colorAt(0, 0) };
        }));
      });
      await page.close();
      for (const { address, width, ...colors } of icons) {
        assert.ok(width >= 256, `${address} on ${pathname} is ${width} pixels wide, too small to stay sharp`);
        assert.deepEqual(colors, {
          dot: [0xBF, 0xEF, 0xFF, 255],
          betweenDotAndRing: [0x0D, 0x0E, 0x10, 255],
          ring: [0xE9, 0xE7, 0xE1, 255],
          corner: [0, 0, 0, 0],
        }, `${address} on ${pathname}`);
      }
    }
  });

  // docs/decisions/2026-12-26-reserve-bar-labels-like-the-app.md: every coin's name and percentage can be read, on
  // phones and on computers. The shares are the reserve's own; where Ethereum cannot be read, the page shows the last
  // known ones.
  describe('the names and percentages under the reserve bar', () => {
    for (const { screen, width, height, phone } of [
      { screen: 'the narrowest phone', width: 320, height: 640, phone: true },
      { screen: 'a phone', width: 390, height: 844, phone: true },
      // The hero has two columns here, so its bar is narrow although the screen is not.
      { screen: 'a small laptop', width: 1024, height: 768 },
      { screen: 'a desktop', width: 1440, height: 1000 },
    ]) {
      test(`have one size and are clear of each other and the marks on ${screen}`, async () => {
        const page = await browser.open(`http://127.0.0.1:${served.port}/`, { width, height, phone });
        // The labels appear once the bar has been on screen, and letters take other widths until the page's own font
        // has loaded. With less motion asked for, app/globals.css still gives every change 1ms, and a text takes its
        // label's new size a frame after the label.
        await page.until(() => {
          const labels = document.querySelector('[data-testid="reserve-bar-labels"]');
          labels?.scrollIntoView({ block: 'center' });
          return !!labels && document.readyState === 'complete' && document.fonts.status === 'loaded'
            && [...labels.children].every(column => getComputedStyle(column).opacity === '1')
            && labels.getAnimations({ subtree: true }).length === 0;
        });
        // Each text by the box of its letters, and each mark by its own.
        const { drawn, bar } = await page.evaluate(() => {
          const labels = document.querySelector('[data-testid="reserve-bar-labels"]');
          const boxOf = shape => { const { left, right, top, bottom } = shape.getBoundingClientRect(); return { left, right, top, bottom }; };
          return {
            bar: boxOf(labels),
            drawn: [...labels.querySelectorAll('*')].filter(element => element.childElementCount === 0).map(element => {
              const letters = document.createRange();
              letters.selectNodeContents(element);
              return { text: element.textContent, fontSize: getComputedStyle(element).fontSize, ...boxOf(element.textContent ? letters : element) };
            }),
          };
        });
        await page.close();

        const texts = drawn.filter(({ text }) => text !== '');
        const marks = drawn.filter(({ text }) => text === '');
        const names = texts.filter((_, i) => i % 2 === 0);
        const percentages = texts.filter((_, i) => i % 2 === 1);
        assert.deepEqual(names.map(({ text }) => text), ['USDC', 'DAI', 'USDS', 'USDT', 'GHO', 'FDUSD', 'frxUSD']);
        for (const { text } of percentages) assert.match(text, /^[1-9]\d?\.\d%$/);
        assert.equal(marks.length, 7);

        const room = 2;
        const touching = texts.flatMap((text, i) => [...texts.slice(i + 1), ...marks]
          .filter(other => text.left < other.right + room && other.left < text.right + room && text.top < other.bottom && other.top < text.bottom)
          .map(other => `${text.text} and ${other.text || 'a mark'}`));
        assert.deepEqual(touching, []);
        const outside = texts.filter(({ left, right }) => left < bar.left - 1 || right > bar.right + 1).map(({ text }) => text);
        assert.deepEqual(outside, [], 'texts past the ends of the bar');
        assert.deepEqual(percentages.map(({ fontSize }) => fontSize), names.map(({ fontSize }) => fontSize), 'font sizes');
      });
    }
  });
});
