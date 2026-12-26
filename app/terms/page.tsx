import type { Metadata } from 'next';
import Link from 'next/link';
import { Crops, Wordmark } from '@/components/brand';
import { APP_URL, COINGECKO_URL, DOCS_URL, TERMS_URL, UNISWAP_URL, WHITEPAPER_URL, X_URL } from '@/lib/coins';
import { og } from '@/lib/site';
import content from './content.json';
import s from './terms.module.css';

// The wording is the app's General Terms word for word (app.diversifi.tech/terms/GeneralTerms); only the presentation is
// this site's. Why it is a copy and how to update it: docs/decisions/2026-12-26-general-terms-copied-from-the-app.md.
type Block = { p: string } | { ul: string[] };
type Section = { n?: string; title: string; blocks: Block[] };
const terms = content as { updated: string; intro: Block[]; sections: Section[] };

export const metadata: Metadata = {
  title: 'General Terms and Conditions',
  description: 'The terms that govern your use of the DiversiFi website, app and related services, including eligibility, fees, risks and dispute resolution.',
  alternates: { canonical: '/terms' },
  openGraph: og('/terms', 'General Terms and Conditions · DiversiFi', 'The terms that govern your use of the DiversiFi website, app and services.'),
};

const slug = (sec: Section) => (sec.n ? `s${sec.n}` : sec.title.toLowerCase().replace(/\W+/g, '-'));
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const LINK = /(\[[^\]]+\]\([^\s)]+\)|https?:\/\/[^\s)]+[^\s).,;]|[\w.+-]+@[\w-]+\.[\w.]+[a-z])/g;
const NAMED_LINK = /^\[(.+)\]\((.+)\)$/;

function TextLink({ source }: { source: string }) {
  const [, label, href] = source.match(NAMED_LINK) ?? [source, source, source.includes('@') ? `mailto:${source}` : source];
  return <a href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener">{label}</a>;
}

/* **bold** runs (the conspicuous legal passages), [named](links), and auto-linked URLs and email addresses. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((part, i) => {
        const bold = part.startsWith('**') && part.endsWith('**');
        const body = bold ? part.slice(2, -2) : part;
        const linked = body.split(LINK).map((bit, j) => (j % 2 ? <TextLink key={j} source={bit} /> : bit));
        return bold ? <strong key={i} className={s.caps}>{linked}</strong> : <span key={i}>{linked}</span>;
      })}
    </>
  );
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) =>
        'p' in b ? <p key={i}><Rich text={b.p} /></p> : (
          <ol key={i} className={s.list}>
            {b.ul.map((li, j) => <li key={j}><span className={s.li} aria-hidden="true">({LETTERS[j]})</span><span><Rich text={li} /></span></li>)}
          </ol>
        )
      )}
    </>
  );
}

export default function Terms() {
  return (
    <>
      <nav aria-label="primary" className={s.nav}>
        <div className={`wrap ${s.navIn}`}>
          <Link href="/" aria-label="DiversiFi home" className={s.logo}><Wordmark /></Link>
          <a href={APP_URL} className="btn btn-primary btn-nav">open app</a>
        </div>
      </nav>

      <main>
        <header className={`gridbg ${s.head}`}>
          <Crops />
          <div className={`wrap ${s.headIn}`}>
            <div className="rail"><span>LEGAL · GENERAL TERMS</span><span>LAST UPDATED · {terms.updated.toUpperCase()}</span></div>
            <h1 className="h1">general terms and conditions.</h1>
            <div className={s.intro}><Blocks blocks={terms.intro} /></div>
          </div>
        </header>

        <div className={`wrap ${s.body}`}>
          <aside className={s.toc}>
            <nav aria-label="sections">
              <span className="label">CONTENTS</span>
              <ol>
                {terms.sections.map(sec => (
                  <li key={slug(sec)}><a href={`#${slug(sec)}`}><span className={s.num}>{sec.n?.padStart(2, '0')}</span>{sec.title}</a></li>
                ))}
              </ol>
            </nav>
          </aside>

          <article className={s.text}>
            {terms.sections.map(sec => (
              <section key={slug(sec)} id={slug(sec)} aria-labelledby={`${slug(sec)}-h`} className={s.sec}>
                <h2 id={`${slug(sec)}-h`} className={s.h}>{sec.n && <span className={s.num}>{sec.n.padStart(2, '0')}</span>}{sec.title}</h2>
                <Blocks blocks={sec.blocks} />
              </section>
            ))}
          </article>
        </div>

        <footer className={s.foot}>
          <div className={`wrap ${s.footIn}`}>
            <nav aria-label="resources" className={s.links}>
              <Link href="/">home</Link>
              <a href={DOCS_URL} target="_blank" rel="noopener">docs ↗</a>
              <a href={WHITEPAPER_URL} target="_blank" rel="noopener">whitepaper ↗</a>
              <a href={X_URL} target="_blank" rel="noopener">X ↗</a>
              <a href={COINGECKO_URL} target="_blank" rel="noopener">coingecko ↗</a>
              <a href={UNISWAP_URL} target="_blank" rel="noopener">uniswap ↗</a>
            </nav>
            <div className={s.sign}>
              <Wordmark size={21} mark={24} />
              <span className="mono dim" style={{ fontSize: 13 }}>© 2026 DiversiFi</span>
              <nav aria-label="legal" className={s.legal}>
                <Link href="/faq">faq</Link>
                <Link href={TERMS_URL}>terms of service</Link>
              </nav>
            </div>
          </div>
        </footer>
      </main>
    </>
  );
}
