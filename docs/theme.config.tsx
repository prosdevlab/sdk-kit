import { Banner } from 'nextra/components';
import { Footer, Navbar } from 'nextra-theme-docs';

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

export default {
  banner,
  navbar,
  footer,
  docsRepositoryBase: 'https://github.com/prosdevlab/sdk-kit/tree/main/docs',
  primaryHue: 220,
  primarySaturation: 50,
};
