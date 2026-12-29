import { APP_URL, TERMS_URL } from './coins';

type LegalDocument = { title: string; href: string };

/** The published terms, agreements, notices and licenses, in the order /legal lists them. The site holds none of their text. */
export const LEGAL_CATEGORIES: { name: string; documents: LegalDocument[] }[] = [
  {
    name: 'terms',
    documents: [
      { title: 'General Terms', href: TERMS_URL },
      { title: 'USD Prime Terms', href: `${APP_URL}/terms/USDPrimeTerms` },
      { title: 'DFiUSD Terms', href: `${APP_URL}/terms/DFiUSDTerms` },
    ],
  },
  { name: 'agreements', documents: [{ title: 'Mint User Agreement', href: `${APP_URL}/terms/DFiUSDMintUserTerms` }] },
  { name: 'privacy', documents: [{ title: 'Privacy Notice', href: `${APP_URL}/terms/PrivacyNotice` }] },
  {
    name: 'licensing',
    documents: [{ title: 'V1 contracts license', href: 'https://github.com/DiversiFi-Protocol/v1-contracts/blob/main/LICENSE' }],
  },
];
