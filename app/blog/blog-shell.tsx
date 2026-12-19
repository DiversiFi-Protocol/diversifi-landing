import { Crops, Wordmark } from '@/components/brand';
import { FEED_URL } from '@/lib/blog/feed';
import { KINDS, type Kind, type Post, formatDate } from '@/lib/blog/posts';
import { APP_URL, DOCS_URL, WHITEPAPER_URL, X_URL } from '@/lib/coins';
import { BLOG_URL, SITE_URL } from '@/lib/site';
import shell from '../terms/terms.module.css';
import s from './blog.module.css';

/*
 * The frame of every blog page. Links are plain <a> elements with full addresses: the blog is served from its own host
 * (blog.diversifi.tech), where "/" is the blog and not the home page, and plain links need no client-navigation
 * payloads, which the Worker does not map for that host.
 */
export function BlogShell({ rail, heading, children }: { rail: [React.ReactNode, React.ReactNode]; heading: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <nav aria-label="primary" className={shell.nav}>
        <div className={`wrap ${shell.navIn}`}>
          <span className={s.brand}>
            <a href={`${SITE_URL}/`} aria-label="DiversiFi home" className={shell.logo}><Wordmark /></a>
            <a href={`${BLOG_URL}/`} className={s.blogLink}>blog</a>
          </span>
          <a href={APP_URL} className={`btn btn-primary btn-nav ${s.navButton}`}>open app</a>
        </div>
      </nav>

      <main>
        <header className={`gridbg ${shell.head}`}>
          <Crops />
          <div className={`wrap ${shell.headIn}`}>
            <div className="rail"><span>{rail[0]}</span><span>{rail[1]}</span></div>
            {heading}
          </div>
        </header>
        <div className={`wrap ${s.body}`}>{children}</div>
      </main>

      <footer className={shell.foot}>
        <div className={`wrap ${shell.footIn}`}>
          <nav aria-label="resources" className={shell.links}>
            <a href={`${SITE_URL}/`}>home</a>
            <a href={`${BLOG_URL}/`}>blog</a>
            <a href={FEED_URL}>rss feed</a>
            <a href={DOCS_URL} target="_blank" rel="noopener">docs ↗</a>
            <a href={WHITEPAPER_URL} target="_blank" rel="noopener">whitepaper ↗</a>
            <a href={X_URL} target="_blank" rel="noopener">X ↗</a>
          </nav>
          <div className={shell.sign}>
            <Wordmark size={21} mark={24} />
            <span className="mono dim" style={{ fontSize: 13 }}>© 2026 DiversiFi</span>
            <nav aria-label="legal" className={shell.legal}>
              <a href={`${SITE_URL}/faq`}>faq</a>
              <a href={`${SITE_URL}/terms`}>terms of service</a>
            </nav>
          </div>
        </div>
      </footer>
    </>
  );
}

/** The kind filter above the list: everything, or one kind. */
export function KindFilter({ current }: { current: Kind | null }) {
  const options: { label: string; href: string; kind: Kind | null }[] = [
    { label: 'All', href: `${BLOG_URL}/`, kind: null },
    ...(Object.entries(KINDS) as [Kind, (typeof KINDS)[Kind]][]).map(([kind, { plural, path }]) => ({ label: plural, href: `${BLOG_URL}/${path}`, kind })),
  ];
  return (
    <nav aria-label="filter by kind" className={s.filter}>
      {options.map(option => (
        <a key={option.label} href={option.href} className="chip" aria-current={option.kind === current ? 'page' : undefined}>{option.label}</a>
      ))}
    </nav>
  );
}

export function PostList({ posts, empty }: { posts: Post[]; empty: string }) {
  if (!posts.length) return <div className={s.list}><p className={s.empty}>{empty}</p></div>;
  return (
    <ol className={s.list}>
      {posts.map(post => (
        <li key={post.slug} className={s.item}>
          <div className={s.meta}>
            <span className={post.kind === 'press-release' ? s.kindPress : s.kind}>{KINDS[post.kind].label}</span>
            <time dateTime={post.date}>{formatDate(post.date)}</time>
          </div>
          <h2 className={s.itemTitle}><a href={post.url}>{post.title}</a></h2>
          <p className={s.summary}>{post.summary}</p>
        </li>
      ))}
    </ol>
  );
}
