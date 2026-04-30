# API transitional compatibility quarantine

This folder contains quarantined v1.5 API modules moved out of the active runtime path.

- Classification: **transitional compatibility**
- Active `AppModule` must not import these modules.
- Any temporary legacy behavior reference must be routed through [`packages/adapters-v1-reference/`](packages/adapters-v1-reference/).

