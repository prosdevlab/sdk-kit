---
'@lytics/sdk-kit': minor
'@lytics/sdk-kit-plugins': minor
---

Phase 3: Plugin Extensibility - Adds plugin-to-plugin capabilities via hold() and hasCapability()

**Core SDK (@lytics/sdk-kit)**
- Add Extensible capability interface with hold() and hasCapability()
- Implement capability registry for plugin-to-plugin communication
- Add module augmentation support for type-safe held capabilities
- Add load order validation and error handling

**Plugins (@lytics/sdk-kit-plugins)**
- Add logging plugin with Pino (Node.js) and console fallback (browser)
- Add logging integration to storage, transport, and queue plugins
- Add privacy-first logging (never logs PII, values, bodies, or auth headers)
- Add privacy tests for all plugins

**Breaking Changes**
None - all changes are additive and backward compatible. Plugins use optional chaining for held capabilities.

**Migration Guide**
No changes needed for existing users. To adopt logging:

```typescript
import { loggingPlugin, storagePlugin } from '@lytics/sdk-kit-plugins';

const sdk = new SDK({ logging: { level: 'debug' } });
sdk.use(loggingPlugin).use(storagePlugin); // Load logging first
await sdk.init();
```
