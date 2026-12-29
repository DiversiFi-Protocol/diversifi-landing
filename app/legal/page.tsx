import type { Metadata } from 'next';
import Link from 'next/link';
import { Crops, Wordmark } from '@/components/brand';
import { APP_URL, COINGECKO_URL, DOCS_URL, UNISWAP_URL, WHITEPAPER_URL, X_URL } from '@/lib/coins';
import { LEGAL_CATEGORIES } from '@/lib/legal';
import { og } from '@/lib/site';
import shell from '../page-shell.module.css';
import s from './legal.module.css';

const DESC = 'The terms, agreements, privacy notice and licenses of DiversiFi, sorted by category.';

export const metadata: Metadata = {
  title: 'Terms and legal',
  description: DESC,
  alternates: { canonical: '/legal' },
  openGraph: og('/legal', 'Terms and legal · DiversiFi', DESC),
};

export default function Legal() {
  return (
    <>
      <nav aria-label="primary" className={shell.nav}>
        <div className={`wrap ${shell.navIn}`}>
          <Link href="/" aria-label="DiversiFi home" className={shell.logo}><Wordmark /></Link>
          <a href={APP_URL} className="btn btn-primary btn-nav">open app</a>
        </div>
      </nav>

      <main>
        <header className={`gridbg ${shell.head}`}>
          <Crops />
          <div className={`wrap ${shell.headIn}`}>
            <div className="rail"><span>LEGAL</span><span>TERMS · AGREEMENTS · PRIVACY · LICENSING</span></div>
            <h1 className="h1">terms and legal.</h1>
          </div>
        </header>

        <div className={`wrap ${s.body}`}>
          {LEGAL_CATEGORIES.map(({ name, documents }) => (
            <section key={name} className={s.category} aria-labelledby={name}>
              <h2 id={name} className={s.name}>{name}</h2>
              <ul className={s.documents}>
                {documents.map(({ title, href }) => (
                  <li key={href}><a href={href} target="_blank" rel="noopener">{title} ↗</a></li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <footer className={shell.foot}>
          <div className={`wrap ${shell.footIn}`}>
            <nav aria-label="resources" className={shell.links}>
              <Link href="/">home</Link>
              <a href={DOCS_URL} target="_blank" rel="noopener">docs ↗</a>
              <a href={WHITEPAPER_URL} target="_blank" rel="noopener">whitepaper ↗</a>
              <a href={X_URL} target="_blank" rel="noopener">X ↗</a>
              <a href={COINGECKO_URL} target="_blank" rel="noopener">coingecko ↗</a>
              <a href={UNISWAP_URL} target="_blank" rel="noopener">uniswap ↗</a>
            </nav>
            <div className={shell.sign}>
              <Wordmark size={21} mark={24} />
              <span className="mono dim" style={{ fontSize: 13 }}>© 2026 DiversiFi</span>
              <nav aria-label="legal" className={shell.legal}>
                <Link href="/faq">faq</Link>
                <Link href="/legal">terms and legal</Link>
              </nav>
            </div>
          </div>
        </footer>
      </main>
    </>
  );
}
