import type { Metadata } from 'next';
import Link from 'next/link';
import { Crops, Wordmark } from '@/components/brand';
import { APP_URL, COINGECKO_URL, DOCS_URL, TERMS_URL, UNISWAP_URL, WHITEPAPER_URL, X_URL } from '@/lib/coins';
import { og } from '@/lib/site';
import shell from '../page-shell.module.css';
import s from './legal.module.css';

const DESC = 'The terms and agreements for DFiUSD (Diversified USD), sorted by kind. Each one opens where its text is kept.';

export const metadata: Metadata = {
  title: 'Terms and agreements for DFiUSD',
  description: DESC,
  alternates: { canonical: '/legal' },
  openGraph: og('/legal', 'Terms and agreements · DiversiFi', DESC),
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
            <div className="rail"><span>TERMS</span><span>TERMS OF SERVICE · LICENSING · AGREEMENTS</span></div>
            <h1 className="h1">terms and agreements.</h1>
          </div>
        </header>

        <div className={`wrap ${s.body}`}>
          <section className={s.category} aria-labelledby="terms-of-service">
            <h2 id="terms-of-service" className="label">TERMS OF SERVICE</h2>
            <a href={TERMS_URL} className={s.link}>General Terms and Conditions ↗</a>
            <p className={s.note}>The app keeps the only copy of these terms.</p>
          </section>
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
