import type { Metadata } from 'next';
import { BLOG_TITLE, FEED_URL } from '@/lib/blog/feed';
import { formatDate, fullDateline, getPosts, jsonForScript, KINDS, type Post } from '@/lib/blog/posts';
import { BLOG_URL, OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';
import { BlogShell } from './blog-shell';
import s from './blog.module.css';

/* One post's page, at blog.diversifi.tech/<slug>; app/blog/[[...slug]]/page.tsx routes to it. */

export const findPost = (slug: string) => getPosts().find(post => post.slug === slug);

export function postMetadata(post: Post): Metadata {
  return {
    title: post.title,
    description: post.summary,
    alternates: { canonical: post.url, types: { 'application/rss+xml': [{ url: FEED_URL, title: BLOG_TITLE }] } },
    openGraph: {
      type: 'article',
      url: post.url,
      siteName: SITE_NAME,
      title: post.title,
      description: post.summary,
      images: [OG_IMAGE],
      publishedTime: post.date,
      section: KINDS[post.kind].label,
    },
    twitter: { card: 'summary_large_image', site: '@0xDiversiFi', title: post.title, description: post.summary, images: [OG_IMAGE.url] },
  };
}

/** schema.org NewsArticle, published by the organization the root layout describes. */
function articleLd(post: Post) {
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    '@id': `${post.url}#article`,
    headline: post.title,
    description: post.summary,
    datePublished: post.date,
    url: post.url,
    mainEntityOfPage: post.url,
    inLanguage: 'en',
    articleSection: KINDS[post.kind].label,
    image: [`${SITE_URL}${OG_IMAGE.url}`],
    ...(post.dateline ? { dateline: fullDateline(post) } : {}),
    author: { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL },
    publisher: { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/app-icon-512.png` },
    isPartOf: { '@type': 'Blog', '@id': `${BLOG_URL}/#blog`, name: BLOG_TITLE, url: `${BLOG_URL}/` },
  };
}

export function PostPage({ post }: { post: Post }) {
  const isPressRelease = post.kind === 'press-release';

  return (
    <BlogShell
      rail={[KINDS[post.kind].label.toUpperCase(), <time key="date" dateTime={post.date}>{formatDate(post.date).toUpperCase()}</time>]}
      heading={<h1 className={`h2 ${s.postTitle}`}>{post.title}</h1>}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(articleLd(post)) }} />
      <article className={s.article}>
        <div className={s.article} dangerouslySetInnerHTML={{ __html: post.html }} />
        {isPressRelease && (
          <p className={s.endMark}><span aria-hidden="true">###</span><span className="sr-only">End of press release</span></p>
        )}
      </article>
      {post.mediaContact && (
        <section className={s.contact} aria-labelledby="media-contact">
          <h2 id="media-contact" className="label">MEDIA CONTACT</h2>
          <p>
            {post.mediaContact.name}
            <br />
            <a href={`mailto:${post.mediaContact.email}`}>{post.mediaContact.email}</a>
          </p>
        </section>
      )}
      <p className={s.back}><a href={`${BLOG_URL}/`}>← all posts</a></p>
    </BlogShell>
  );
}
