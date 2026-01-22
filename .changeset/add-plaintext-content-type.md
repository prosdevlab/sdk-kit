---
"@lytics/sdk-kit-plugins": patch
---

Add support for plain text content type in transport plugin

- Add optional `contentType` field to `TransportRequest` interface
- Support `contentType: 'text/plain'` to send raw text bodies without JSON serialization
- Default to `'application/json'` for backward compatibility
- Add tests for plain text requests
