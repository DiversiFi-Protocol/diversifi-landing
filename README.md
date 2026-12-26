# diversifi.tech

The marketing site for DFiUSD, the diversified USD stablecoin: home page, FAQ, terms, the whitepaper and audit PDFs, the search and AI files, and the blog at https://blog.diversifi.tech. The app, where holders sell or redeem DFiUSD, lives at https://app.diversifi.tech.

Next.js (App Router) + TypeScript + viem, built as a static export and served on Cloudflare Workers by a small hand-written Worker (`worker/`) that adds the live reserve figures and the security headers.

```bash
npm install
npm run dev        # http://localhost:3000, the pages only
npm run preview    # build, then serve as deployed with wrangler dev on http://localhost:8787
npm run test:e2e   # the end-to-end tests
```

Blog posts are Markdown files in `content/blog/`; how to write and publish one is in [docs/reference/blog.md](docs/reference/blog.md).

Settings, Cloudflare resources, the cutover and rollback, and the go-live checklist: see [HANDOVER.md](HANDOVER.md).
