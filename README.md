# SDK Kit

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)](https://www.typescriptlang.org/)

**Modern TypeScript framework for building JavaScript SDKs**

SDK Kit provides a composable, plugin-based architecture for building type-safe, tree-shakeable JavaScript SDKs. Built with TypeScript and designed for modern development workflows, it offers the flexibility of a minimal core with the power of capability-based plugins.

## Why SDK Kit?

Building a JavaScript SDK shouldn't mean starting from scratch every time. SDK Kit provides the foundational patterns and architecture that successful SDKs need:

- **Plugin Architecture** - Functional, composable plugins with capability injection
- **Type-Safe** - Full TypeScript support with inference and strict types
- **Tree-Shakeable** - Build-time plugin exclusion for optimal bundle sizes
- **Framework-Agnostic** - Works in vanilla JS, React, Vue, Svelte, or any framework
- **Event-Driven** - Built-in event system with wildcard pattern matching
- **Zero Dependencies** - Minimal footprint, maximum flexibility
- **Developer Experience** - Intuitive API inspired by proven SDK patterns

## Project Structure

```
sdk-kit/
├── packages/
│   ├── core/              # @lytics/sdk-kit - Core SDK framework
│   ├── plugins/           # @lytics/sdk-kit-plugins - Essential plugins
│   └── testing/           # @lytics/sdk-kit-testing - Testing utilities
├── examples/              # Example SDKs and plugins (coming soon)
└── docs/                  # Documentation (coming soon)
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v22 LTS or higher)
- [pnpm](https://pnpm.io/) (v9 or higher)

### Installation

```bash
# Clone the repository
git clone https://github.com/lytics/sdk-kit.git
cd sdk-kit

# Install dependencies
pnpm install

# Build all packages
pnpm build
```

### Quick Start

```typescript
import { SDK } from '@lytics/sdk-kit';
import { storagePlugin } from '@lytics/sdk-kit-plugins';

const sdk = new SDK({ name: 'my-sdk' });
sdk.use(storagePlugin);
await sdk.init();

// Use exposed plugin APIs
sdk.storage.set('key', 'value');
```

## Core Concepts

### Functional Plugins

Plugins are functions that receive capabilities and compose functionality:

```typescript
export default function myPlugin(plugin, instance, config) {
  plugin.ns('my.plugin');
  plugin.defaults({ my: { setting: 'default' } });
  
  plugin.expose({
    myMethod() {
      plugin.emit('my-event', { data: 'value' });
    }
  });
  
  instance.on('sdk:ready', () => {
    console.log('SDK initialized');
  });
}
```

### Capability Injection

Plugins receive only the capabilities they need, enabling explicit dependency management and better tree-shaking:

```typescript
interface Plugin extends Emitter, Defaulter, Namespaced, Exposer {}
```

### Build-Time Optimization

Conditionally include plugins at build time for optimal bundle sizes:

```typescript
// Only include what you need
if (!PLUGIN_EXCLUDED_STORAGE) {
  sdk.use(storagePlugin);
}
```

## Development Workflow

### Running Tests

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests for a specific package
pnpm -F "@lytics/sdk-kit" test
```

### Linting and Formatting

```bash
# Lint all packages
pnpm lint

# Format all packages
pnpm format
```

### Building

```bash
# Build all packages
pnpm build

# Build a specific package
pnpm -F "@lytics/sdk-kit" build

# Watch mode for development
pnpm -F "@lytics/sdk-kit" dev
```

### Type Checking

```bash
# Type check all packages
pnpm typecheck
```

## Use Cases

- **Analytics SDKs** - Event tracking, session management, user identification
- **Personalization SDKs** - A/B testing, feature flags, dynamic content
- **Communication SDKs** - Chat, notifications, webhooks
- **Data Collection SDKs** - Form handling, validation, submission
- **Integration SDKs** - Third-party API wrappers with local state

## Architecture

SDK Kit is designed with the following principles:

1. **Composable** - Build complex SDKs from simple, focused plugins
2. **Type-Safe** - Catch errors at compile time, not runtime
3. **Efficient** - Ship only what's needed with automatic tree-shaking
4. **Flexible** - Work with any framework or none at all
5. **Testable** - Isolated plugins are easy to test and maintain

## Packages

### [@lytics/sdk-kit](./packages/core)
Core SDK framework with plugin system, event emitter, and configuration management.

### [@lytics/sdk-kit-plugins](./packages/plugins)
Essential plugins for common SDK functionality (storage, events, conditions, tracking).

### [@lytics/sdk-kit-testing](./packages/testing)
Testing utilities and mocks for building robust tests.

## Roadmap

See our [ROADMAP.md](./ROADMAP.md) for detailed development plans and timelines.

## Contributing

We welcome contributions! Here's how to get involved:

- **[Development Workflow](./WORKFLOW.md)** - How we plan, track, and implement features
- **[Contributing Guide](./CONTRIBUTING.md)** - Code style, PR process, and guidelines

Our workflow follows a spec-driven approach where detailed specifications live in the `specs/` directory, and GitHub issues are used for tracking progress.

## Making Changes

1. Create a new branch
   ```bash
   git checkout -b feature/my-feature
   ```

2. Make your changes

3. Commit your changes using conventional commits
   ```bash
   git commit -m "feat: add new feature"
   ```

4. Add a changeset to document your changes
   ```bash
   pnpm changeset
   ```

5. Push your branch and create a pull request

## License

[MIT](LICENSE) © [Lytics](https://github.com/lytics)

---

**Built with insights from production SDKs serving millions of requests daily.**
