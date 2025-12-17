# SDK Kit Roadmap

This document outlines the planned development roadmap for SDK Kit.

## Phase 1: Foundation (Current)

### Core Framework
- [x] ~~Monorepo structure with pnpm + Turborepo~~
- [x] ~~TypeScript configuration~~
- [x] ~~Build system setup~~
- [ ] SDK class with plugin system
- [ ] Functional plugin architecture
- [ ] Capability injection system (Emitter, Defaulter, Namespaced, Exposer)
- [ ] Event system with wildcard support
- [ ] Configuration management
- [ ] Lifecycle hooks (init, destroy)

### Essential Plugins
- [ ] Storage plugin (localStorage/sessionStorage)
- [ ] Events plugin (enhanced event handling)
- [ ] Conditions plugin (date, scroll, pageviews, URL matching)
- [ ] Tracking plugin (generic tracking abstraction)

### Testing & Quality
- [ ] Unit tests for core functionality
- [ ] Plugin testing utilities
- [ ] Mock SDK and plugin helpers
- [ ] Test coverage > 80%

### Documentation
- [ ] Getting started guide
- [ ] Core concepts documentation
- [ ] Plugin development guide
- [ ] API reference
- [ ] Example plugins

---

## Phase 2: Examples & Integration

### Example SDKs
- [ ] Minimal SDK example (Hello World)
- [ ] Custom plugin example
- [ ] Analytics SDK example
- [ ] Full-featured SDK showcase

### Build Optimization
- [ ] Build-time plugin exclusion
- [ ] Multiple bundle formats (ESM, CJS, UMD)
- [ ] Tree-shaking validation
- [ ] Bundle size analysis

### Developer Experience
- [ ] CLI tool for scaffolding SDKs
- [ ] Plugin templates
- [ ] VS Code snippets
- [ ] TypeScript IntelliSense optimization

---

## Phase 3: Framework Adapters (Future)

### React Integration
- [ ] `@lytics/sdk-kit-react` package
- [ ] SDKProvider component
- [ ] Hooks (useSDK, usePlugin, useEvent, useConfig)
- [ ] Error boundaries
- [ ] Suspense support

### Vue Integration
- [ ] `@lytics/sdk-kit-vue` package
- [ ] Vue plugin
- [ ] Composables (useSDK, usePlugin, useEvent)
- [ ] Vue 3 support

### Svelte Integration
- [ ] `@lytics/sdk-kit-svelte` package
- [ ] Svelte stores
- [ ] Svelte components
- [ ] SvelteKit support

---

## Phase 4: Advanced Features (Future)

### Plugin Marketplace
- [ ] Plugin registry
- [ ] Plugin discovery
- [ ] Community plugins

### Advanced Plugins
- [ ] State management plugin
- [ ] Router plugin (URL handling)
- [ ] Persistence plugin (IndexedDB, etc.)
- [ ] Network plugin (fetch wrapper, retries)
- [ ] Queue plugin (action queuing)

### Performance
- [ ] Plugin lazy loading
- [ ] Dynamic imports
- [ ] Code splitting strategies
- [ ] Performance monitoring

### Developer Tools
- [ ] Browser DevTools extension
- [ ] Debug mode
- [ ] Plugin inspector
- [ ] Event timeline visualization

---

## Real-World Integration

### Pathfora Integration
- [ ] `pathfora-ts` repository created
- [ ] Pathfora built on SDK Kit
- [ ] Widget plugin
- [ ] Display conditions plugin
- [ ] Lytics tracking integration
- [ ] Inline personalization
- [ ] A/B testing
- [ ] Content recommendations
- [ ] UMD bundle for backward compatibility

---

## Community & Ecosystem

### Documentation Site
- [ ] Hosted documentation (Vitepress/Docusaurus)
- [ ] Interactive playground
- [ ] Video tutorials
- [ ] Migration guides

### Community
- [ ] Contributing guidelines
- [ ] Code of conduct
- [ ] Issue templates
- [ ] Pull request templates
- [ ] Discord/Slack community

### Package Publishing
- [ ] npm publishing workflow
- [ ] Automated releases with Changesets
- [ ] Semantic versioning
- [ ] Release notes automation

---

## Success Metrics

### Adoption
- [ ] 100+ GitHub stars
- [ ] 10+ community plugins
- [ ] 5+ production SDKs built on SDK Kit

### Quality
- [ ] 90%+ test coverage
- [ ] 100% TypeScript type coverage
- [ ] Zero critical security vulnerabilities
- [ ] A11y score 100

### Performance
- [ ] Core bundle < 10KB gzipped
- [ ] Tree-shaking effectiveness > 80%
- [ ] Build time < 5s for full monorepo

---

## Contributing

Want to help shape the roadmap? Check out our [Contributing Guide](./CONTRIBUTING.md) or open an issue to discuss new features!

## Timeline

- **Phase 1**: Foundation (Current) - Core SDK framework and essential plugins
- **Phase 2**: Next - Examples, integration, and developer experience
- **Phase 3**: Future - Framework adapters (React, Vue, Svelte)
- **Phase 4**: Long-term - Advanced features and ecosystem growth

Phases are completed based on progress and community needs, not strict timelines.

**Last Updated**: December 16, 2025

