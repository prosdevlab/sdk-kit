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
    projectLink="https://github.com/lytics/sdk-kit"
    chatLink="https://github.com/lytics/sdk-kit/discussions"
  />
);

const footer = (
  <Footer>
    MIT {new Date().getFullYear()} ©{' '}
    <a href="https://github.com/lytics" target="_blank" rel="noreferrer">
      Lytics
    </a>
    .
  </Footer>
);

export default {
  banner,
  navbar,
  footer,
  docsRepositoryBase: 'https://github.com/lytics/sdk-kit/tree/main/docs',
  primaryHue: 220,
  primarySaturation: 50,
};
