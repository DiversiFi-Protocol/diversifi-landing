// End-to-end test of the blog at blog.diversifi.tech (docs/reference/blog.md): real builds of the site, then the built
// site served by the real Worker under `wrangler dev`, read the way a browser or feed reader reads it.
// The production hosts are stood in for by *.localhost names: the site is built with NEXT_PUBLIC_SITE_URL set to
// http://diversifi.localhost:<port>, so its blog host is blog.diversifi.localhost:<port>, and every request names its
// host in the Host header. The test ends with a normal `npm run build`, so out/ is left as a real build.
//
// Run with `npm run test:e2e`. It builds the site four times and starts wrangler dev, in under a minute.

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';

const ROOT = path.resolve(import.meta.dirname, '..');
const FIXTURES = path.join(ROOT, 'e2e/fixtures');

/** `npm run build` with `settings` added to the environment, and BLOG_CONTENT_DIR and NEXT_PUBLIC_SITE_URL only from them. */
function build(settings = {}) {
  const { BLOG_CONTENT_DIR, NEXT_PUBLIC_SITE_URL, ...env } = process.env;
  const run = spawnSync('npm', ['run', 'build'], { cwd: ROOT, env: { ...env, ...settings }, encoding: 'utf8' });
  return { status: run.status, output: `${run.stdout}\n${run.stderr}` };
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/** One request to the local server, naming `host` in the Host header as a browser at that address would. */
function request(port, host, pathname, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: pathname, method, headers: { host } }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

after(() => {
  // Leaves out/ and the Worker's build settings as a plain build makes them, not the test build's.
  const restore = build();
  assert.equal(restore.status, 0, restore.output);
});

// The approved plan: "the build stops and names every problem" when a post is wrong, so a bad post cannot go live.
test('a build with broken posts fails and names every problem with its file and line', () => {
  const result = build({ BLOG_CONTENT_DIR: 'e2e/fixtures/blog-invalid' });
  assert.notEqual(result.status, 0, 'the build should fail');
  for (const line of [
    'e2e/fixtures/blog-invalid/bad-front-matter.md:6: unknown front matter field "author"',
    'e2e/fixtures/blog-invalid/bad-front-matter.md:1: the front matter is missing "summary"',
    'e2e/fixtures/blog-invalid/bad-front-matter.md:5: kind is "announcement"; it must be press-release or post',
    'e2e/fixtures/blog-invalid/bad-front-matter.md:3: slug "another-slug" must match the file name, bad-front-matter.md',
    'e2e/fixtures/blog-invalid/bad-front-matter.md:4: date "2026-02-30" must be a real date written YYYY-MM-DD',
    'e2e/fixtures/blog-invalid/bad-markdown.md:9: the post title comes from the front matter',
    'e2e/fixtures/blog-invalid/bad-markdown.md:11: raw HTML is not allowed in posts',
    'e2e/fixtures/blog-invalid/bad-markdown.md:11: HTML entities such as &amp; or &nbsp; are not allowed',
    'e2e/fixtures/blog-invalid/bad-markdown.md:13: a link must be a full address starting with https://, http:// or mailto: (got "/faq")',
    'e2e/fixtures/blog-invalid/bad-markdown.md:13: an image needs alt text',
    'e2e/fixtures/blog-invalid/bad-markdown.md:15: the image /blog/missing.png is not a file in public/',
    'e2e/fixtures/blog-invalid/bad-markdown.md:15: an image must be a file this site serves, starting with / (got "/\\evil.example/a.png")',
    'e2e/fixtures/blog-invalid/bad-markdown.md:17: a link must be a full address starting with https://, http:// or mailto: (got "javascript:alert(1)")',
    'e2e/fixtures/blog-invalid/bad-markdown.md:19: tables are not supported',
    'e2e/fixtures/blog-invalid/bad-markdown.md:21: this ``` code fence is never closed',
    'e2e/fixtures/blog-invalid/notes.txt: only <slug>.md post files belong in this folder',
    'e2e/fixtures/blog-invalid/press-release-without-contact.md:1: a press release needs "dateline"',
    'e2e/fixtures/blog-invalid/press-release-without-contact.md:1: a press release needs "media_contact_name"',
    'e2e/fixtures/blog-invalid/press-release-without-contact.md:1: a press release needs "media_contact_email"',
    'e2e/fixtures/blog-invalid/press-releases.md:1: the front matter is missing "title"',
    'e2e/fixtures/blog-invalid/press-releases.md:2: slug "press-releases" is the address of a blog page',
  ]) assert.ok(result.output.includes(line), `missing from the build output: ${line}`);
  assert.match(result.output, /The blog has 21 problems in its posts/);
});

// The blog goes live before its first press release, so a build with no posts must pass and say so on the page.
test('the site builds with no posts, with an empty index and an empty feed', () => {
  const empty = mkdtempSync(path.join(os.tmpdir(), 'blog-empty-'));
  try {
    const result = build({ BLOG_CONTENT_DIR: empty });
    assert.equal(result.status, 0, result.output);
    assert.match(readFileSync(path.join(ROOT, 'out/blog.html'), 'utf8'), /No posts yet\./);
    assert.doesNotMatch(readFileSync(path.join(ROOT, 'out/blog/feed.xml'), 'utf8'), /<item>/);
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});

describe('the blog served by the Worker', () => {
  let port;
  let server;
  let state;
  let site;
  let blog;
  const onBlog = (pathname, method) => request(port, blog, pathname, method);
  const onSite = (pathname, method) => request(port, site, pathname, method);
  const onPreview = (pathname, method) => request(port, `127.0.0.1:${port}`, pathname, method);

  before(async () => {
    port = await freePort();
    site = `diversifi.localhost:${port}`;
    blog = `blog.diversifi.localhost:${port}`;
    const result = build({ BLOG_CONTENT_DIR: 'e2e/fixtures/blog', NEXT_PUBLIC_SITE_URL: `http://${site}` });
    assert.equal(result.status, 0, result.output);

    // --infer-origin-from-routes=false keeps each request's own Host header; without it wrangler dev rewrites every
    // request to the first custom domain in wrangler.jsonc. A fresh --persist-to folder starts the Worker's cache empty,
    // so no llms.txt built for an earlier run's port is served from it.
    state = mkdtempSync(path.join(os.tmpdir(), 'blog-wrangler-state-'));
    const args = ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1', '--inspector-port', '0', '--infer-origin-from-routes=false', '--persist-to', state];
    server = spawn('npx', args, {
      cwd: ROOT, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    server.stdout.on('data', chunk => { log += chunk; });
    server.stderr.on('data', chunk => { log += chunk; });
    for (let attempt = 0; ; attempt++) {
      if (server.exitCode !== null) assert.fail(`wrangler dev exited:\n${log}`);
      const ready = await onPreview('/robots.txt').then(() => true, () => false);
      if (ready) break;
      if (attempt > 120) assert.fail(`wrangler dev did not start:\n${log}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  });

  after(() => {
    // wrangler dev runs its runtime as child processes; the group holds them all.
    if (server && server.exitCode === null) process.kill(-server.pid, 'SIGTERM');
    if (state) rmSync(state, { recursive: true, force: true });
  });

  test('the blog host serves the index at its root, newest first, with plain links to each post', async () => {
    const page = await onBlog('/');
    assert.equal(page.status, 200);
    assert.equal(page.headers['x-robots-tag'], undefined, 'the blog host is a production host');
    assert.match(page.headers['content-security-policy'], /default-src 'self'/);
    const pressRelease = page.body.indexOf(`href="http://${blog}/test-fixture-press-release"`);
    const post = page.body.indexOf(`href="http://${blog}/test-fixture-post"`);
    assert.ok(pressRelease > 0 && post > pressRelease, 'the 2026-12-18 press release is listed before the 2026-12-17 post');
    assert.match(page.body, /<link rel="canonical" href="http:\/\/blog\.diversifi\.localhost:\d+"\/>/);
    assert.match(page.body, /<link rel="alternate" type="application\/rss\+xml" href="http:\/\/blog\.diversifi\.localhost:\d+\/feed\.xml"/);
    assert.match(page.headers.link, new RegExp(`<http://${blog}/sitemap.xml>; rel="sitemap"`));
  });

  test('a press release page carries its label, dateline, end mark, media contact and NewsArticle data', async () => {
    const page = await onBlog('/test-fixture-press-release');
    assert.equal(page.status, 200);
    assert.match(page.body, /<title>Test fixture: a press release that is not a real announcement · DiversiFi<\/title>/);
    assert.match(page.body, /<span>PRESS RELEASE<\/span>/);
    assert.match(page.body, /<p><strong>New York, December 18, 2026<\/strong> - This test fixture checks/);
    assert.match(page.body, /<span aria-hidden="true">###<\/span>/);
    assert.match(page.body, /Test Fixture Contact<br\/><a href="mailto:press@example.com">press@example.com<\/a>/);
    assert.match(page.body, new RegExp(`<link rel="canonical" href="http://${blog}/test-fixture-press-release"/>`));
    assert.match(page.body, /<meta property="og:type" content="article"\/>/);
    assert.match(page.body, /<meta property="article:published_time" content="2026-12-18"\/>/);
    // Text in a post is text: the < and the escaped tags arrive escaped, never as markup.
    assert.match(page.body, /Text that must stay text: 1 &lt; 2, &lt;b&gt;not bold&lt;\/b&gt;, &amp; &quot;quotes&quot;\./);

    const article = [...page.body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)]
      .map(match => JSON.parse(match[1]))
      .find(data => data['@type'] === 'NewsArticle');
    assert.ok(article, 'the page has NewsArticle data');
    assert.equal(article.headline, 'Test fixture: a press release that is not a real announcement');
    assert.equal(article.datePublished, '2026-12-18');
    assert.equal(article.dateline, 'New York, December 18, 2026');
    assert.equal(article.url, `http://${blog}/test-fixture-press-release`);
  });

  test('an ordinary post has no press release parts', async () => {
    const page = await onBlog('/test-fixture-post');
    assert.equal(page.status, 200);
    assert.match(page.body, /<span>POST<\/span>/);
    assert.doesNotMatch(page.body, /###|MEDIA CONTACT/);
    assert.match(page.body, /<pre data-language="ts"><code>const answer = 42;<\/code><\/pre>/);
  });

  // The approved plan: no text in a post may act as markup. The summary holds </script> and quotes, and goes into the
  // page's NewsArticle script element.
  test('a summary holding </script> and quotes stays inside the NewsArticle data', async () => {
    const page = await onBlog('/test-fixture-post');
    const scripts = [...page.body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(match => JSON.parse(match[1]));
    const article = scripts.find(data => data['@type'] === 'NewsArticle');
    assert.ok(article, 'the NewsArticle data parses whole');
    assert.equal(article.description, 'Test fixture for the blog\'s end-to-end test, an ordinary post whose summary holds </script> and "quotes".');
  });

  test('the kind pages list only their own kind', async () => {
    const pressReleases = await onBlog('/press-releases');
    assert.equal(pressReleases.status, 200);
    assert.match(pressReleases.body, /test-fixture-press-release/);
    assert.doesNotMatch(pressReleases.body, /href="[^"]*\/test-fixture-post"/);
    const posts = await onBlog('/posts');
    assert.equal(posts.status, 200);
    assert.match(posts.body, /href="[^"]*\/test-fixture-post"/);
    assert.doesNotMatch(posts.body, /test-fixture-press-release/);
  });

  test('the feed lists every post with its full text, and the sitemap and robots.txt name the blog host', async () => {
    const feed = await onBlog('/feed.xml');
    assert.equal(feed.status, 200);
    assert.equal(feed.headers['content-type'], 'application/rss+xml; charset=utf-8');
    assert.equal([...feed.body.matchAll(/<item>/g)].length, 2);
    assert.match(feed.body, new RegExp(`<atom:link href="http://${blog}/feed.xml" rel="self" type="application/rss\\+xml"/>`));
    assert.match(feed.body, new RegExp(`<guid isPermaLink="true">http://${blog}/test-fixture-press-release</guid>`));
    assert.match(feed.body, /<pubDate>Fri, 18 Dec 2026 00:00:00 GMT<\/pubDate>/);
    // Readers render <description> as HTML: the summary's </script> must reach them as text, escaped twice.
    assert.match(feed.body, /<description>Test fixture for the blog&amp;#39;s end-to-end test, an ordinary post whose summary holds &amp;lt;\/script&amp;gt; and &amp;quot;quotes&amp;quot;\.<\/description>/);
    assert.match(feed.body, /<content:encoded>&lt;p&gt;&lt;strong&gt;New York, December 18, 2026&lt;\/strong&gt; - /);
    assert.match(feed.body, new RegExp(`&lt;img src=&quot;http://${blog}/og-1200x630.png&quot;`), 'feed images use full addresses');

    const sitemap = await onBlog('/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.body, new RegExp(`<loc>http://${blog}/test-fixture-post</loc>\\s*<lastmod>2026-12-17</lastmod>`));

    const robots = await onBlog('/robots.txt');
    assert.match(robots.body, new RegExp(`^Sitemap: http://${blog}/sitemap.xml$`, 'm'));
    assert.match(robots.body, /^Allow: \/$/m);

    const llms = await onBlog('/llms.txt');
    assert.match(llms.body, new RegExp(`\\[Press releases\\]\\(http://${blog}/press-releases\\)`));
  });

  test('the blog host has no other pages, but shares the site files and drops a trailing slash', async () => {
    assert.equal((await onBlog('/no-such-post')).status, 404);
    assert.equal((await onBlog('/faq')).status, 404, 'main site pages stay on the main host');
    assert.equal((await onBlog('/test-fixture-post.html')).status, 404);
    const image = await onBlog('/og-1200x630.png');
    assert.equal(image.status, 200);
    assert.equal(image.headers['content-type'], 'image/png');
    const slash = await onBlog('/test-fixture-post/');
    assert.equal(slash.status, 308);
    assert.equal(slash.headers.location, '/test-fixture-post');
    const head = await onBlog('/test-fixture-post', 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
  });

  test('the main host sends /blog and everything under it to the blog host in one redirect', async () => {
    for (const [from, to] of [
      ['/blog', `http://${blog}/`],
      ['/blog/', `http://${blog}/`],
      ['/blog/test-fixture-post', `http://${blog}/test-fixture-post`],
      ['/blog/test-fixture-post/?ref=x', `http://${blog}/test-fixture-post?ref=x`],
      ['/blog/feed.xml', `http://${blog}/feed.xml`],
    ]) {
      const response = await onSite(from);
      assert.equal(response.status, 301, from);
      assert.equal(response.headers.location, to, from);
    }
    const terms = await onSite('/terms');
    assert.equal(terms.status, 200, 'the main site still serves its own pages');
    assert.match((await onSite('/robots.txt')).body, new RegExp(`^Sitemap: http://${site}/sitemap.xml$`, 'm'));
  });

  test('a preview host serves the blog under /blog and keeps it out of search indexes', async () => {
    const page = await onPreview('/blog/test-fixture-press-release');
    assert.equal(page.status, 200);
    assert.equal(page.headers['x-robots-tag'], 'noindex, nofollow');
    assert.equal((await onPreview('/blog')).status, 200);
    assert.equal((await onPreview('/blog/feed.xml')).headers['content-type'], 'application/rss+xml; charset=utf-8');
    assert.equal((await onPreview('/blog/no-such-post')).status, 404);
    assert.match((await onPreview('/robots.txt')).body, /^Disallow: \/$/m);
  });
});
