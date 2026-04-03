import { Banner, Head } from 'nextra/components';
import { getPageMap } from 'nextra/page-map';
import { Footer, Layout, Navbar } from 'nextra-theme-docs';
import 'nextra-theme-docs/style.css';

export const metadata = {
  title: 'SDK Kit - Modern TypeScript Framework for Building JavaScript SDKs',
  description:
    'A lightweight, extensible TypeScript framework for building JavaScript SDKs with a powerful plugin architecture',
};

const banner = (
  <Banner storageKey="sdk-kit-banner" dismissible>
    SDK Kit is in active development. APIs may change.
  </Banner>
);

const navbar = (
  <Navbar
    logo={<strong>SDK Kit</strong>}
    projectLink="https://github.com/prosdevlab/sdk-kit"
    chatLink="https://github.com/prosdevlab/sdk-kit/discussions"
  />
);

const footer = (
  <Footer>
    MIT {new Date().getFullYear()} ©{' '}
    <a href="https://github.com/prosdevlab" target="_blank" rel="noreferrer">
      prosdevlab
    </a>
    .
  </Footer>
);

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <Head>
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <body>
        <Layout
          banner={banner}
          navbar={navbar}
          pageMap={await getPageMap()}
          docsRepositoryBase="https://github.com/prosdevlab/sdk-kit/tree/main/docs/content"
          footer={footer}
        >
          {children}
        </Layout>
      </body>
    </html>
  );
}
